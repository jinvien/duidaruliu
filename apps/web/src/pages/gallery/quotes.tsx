import type { ComponentType, ReactNode } from 'react';
import { ChatBubbleIcon, FileIcon, HistoryIcon } from 'tdesign-icons-react';

import { cn } from '@ddrl/ui';

import { Section } from './stage';

type MarkIcon = ComponentType<{ className?: string }>;

const LINK =
  'underline-offset-4 transition-colors duration-150 group-hover:text-brand group-hover:underline';

const TITLE = '液态玻璃在界面里怎么用';
const HOST = 'developer.apple.com';
const TEXT = '这段和上面的文章有关，帮我看看圆角是否合适。';
const PAGE = 'https://developer.apple.com/design/';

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

function TextBubble({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'rounded-card bg-brand px-3 py-2 text-sm leading-relaxed text-white',
        className
      )}
    >
      {TEXT}
    </div>
  );
}

function OneLine({
  icon: Icon,
  text,
  link = false,
}: {
  icon: MarkIcon;
  text: string;
  /** 只有文章会打开网页，悬停时才表现成链接。 */
  link?: boolean;
}) {
  const box = cn(
    'flex w-fit max-w-full min-w-0 items-center gap-1.5 self-end rounded-card border border-line px-3 py-1.5 text-xs text-muted-foreground',
    link && 'group'
  );
  const body = (
    <>
      <Icon
        className={cn(
          'size-3.5 shrink-0',
          link && 'transition-colors duration-150 group-hover:text-brand'
        )}
      />
      <span className={cn('truncate', link && LINK)}>{text}</span>
    </>
  );
  if (!link) return <span className={box}>{body}</span>;
  return (
    <a href={PAGE} target="_blank" rel="noreferrer" className={box}>
      {body}
    </a>
  );
}

export function Quotes() {
  return (
    <Section id="quote">
      <div className="grid gap-4 md:grid-cols-2">
        <Lane name="一行线框" note="聊天里的定稿。外框跟着文字走，悬停时文章变成链接。">
          <OneLine link icon={FileIcon} text={`${TITLE} · ${HOST}`} />
          <TextBubble />
        </Lane>
        <Lane name="图标区分类型" note="文章、之前的回答、历史消息各用一个图标。只有文章是链接。">
          <OneLine link icon={FileIcon} text={`${TITLE} · ${HOST}`} />
          <OneLine icon={ChatBubbleIcon} text="先看外层圆角，再决定卡片要不要嵌进去。" />
          <OneLine icon={HistoryIcon} text="昨天：这段玻璃的圆角好像偏大。" />
          <TextBubble />
        </Lane>
      </div>
    </Section>
  );
}
