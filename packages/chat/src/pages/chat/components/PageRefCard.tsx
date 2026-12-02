import { FC, useMemo, useState } from 'react';
import { Badge, Button, Sheet } from '@ddrl/ui';
import { Eye, Globe, X } from 'lucide-react';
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
    <div className="rounded-2xl bg-foreground/5 p-3 text-sm">
      <div className="flex items-start gap-2">
        <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <a href={page.url} target="_blank" rel="noreferrer" className="block truncate font-medium">
            {page.title}
          </a>
          <div className="text-xs text-muted-foreground">{hostnameOf(page.url)}</div>
          {page.description ? (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{page.description}</p>
          ) : null}
        </div>
        <Button variant="ghost" size="icon" className="size-8" aria-label={t('chat.page.preview')} onClick={() => setPreviewOpen(true)}>
          <Eye className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" className="size-8" aria-label={t('chat.page.remove')} onClick={onRemove}>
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
      <Sheet open={previewOpen} onOpenChange={setPreviewOpen} title={t('chat.page.previewTitle')} side="full">
        <div className="markdown text-sm">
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
