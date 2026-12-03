/** 宿主从页面里采集到的原始数据。只含可序列化字段。 */
export type PageSnapshot = {
  url: string;
  title: string;
  lang: string;
  /** meta[name=description] */
  description: string;
  /** meta[property=og:description] */
  ogDescription: string;
  /** 用户在页面里选中的文字，没有则为空串。 */
  selection: string;
  /** document.documentElement.outerHTML */
  html: string;
};

/** 正文里的一张图片。 */
export type PageImage = {
  /** 和正文 Markdown 里 `![alt](url)` 的 url 完全一致，用来回填编号。 */
  url: string;
  /** 下载并压缩成功时才有。没有时只能把原链接交给模型服务自己去取。 */
  dataUrl?: string;
};

/** 提取后的页面引用，会随消息一起保存到历史。 */
export type PageRef = {
  url: string;
  title: string;
  description: string;
  /** 阅读模式风格的 Markdown 正文。 */
  content: string;
  truncated: boolean;
  siteName?: string;
  /** 用户在卡片上开启图片后才有，按正文出现顺序排列。 */
  images?: PageImage[];
};

export type PageCaptureErrorCode = 'unsupported' | 'failed';

/** 宿主采不到页面时抛出，界面按 code 给提示。 */
export class PageCaptureError extends Error {
  code: PageCaptureErrorCode;

  constructor(code: PageCaptureErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PageCaptureError';
    this.code = code;
  }
}
