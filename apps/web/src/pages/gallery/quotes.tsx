import { useState, type ComponentType, type ReactNode } from 'react';
import { ChatBubbleIcon, FileIcon, HistoryIcon, JumpIcon } from 'tdesign-icons-react';

import { Button, cn } from '@ddrl/ui';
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
      </div>
      <PagePreview open={open} onOpenChange={setOpen} />
    </Section>
  );
}
