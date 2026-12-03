import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import { getChatHost } from '../host';
import { extractPage, parseSnapshotHtml } from '../page/extract';
import { loadPageImages } from '../page/images';
import { PageCaptureError } from '../page/types';

import type { PageCaptureErrorCode, PageImage, PageRef } from '../page/types';
import type { AppDispatch } from './index';

/** 图片默认不带，用户在卡片上点了才去下载。 */
export type PageImageStatus = 'off' | 'loading' | 'on';

export type PageState = {
  status: 'idle' | 'loading' | 'error';
  /** 同一时间只保留一个页面引用，新的直接替换旧的。 */
  ref: PageRef | null;
  error: PageCaptureErrorCode | null;
  imageStatus: PageImageStatus;
};

const initialState: PageState = { status: 'idle', ref: null, error: null, imageStatus: 'off' };

const pageSlice = createSlice({
  name: 'page',
  initialState,
  reducers: {
    pageLoading: (state) => {
      state.status = 'loading';
      state.error = null;
    },
    pageLoaded: (state, action: PayloadAction<PageRef>) => {
      state.status = 'idle';
      state.ref = action.payload;
      state.error = null;
      state.imageStatus = 'off';
    },
    pageFailed: (state, action: PayloadAction<PageCaptureErrorCode>) => {
      state.status = 'error';
      state.error = action.payload;
    },
    pageImagesLoading: (state) => {
      if (state.ref) state.imageStatus = 'loading';
    },
    pageImagesLoaded: (state, action: PayloadAction<PageImage[]>) => {
      if (!state.ref) return;
      if (action.payload.length) {
        state.ref.images = action.payload;
        state.imageStatus = 'on';
      } else {
        delete state.ref.images;
        state.imageStatus = 'off';
      }
    },
    pageImageRemoved: (state, action: PayloadAction<string>) => {
      if (!state.ref?.images) return;
      const rest = state.ref.images.filter((image) => image.url !== action.payload);
      if (rest.length) {
        state.ref.images = rest;
      } else {
        delete state.ref.images;
        state.imageStatus = 'off';
      }
    },
    pageImagesOff: (state) => {
      if (state.ref) delete state.ref.images;
      state.imageStatus = 'off';
    },
    clearPage: () => initialState,
  },
});

export const { pageLoading, pageLoaded, pageFailed, pageImageRemoved, clearPage } =
  pageSlice.actions;
const { pageImagesLoading, pageImagesLoaded, pageImagesOff } = pageSlice.actions;

/** 连续触发时只认最后一次，旧请求回来也不覆盖。 */
let latestRequest = 0;
let imageAbort: AbortController | undefined;

function abortImages() {
  imageAbort?.abort();
  imageAbort = undefined;
}

export async function loadPageRef(dispatch: AppDispatch, tabId?: number): Promise<void> {
  const capture = getChatHost().capturePage;
  if (!capture) return;
  const request = ++latestRequest;
  abortImages();
  dispatch(pageLoading());
  try {
    const snapshot = await capture(tabId);
    const ref = await extractPage(parseSnapshotHtml(snapshot), snapshot);
    if (request === latestRequest) dispatch(pageLoaded(ref));
  } catch (error) {
    if (request !== latestRequest) return;
    dispatch(pageFailed(error instanceof PageCaptureError ? error.code : 'failed'));
  }
}

/**
 * 下载当前引用正文里的图片。返回带上的张数；被关闭、移除或换了页面时返回 null。
 */
export async function enablePageImages(
  dispatch: AppDispatch,
  ref: PageRef
): Promise<number | null> {
  abortImages();
  const controller = new AbortController();
  imageAbort = controller;
  const request = latestRequest;
  dispatch(pageImagesLoading());
  try {
    const images = await loadPageImages(ref.content, controller.signal);
    if (controller.signal.aborted || request !== latestRequest) return null;
    dispatch(pageImagesLoaded(images));
    return images.length;
  } catch {
    if (controller.signal.aborted || request !== latestRequest) return null;
    dispatch(pageImagesLoaded([]));
    return 0;
  } finally {
    if (imageAbort === controller) imageAbort = undefined;
  }
}

export function disablePageImages(dispatch: AppDispatch) {
  abortImages();
  dispatch(pageImagesOff());
}

/** 发送或移除引用时调用，顺带让还在路上的采集作废。 */
export function discardPage(dispatch: AppDispatch) {
  latestRequest += 1;
  abortImages();
  dispatch(clearPage());
}

export default pageSlice;
