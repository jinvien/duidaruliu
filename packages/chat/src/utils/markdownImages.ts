/** 正文图片语法，和 page/images 的 IMAGE_MARKDOWN 相同。 */
const IMAGE_MARKDOWN = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
const CODE_SEGMENT = /```[\s\S]*?```|~~~[\s\S]*?~~~|``[\s\S]*?``|`[^`\n]+`/g;

export type MarkdownImage = {
  alt: string;
  src: string;
};

/** 去掉已经闭合的代码，以及末尾没闭合的围栏，避免把示例里的图片当成正文。 */
function stripCode(raw: string): string {
  const closed = raw.replace(CODE_SEGMENT, '');
  const fenceAt = closed.search(/```|~~~/);
  return fenceAt >= 0 ? closed.slice(0, fenceAt) : closed;
}

/** 正文里会渲染出来的图片，按出现顺序。代码块里的写法不算。 */
export function listMarkdownImages(content: string): MarkdownImage[] {
  const images: MarkdownImage[] = [];
  for (const match of stripCode(content).matchAll(IMAGE_MARKDOWN)) {
    const src = match[2];
    if (!src) continue;
    images.push({ alt: match[1] ?? '', src });
  }
  return images;
}

/** 百分号编码和解码后的地址视为同一张图。 */
export function sameImageSrc(a: string, b: string): boolean {
  if (a === b) return true;
  try {
    return decodeURI(a) === decodeURI(b);
  } catch {
    return false;
  }
}
