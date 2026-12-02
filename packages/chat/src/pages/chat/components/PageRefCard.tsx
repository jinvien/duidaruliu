import { FC, useMemo, useState } from 'react';
import { Badge, Button, Sheet } from '@ddrl/ui';
import { Eye, FileText, LoaderCircle, TriangleAlert, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';

import { estimateTokens } from '../../../page/tokens';

import type { PageRef } from '../../../page/types';

export type PageChip = { key: string; label: string; text: string };

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

const cardShell =
  'rounded-2xl border border-foreground/8 bg-background/90 p-2.5 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.04)]';

/** 引用页面的加载态和失败态，和引用卡片占同一个位置，不再单独弹横条。 */
export const PageStatusCard: FC<{ state: 'loading' | 'error'; text: string; onClose?: () => void }> = ({
  state,
  text,
  onClose,
}) => {
  const { t } = useTranslation();
  return (
    <div className={`${cardShell} transition-[opacity,translate] duration-200 ease-out starting:translate-y-1 starting:opacity-0`} role="status">
      <div className="flex items-center gap-2.5">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
            state === 'error' ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400' : 'bg-foreground/6 text-muted-foreground'
          }`}
        >
          {state === 'error' ? <TriangleAlert className="size-4" /> : <LoaderCircle className="size-4 animate-spin" />}
        </span>
        <span className={`min-w-0 flex-1 ${state === 'error' ? '' : 'text-muted-foreground'}`}>{text}</span>
        {onClose ? (
          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={t('formAction.close')} onClick={onClose}>
            <X className="size-4" />
          </Button>
        ) : null}
      </div>
    </div>
  );
};

type Props = {
  page: PageRef;
  chips: PageChip[];
  contextLimit: number | null;
  disabled?: boolean;
  onRemove: () => void;
  onChip: (text: string) => void;
};

const PageRefCard: FC<Props> = ({ page, chips, contextLimit, disabled, onRemove, onChip }) => {
  const { t } = useTranslation();
  const [previewOpen, setPreviewOpen] = useState(false);
  const tokens = useMemo(() => estimateTokens(page.content), [page.content]);
  const overflow = contextLimit != null && tokens > contextLimit;

  return (
    <div className={cardShell}>
      <div className="flex items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground/6 text-muted-foreground">
          <FileText className="size-4" />
        </span>
        <button
          type="button"
          className="min-w-0 flex-1 text-left outline-none"
          onClick={() => setPreviewOpen(true)}
        >
          <span className="block truncate font-medium">{page.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{hostnameOf(page.url)}</span>
          {page.description ? (
            <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">{page.description}</span>
          ) : null}
        </button>
        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={t('chat.page.preview')} onClick={() => setPreviewOpen(true)}>
          <Eye className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={t('chat.page.remove')} onClick={onRemove}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge variant={overflow ? 'warning' : 'default'}>{t('chat.page.tokens', { count: tokens })}</Badge>
        {page.truncated ? <Badge variant="warning">{t('chat.page.truncated')}</Badge> : null}
        {overflow ? (
          <span className="text-xs text-amber-700 dark:text-amber-300">
            {t('chat.page.overContext', { limit: contextLimit })}
          </span>
        ) : null}
      </div>
      {chips.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <Button key={chip.key} size="sm" variant="secondary" disabled={disabled} onClick={() => onChip(chip.text)}>
              {chip.label}
            </Button>
          ))}
        </div>
      ) : null}
      <Sheet
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={page.title || t('chat.page.previewTitle')}
        description={`${t('chat.page.previewTitle')} · ${hostnameOf(page.url)} · ${t('chat.page.tokens', { count: tokens })}`}
        closeLabel={t('formAction.close')}
        side="full"
      >
        <div className="markdown pt-1 text-[15px]">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              img: ({ alt }) => <span>{alt ? `[${alt}]` : ''}</span>,
              a: ({ href, children }) => (
                <a href={href} target="_blank" rel="noreferrer noopener">
                  {children}
                </a>
              ),
            }}
          >
            {page.content}
          </ReactMarkdown>
        </div>
      </Sheet>
    </div>
  );
};

export default PageRefCard;
