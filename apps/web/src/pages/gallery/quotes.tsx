import { useState, type ComponentType, type ReactNode } from 'react';
import { ChatBubbleIcon, FileIcon, HistoryIcon, JumpIcon } from 'tdesign-icons-react';

import { Button, cn, ImagePreview, type ImagePreviewItem } from '@ddrl/ui';
import { PagePreviewSheet } from '../../../../../packages/chat/src/pages/chat/components/PagePreviewSheet';

import { Section } from './stage';

import type { PageRef } from '../../../../../packages/chat/src/page/types';

type MarkIcon = ComponentType<{ className?: string }>;

const TITLE = '液态玻璃在界面里怎么用';
const HOST = 'developer.apple.com';
const TEXT = '这段和上面的文章有关，帮我看看圆角是否合适。';
const PAGE = 'https://developer.apple.com/design/';
const FIGURE = 'https://developer.apple.com/design/glass.png';
const FIGURE_DATA =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAAC0CAIAAABqhmJGAAAB7klEQVR42u3TwQkAIAwEwdRt4xIQtAV/JjgwFdyxEWMDXZkABAwIGBAwCBgQMCBgQMAgYEDAgIBBwICAAQEDAgYBAwIGBAwIGAQMCBgQMAgY+DLgmQu4JGAQsIBBwAIGAYOABQwCFjAIGBAwCFjAIGABg4BBwAIGAQsYBAwIGAQsYBCwgEHAgIBBwAIGAQsYBAwCFjAIWMAgYEDAIGABg4AFDAIGBAwCFjAIWMAgYBCwgEHAAgYBAwIGAQsYBCxgEDAIWMAgYAGDgAUMAgYBCxgELGAQMCBgELCAQcACBgGDgAUMAhYwCBgQMAhYwCBgAYOAAQGDgAUMAhYwCBgELGAQsIBBwICAQcACBgELGAQMCBgELGAQsIBBwCBgAYOABQwCBgQMAhYwCFjAIGAQsIBBwAIGAXsFBAwCFjAIWMAgYEDAIGABg4AFDAIGAQsYBCxgEDAgYBCwgEHAAgYBAwIGAQsYBCxgEDAIWMAgYAGDgAEBg4AFDAIWMAgYEDAIWMAgYAGDgEHAAgYBCxgEDAgYBCxgELCAQcAgYAGDgAUMAgYEDAIWMAhYwCBgQMAgYAGDgAUMAgYBVwgYeMAEIGBAwICAQcCAgAEBAwIGAQMCBgQMAgYEDAgYEDAIGBAwIGBAwCBgQMCAgEHAQCcHgpu5C0neD6MAAAAASUVORK5CYII=';
const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-brand/40';
const IMAGE_BUTTON = `cursor-zoom-in border-0 bg-fill p-0 ${FOCUS}`;

function swatch(label: string, color: string, width = 640, height = 640) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="52%" fill="white" font-size="96" font-family="sans-serif" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const ONE: ImagePreviewItem = { src: swatch('图', '#3b6cff', 960, 400), alt: '一张图片' };
const MANY: ImagePreviewItem[] = [
  ['一', '#3b6cff'],
  ['二', '#7a4dff'],
  ['三', '#1683c4'],
  ['四', '#4c5fd7'],
  ['五', '#2a7ab0'],
  ['六', '#6a4cc4'],
].map(([label, color]) => ({ src: swatch(label, color), alt: `第${label}张` }));
const SAMPLE_PAGE: PageRef = {
  url: PAGE,
  title: TITLE,
  description: '',
  truncated: false,
  images: [{ url: FIGURE, dataUrl: FIGURE_DATA }],
  content: [
    '液态玻璃把模糊、高光和折射收成一层。控件直接浮在内容上面。',
    '',
    '## 什么时候用',
    '',
    '- 菜单、气泡和底部弹层，需要透出后面的页面。',
    '- 输入区和顶栏，内容滚过时从材料下面穿过去。',
    '- 同一层只用一块玻璃，避免两层叠在一起发糊。',
    '',
    '## 圆角和字号',
    '',
    '单行控件用胶囊。卡片和气泡用卡片圆角。玻璃容器从同一份圆角取值，和里面的按钮保持同心。',
    '',
    '字号只用现有的六档。标题用 title，说明用 label。',
    '',
    '> 材料只负责表面。圆角、字号和动效仍然走原来的档位。',
    '',
    '## 抓取到的正文',
    '',
    '已经带上的图片显示在原来的位置。',
    '',
    `![界面示意](${FIGURE})`,
    '',
    `文中的链接仍然可以打开，例如 [Apple Design](${PAGE})。`,
  ].join('\n'),
};
const CHIP =
  'flex w-fit max-w-full min-w-0 items-center gap-1.5 self-end rounded-full border border-line px-3 py-1.5 text-xs text-muted-foreground';

function Lane({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div>
        <p className="text-body font-medium">{name}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{note}</p>
      </div>
      <div className="flex flex-col items-end rounded-card border border-line bg-background/40 p-4">
        <div className="flex w-full max-w-72 flex-col gap-1.5">{children}</div>
      </div>
    </div>
  );
}

function TextBubble() {
  return (
    <div className="rounded-bubble bg-brand px-3 py-2 text-sm leading-relaxed text-white">
      {TEXT}
    </div>
  );
}

