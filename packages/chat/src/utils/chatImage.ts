import type { WebSearchHit, WebSearchStep } from '../agent/custom/webSearch';
import type { Message, MessageUsage, RoleType, ToolCallRecord } from '../store/chatSlice';
import type { PageImage, PageRef } from '../page/types';

export const MAX_CHAT_IMAGES = 4;

/**
 * pi 的 ImageContent 只能装 base64。mimeType 是这个值时，data 里放的是图片 URL，
 * 只交给能自己取图的协议，其他链路必须跳过。
 */
export const LINKED_IMAGE_MIME = 'text/uri-list';

const MAX_IMAGE_EDGE = 1280;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
/** 存进 historyConversations 的 data URL 大约控制在这个长度，约 200–400KB。 */
const TARGET_DATA_URL_CHARS = 320 * 1024;
const IMAGE_PREFIX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i;
const ROLES = new Set<RoleType>(['user', 'assistant', 'system', 'tool']);

const EXT_TYPE: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

export type ChatImageErrorReason = 'unsupported' | 'tooLarge' | 'readFailed';

export class ChatImageError extends Error {
  reason: ChatImageErrorReason;

  constructor(reason: ChatImageErrorReason) {
    super(reason);
    this.name = 'ChatImageError';
    this.reason = reason;
  }
}

export function imageDataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  const header = comma >= 0 ? dataUrl.slice(0, comma) : '';
  const payload = comma >= 0 && header.includes('base64') ? dataUrl.slice(comma + 1) : dataUrl;
  return payload.replace(/\s/g, '');
}

export function isChatImage(value: unknown): value is { dataUrl: string } {
  if (!value || typeof value !== 'object') return false;
  const dataUrl = (value as { dataUrl?: unknown }).dataUrl;
  if (typeof dataUrl !== 'string' || !IMAGE_PREFIX.test(dataUrl)) return false;
  const payload = imageDataUrlToBase64(dataUrl);
  return payload.length > 0 && /^[a-z0-9+/=]+$/i.test(payload);
}

/** 历史里的页面引用可能来自本地存储或用户导入的 JSON，逐字段校验后再还原。 */
function normalizePageRef(raw: unknown): PageRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const value = raw as Record<string, unknown>;
  if (typeof value.url !== 'string' || !value.url) return undefined;
  if (typeof value.title !== 'string' || !value.title) return undefined;
  const page: PageRef = {
    url: value.url,
    title: value.title,
    description: typeof value.description === 'string' ? value.description : '',
    content: typeof value.content === 'string' ? value.content : '',
    truncated: value.truncated === true,
  };
  if (typeof value.siteName === 'string' && value.siteName) page.siteName = value.siteName;
  if (Array.isArray(value.images)) {
    const images = value.images.flatMap((item: unknown): PageImage[] => {
      if (!item || typeof item !== 'object') return [];
      const { url, dataUrl } = item as { url?: unknown; dataUrl?: unknown };
      if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return [];
      if (dataUrl === undefined) return [{ url }];
      return isChatImage(item) ? [{ url, dataUrl: item.dataUrl }] : [];
    });
    if (images.length) page.images = images;
  }
  return page;
}

export function normalizeStoredMessage(raw: unknown): Message | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.content !== 'string') return null;
  if (typeof value.role !== 'string' || !ROLES.has(value.role as RoleType)) return null;

  const message: Message = {
    role: value.role as RoleType,
    content: value.content,
    createdAt:
      typeof value.createdAt === 'number' && Number.isFinite(value.createdAt)
        ? value.createdAt
        : Date.now(),
  };
  if (typeof value.model === 'string') {
    message.model = value.model;
  }
  if (Array.isArray(value.images)) {
    const images = value.images.filter(isChatImage);
    if (images.length) {
      message.images = images.map((image) => ({ dataUrl: image.dataUrl }));
    }
  }
  const page = normalizePageRef(value.page);
  if (page) message.page = page;
  if (typeof value.thinking === 'string' && value.thinking) message.thinking = value.thinking;
  const searches = normalizeSearches(value.searches);
  if (searches) message.searches = searches;
  const toolCalls = normalizeToolCalls(value.toolCalls);
  if (toolCalls) message.toolCalls = toolCalls;
  if (typeof value.toolCallId === 'string') message.toolCallId = value.toolCallId;
  if (typeof value.toolName === 'string') message.toolName = value.toolName;
  if (typeof value.toolDisplayName === 'string' && value.toolDisplayName) {
    message.toolDisplayName = value.toolDisplayName;
  }
  if (typeof value.isError === 'boolean') message.isError = value.isError;
  const usage = normalizeUsage(value.usage);
  if (usage) message.usage = usage;
  return message;
}

