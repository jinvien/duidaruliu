import { IMAGE_MARKDOWN } from './images';

import type { PageImage, PageRef } from './types';

function attr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

export type PageFormatOptions = {
  /** 当前模型服务能不能自己按 URL 取图。Ollama 不能，自定义服务可以。 */
  linkImages?: boolean;
  /** 本条消息里用户自己添加的图片数，排在内嵌图和链接图之间。 */
  userImageCount?: number;
};

/**
 * 页面图片在消息里的排列：内嵌图在最前，然后是用户自己加的图，链接图放最后。
 * 链接图最可能被服务端拒绝，放最后时丢掉它们不会打乱其他图的编号。
 */
export function pageImageLayout(page: PageRef, linkImages: boolean) {
  const images = page.images ?? [];
  return {
    embedded: images.filter((image): image is PageImage & { dataUrl: string } =>
      Boolean(image.dataUrl)
    ),
    linked: linkImages ? images.filter((image) => !image.dataUrl) : [],
  };
}

/** 带上的图片在正文原位置换成编号，和消息里附图的位置对应。 */
function numberImages(content: string, page: PageRef, options: PageFormatOptions): string {
  const { embedded, linked } = pageImageLayout(page, options.linkImages === true);
  if (!embedded.length && !linked.length) return content;
  const order = new Map<string, { n: number; linked: boolean }>();
  embedded.forEach((image, index) => order.set(image.url, { n: index + 1, linked: false }));
  const linkedStart = embedded.length + (options.userImageCount ?? 0) + 1;
  linked.forEach((image, index) => order.set(image.url, { n: linkedStart + index, linked: true }));

  return content.replace(IMAGE_MARKDOWN, (match, alt: string, url: string) => {
    const slot = order.get(url);
    if (!slot) return match;
    const label = alt.trim() ? `[图${slot.n}: ${alt.trim()}]` : `[图${slot.n}]`;
    // 链接图可能被服务端拒收后去掉，留着地址让模型至少知道这里有张图。
    return slot.linked ? `${label}(${url})` : label;
  });
}

/** 把页面引用拼成发给模型的文本。正文里的结束标签要转义，免得提前闭合。 */
export function formatPageForModel(
  page: PageRef,
  userText: string,
  options: PageFormatOptions = {}
): string {
  const content = numberImages(page.content, page, options);
  const body = content.replace(/<\/page>/gi, '<\\/page>');
  const parts = [`<page url="${attr(page.url)}" title="${attr(page.title)}">`];
  if (page.description) parts.push(page.description, '');
  parts.push(body);
  if (page.truncated) parts.push('', '(正文过长，已截断)');
  if (content !== page.content) parts.push('', '(正文中的 [图N] 对应本条消息附带的第 N 张图片)');
  parts.push('</page>');
  const block = parts.join('\n');
  return userText ? `${block}\n\n${userText}` : block;
}