function ShortBubble({ text }: { text: string }) {
  return (
    <div className="w-fit max-w-full self-end rounded-bubble bg-brand px-3 py-2 text-sm leading-relaxed text-white">
      {text}
    </div>
  );
}

/** 已发出的图片。一张保持原比例。多张用同样大小的缩略图，一行最多四张，多的换行并靠右。 */
function SentImages({
  images,
  onOpen,
}: {
  images: ImagePreviewItem[];
  onOpen: (index: number) => void;
}) {
  const only = images.length === 1 ? images[0] : undefined;
  if (only) {
    return (
      <button
        type="button"
        aria-label={`预览${only.alt}`}
        onClick={() => onOpen(0)}
        className={cn(IMAGE_BUTTON, 'block max-w-48 self-end overflow-hidden rounded-media')}
      >
        <img src={only.src} alt="" className="block max-h-32 max-w-48 object-contain" />
      </button>
    );
  }
  return (
    <div className="flex max-w-60 flex-wrap justify-end gap-1 self-end">
      {images.map((image, index) => (
        <button
          key={image.alt}
          type="button"
          aria-label={`预览${image.alt}`}
          onClick={() => onOpen(index)}
          className={cn(IMAGE_BUTTON, 'size-14 shrink-0 overflow-hidden rounded-control')}
        >
          <img src={image.src} alt="" className="size-full object-cover" />
        </button>
      ))}
    </div>
  );
}

function OneLine({ icon: Icon, text }: { icon: MarkIcon; text: string }) {
  return (
    <span className={CHIP}>
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{text}</span>
    </span>
  );
}

/** 已发出的文章引用：点标题看抓取后的全文，行尾图标仍打开原文。 */
function ArticleLine({ onPreview }: { onPreview: () => void }) {
  return (
    <span className={CHIP}>
      <button
        type="button"
        aria-label="查看全文"
        onClick={onPreview}
        className={cn('group flex min-w-0 items-center gap-1.5 rounded-control text-left', FOCUS)}
      >
        <FileIcon className="size-3.5 shrink-0 transition-colors duration-150 group-hover:text-brand" />
        <span className="truncate transition-colors duration-150 group-hover:text-brand">
          {TITLE} · {HOST}
        </span>
      </button>
      <a
        href={PAGE}
        target="_blank"
        rel="noreferrer"
        aria-label="打开原文"
        className={cn(
          'shrink-0 rounded-full transition-colors duration-150 hover:text-brand',
          FOCUS
        )}
      >
        <JumpIcon className="size-3.5" />
      </a>
    </span>
  );
}

function PagePreview({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <PagePreviewSheet
      page={SAMPLE_PAGE}
      open={open}
      onOpenChange={onOpenChange}
      footer={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => window.open(PAGE, '_blank', 'noopener,noreferrer')}
        >
          <JumpIcon className="size-4" />
          打开原文
        </Button>
      }
    />
  );
}

export function Quotes() {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ images: ImagePreviewItem[]; index: number } | null>(
    null
  );
  const openImages = (images: ImagePreviewItem[], index: number) => setPreview({ images, index });
  const previewImages = preview?.images ?? [];
  const previewIndex = preview?.index ?? 0;
  return (
    <Section id="quote">
      <div className="grid gap-4 md:grid-cols-2">
        <Lane name="一行线框" note="聊天里的定稿。点文章看抓取后的全文，行尾图标打开原文。">
          <ArticleLine onPreview={() => setOpen(true)} />
          <TextBubble />
        </Lane>
        <Lane name="图标区分类型" note="文章、之前的回答、历史消息各用一个图标。只有文章能看全文。">
          <ArticleLine onPreview={() => setOpen(true)} />
          <OneLine icon={ChatBubbleIcon} text="先看外层圆角，再决定卡片要不要嵌进去。" />
          <OneLine icon={HistoryIcon} text="昨天：这段玻璃的圆角好像偏大。" />
          <TextBubble />
        </Lane>
        <Lane name="一张图片" note="按原比例收在气泡上面。点开看大图。">
          <SentImages images={[ONE]} onOpen={(index) => openImages([ONE], index)} />
          <ShortBubble text="这张图里是什么" />
        </Lane>
        <Lane
          name="多张图片"
          note="一行最多四张，多的换到下一行，仍然靠右。点任意一张，从那张开始看，左右按钮和方向键切换。"
        >
          <SentImages images={MANY} onOpen={(index) => openImages(MANY, index)} />
          <ShortBubble text="这几张有什么区别" />
        </Lane>
      </div>
      <PagePreview open={open} onOpenChange={setOpen} />
      <ImagePreview
        open={preview != null}
        images={previewImages}
        index={previewIndex}
        onIndexChange={(index) =>
          setPreview((current) => (current ? { ...current, index } : current))
        }
        onOpenChange={(next) => {
          if (!next) setPreview(null);
        }}
        label="图片预览"
        closeLabel="关闭"
        previousLabel="上一张"
        nextLabel="下一张"
        positionLabel={`${previewIndex + 1} / ${Math.max(previewImages.length, 1)}`}
        unavailableLabel="无法显示图片"
      />
    </Section>
  );
}