function normalizeUsage(raw: unknown): MessageUsage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const value = raw as Record<string, unknown>;
  const count = (field: unknown) =>
    typeof field === 'number' && Number.isFinite(field) && field >= 0 ? field : undefined;
  const input = count(value.input);
  const output = count(value.output);
  if (input === undefined || output === undefined) return undefined;
  const cached = Math.min(count(value.cached) ?? 0, input);
  const limit = count(value.contextLimit);
  return {
    input,
    output,
    cached,
    total: count(value.total) ?? input + output,
    ...(limit ? { contextLimit: limit } : {}),
  };
}

function normalizeSearches(raw: unknown): WebSearchStep[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const steps = raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const value = item as Record<string, unknown>;
    if (typeof value.id !== 'string' || !value.id) return [];
    if (value.status !== 'running' && value.status !== 'done') return [];
    const step: WebSearchStep = { id: value.id, status: value.status };
    if (value.action === 'search' || value.action === 'visit') step.action = value.action;
    if (typeof value.query === 'string' && value.query) step.query = value.query;
    if (typeof value.goal === 'string' && value.goal) step.goal = value.goal;
    if (Array.isArray(value.urls)) {
      const urls = value.urls
        .filter((url): url is string => typeof url === 'string' && url.length > 0)
        .slice(0, 8);
      if (urls.length) step.urls = urls;
    }
    if (Array.isArray(value.results)) {
      const results = value.results
        .flatMap((hit): WebSearchHit[] => {
          if (!hit || typeof hit !== 'object') return [];
          const row = hit as Record<string, unknown>;
          if (typeof row.url !== 'string' || !row.url) return [];
          const title = typeof row.title === 'string' && row.title ? row.title : row.url;
          const siteName =
            typeof row.siteName === 'string' && row.siteName ? row.siteName : undefined;
          return [siteName ? { title, url: row.url, siteName } : { title, url: row.url }];
        })
        .slice(0, 8);
      if (results.length) step.results = results;
    }
    return [step];
  });
  return steps.length ? steps : undefined;
}

function normalizeToolCalls(raw: unknown): ToolCallRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const calls = raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const value = item as Record<string, unknown>;
    if (typeof value.id !== 'string' || typeof value.name !== 'string') return [];
    const args = value.arguments;
    if (!args || typeof args !== 'object' || Array.isArray(args)) return [];
    return [{ id: value.id, name: value.name, arguments: args as Record<string, unknown> }];
  });
  return calls.length ? calls : undefined;
}

function resolveImageType(file: File): string | null {
  const fromMime = EXT_TYPE[file.type.replace('image/', '')];
  if (fromMime) return fromMime;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXT_TYPE[ext] ?? null;
}

function readFileAsDataUrl(file: Blob, onProgress?: (ratio: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (!onProgress || !event.lengthComputable || event.total <= 0) return;
      onProgress(Math.min(1, event.loaded / event.total));
    };
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onProgress?.(1);
        resolve(reader.result);
        return;
      }
      reject(new ChatImageError('readFailed'));
    };
    reader.onerror = () => reject(new ChatImageError('readFailed'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new ChatImageError('readFailed'));
    image.src = dataUrl;
  });
}

