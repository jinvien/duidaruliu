import { useState } from 'react';
import { Button } from '@ddrl/ui';
import { ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { hostnameOf } from '../../../utils/url';

import { PagePreviewSheet } from './PagePreviewSheet';

import type { PageRef } from '../../../page/types';

const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-brand/40';

/** 已发出的文章引用。点标题看抓取后的全文，行尾图标打开原文。 */
function SentPageRef({ page }: { page: PageRef }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = page.images?.length ?? 0;
  const openOriginal = () => window.open(page.url, '_blank', 'noopener,noreferrer');

  return (
    <>
      <span className="flex w-fit max-w-[85%] min-w-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`group flex min-w-0 items-center gap-1.5 rounded-control text-left ${FOCUS}`}
        >
          <FileText className="size-3.5 shrink-0 transition-colors duration-150 group-hover:text-brand" />
          <span className="truncate transition-colors duration-150 group-hover:text-brand">
            {page.title} · {hostnameOf(page.url)}
          </span>
          {count ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 transition-colors duration-150 group-hover:text-brand">
              <ImageIcon className="size-3" />
              {count}
            </span>
          ) : null}
        </button>
        <a
          href={page.url}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={t('chat.page.openOriginal')}
          className={`shrink-0 rounded-full transition-colors duration-150 hover:text-brand ${FOCUS}`}
        >
          <ExternalLink className="size-3.5" />
        </a>
      </span>
      <PagePreviewSheet
        page={page}
        open={open}
        onOpenChange={setOpen}
        footer={
          <Button variant="secondary" size="sm" onClick={openOriginal}>
            <ExternalLink className="size-4" />
            {t('chat.page.openOriginal')}
          </Button>
        }
      />
    </>
  );
}

export default SentPageRef;
