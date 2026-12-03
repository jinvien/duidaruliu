import { pageBlobToDataUrl } from '../utils/chatImage';

import type { PageImage } from './types';

/** 一条消息最多带的页面图片数。再多 token 和历史体积都扛不住。 */
export const MAX_PAGE_IMAGES = 8;
/** 候选里会混着图标和下载失败的图，多试几张才能凑够。 */
const MAX_IMAGE_CANDIDATES = 24;
const FETCH_CONCURRENCY = 4;
const FETCH_TIMEOUT_MS = 15_000;
/** 按 1024px 左右的图估算，各家实际计费在 800–1600 之间。 */
export const APPROX_IMAGE_TOKENS = 1000;

/** extract.ts 输出的图片 Markdown：alt 里没有方括号，url 里的括号和空白已转义。 */
export const IMAGE_MARKDOWN = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

/** 同一地址在正文和解析结果里可能一个是百分号编码、一个已解码。 */
function urlForms(url: string): string[] {
  const forms = [url];
  try {
    const decoded = decodeURI(url);
    if (decoded !== url) forms.push(decoded);
  } catch {
    // 百分号不完整时只保留原串。
  }
  return forms;
}

/** 按正文里的图片地址找回已经下载的 data URL。编码和解码后的地址都认。 */
export function pageImageDataUrl(images: PageImage[] | undefined, src: string): string | undefined {
  if (!images?.length) return undefined;
  const wanted = new Set(urlForms(src));
  for (const image of images) {
    if (!image.dataUrl) continue;
    if (urlForms(image.url).some((form) => wanted.has(form))) return image.dataUrl;
  }
  return undefined;
}

/** 正文里出现的图片地址，去重后按出现顺序返回。只保留 http(s)。 */
export function listPageImageUrls(content: string): string[] {
  const seen = new Set<string>();
  for (const match of content.matchAll(IMAGE_MARKDOWN)) {
    const url = match[2];
    if (/^https?:\/\//i.test(url)) seen.add(url);
  }
  return [...seen];
}

/** 下载结果：带 dataUrl 的是内嵌图，只有 url 的是兜底链接，null 表示小图标之类直接丢掉。 */
async function fetchPageImage(url: string, signal: AbortSignal): Promise<PageImage | null> {
  try {
    // 扩展页有 host_permissions，不受 CORS 限制。不带 Referer，大多数防盗链对空 Referer 放行。
    const response = await fetch(url, {
      credentials: 'include',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(FETCH_TIMEOUT_MS)]),
    });
    if (!response.ok) return { url };
    if (/^(text|application\/json)/i.test(response.headers.get('content-type') ?? ''))
      return { url };
    const dataUrl = await pageBlobToDataUrl(await response.blob());
    return dataUrl ? { url, dataUrl } : null;
  } catch (error) {
    if (signal.aborted) throw error;
    return { url };
  }
}

/**
 * 下载正文里的图片并压缩成 data URL，结果保持正文顺序，最多 MAX_PAGE_IMAGES 张。
 * 下载成功的优先占位，剩下的位置留给下载失败、只能按原链接发送的图。
 */
export async function loadPageImages(content: string, signal: AbortSignal): Promise<PageImage[]> {
  const urls = listPageImageUrls(content).slice(0, MAX_IMAGE_CANDIDATES);
  const results: (PageImage | null)[] = [];
  let embedded = 0;
  for (
    let start = 0;
    start < urls.length && embedded < MAX_PAGE_IMAGES;
    start += FETCH_CONCURRENCY
  ) {
    const batch = await Promise.all(
      urls.slice(start, start + FETCH_CONCURRENCY).map((url) => fetchPageImage(url, signal))
    );
    results.push(...batch);
    embedded += batch.filter((image) => image?.dataUrl).length;
  }

  const indexed = results.flatMap((image, index) => (image ? [{ image, index }] : []));
  const kept = indexed.filter(({ image }) => image.dataUrl).slice(0, MAX_PAGE_IMAGES);
  const linked = indexed
    .filter(({ image }) => !image.dataUrl)
    .slice(0, MAX_PAGE_IMAGES - kept.length);
  return [...kept, ...linked].sort((a, b) => a.index - b.index).map(({ image }) => image);
}