function renderJpeg(image: HTMLImageElement, maxEdge: number, quality: number): string {
  const longest = Math.max(image.width, image.height);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new ChatImageError('readFailed');
  // JPEG 没有透明通道，不垫底色的话透明 PNG 会变成黑底。
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

async function shrinkToJpeg(
  image: HTMLImageElement,
  target: number,
  onProgress?: (ratio: number) => void
): Promise<string> {
  const step = async (ratio: number) => {
    onProgress?.(ratio);
    if (!onProgress) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  };

  let edge = Math.min(MAX_IMAGE_EDGE, Math.max(image.width, image.height));
  let quality = 0.8;
  await step(0.05);
  let best = renderJpeg(image, edge, quality);
  await step(0.2);

  for (let attempt = 0; attempt < 8 && best.length > target; attempt += 1) {
    if (quality > 0.5) {
      quality = Math.round((quality - 0.12) * 100) / 100;
    } else if (edge > 480) {
      edge = Math.max(480, Math.round(edge * 0.75));
    } else {
      break;
    }
    const next = renderJpeg(image, edge, quality);
    if (next.length < best.length) best = next;
    await step(0.2 + ((attempt + 1) / 8) * 0.8);
  }
  return best;
}

async function maybeCompress(
  dataUrl: string,
  mediaType: string,
  onProgress?: (ratio: number) => void
): Promise<string> {
  if (mediaType !== 'image/gif' && dataUrl.length <= TARGET_DATA_URL_CHARS) return dataUrl;

  const image = await loadImage(dataUrl);
  if (!image.width || !image.height) throw new ChatImageError('readFailed');

  const best = await shrinkToJpeg(image, TARGET_DATA_URL_CHARS, onProgress);
  if (mediaType !== 'image/gif' && dataUrl.length < best.length) return dataUrl;
  return best;
}

/** 网页图片一条消息可能带好几张，单张压得比手动添加的更小。 */
const PAGE_IMAGE_TARGET_CHARS = 240 * 1024;
/** 短边或长边低于这个尺寸的多半是图标、头像、分隔线。 */
const PAGE_IMAGE_MIN_SHORT_EDGE = 48;
const PAGE_IMAGE_MIN_LONG_EDGE = 160;

/**
 * 把从网页下载到的图片转成可以发给模型的 data URL。
 * 太小的装饰图返回 null；解不出来的格式抛 ChatImageError。
 */
export async function pageBlobToDataUrl(blob: Blob): Promise<string | null> {
  if (blob.size > MAX_IMAGE_BYTES) throw new ChatImageError('tooLarge');
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await loadImage(objectUrl);
    const { width, height } = image;
    if (Math.min(width, height) < PAGE_IMAGE_MIN_SHORT_EDGE) return null;
    if (Math.max(width, height) < PAGE_IMAGE_MIN_LONG_EDGE) return null;

    const mediaType = EXT_TYPE[blob.type.replace('image/', '')];
    // base64 比原文件大约多三分之一，原图足够小就不重新编码。
    const fitsAsIs =
      mediaType &&
      mediaType !== 'image/gif' &&
      Math.max(width, height) <= MAX_IMAGE_EDGE &&
      blob.size * 1.34 <= PAGE_IMAGE_TARGET_CHARS;
    const dataUrl = fitsAsIs
      ? `data:${mediaType};base64,${imageDataUrlToBase64(await readFileAsDataUrl(blob))}`
      : await shrinkToJpeg(image, PAGE_IMAGE_TARGET_CHARS);
    if (!isChatImage({ dataUrl })) throw new ChatImageError('readFailed');
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fileToChatImage(
  file: File,
  onProgress?: (ratio: number) => void
): Promise<{ dataUrl: string }> {
  const mediaType = resolveImageType(file);
  if (!mediaType) {
    throw new ChatImageError('unsupported');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ChatImageError('tooLarge');
  }

  const raw = await readFileAsDataUrl(file, (ratio) => onProgress?.(ratio * 0.35));
  const dataUrl = IMAGE_PREFIX.test(raw)
    ? raw
    : `data:${mediaType};base64,${imageDataUrlToBase64(raw)}`;
  const compressed = await maybeCompress(dataUrl, mediaType, (ratio) =>
    onProgress?.(0.35 + ratio * 0.65)
  );
  onProgress?.(1);
  if (!isChatImage({ dataUrl: compressed })) {
    throw new ChatImageError('readFailed');
  }
  return { dataUrl: compressed };
}
