import { useMemo, useState, type ReactNode } from 'react';
import { Sheet } from '@ddrl/ui';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';

import { pageImageDataUrl } from '../../../page/images';
import { estimatePageTokens } from '../../../page/tokens';
import { hostnameOf } from '../../../utils/url';

import type { PageImage, PageRef } from '../../../page/types';

/** 已下载的图直接用本地数据。没有下载过的按原文地址显示，空 Referer 躲开常见防盗链。 */
function PreviewImage({ src, alt, images }: { src?: string; alt?: string; images?: PageImage[] }) {
  const [remote, setRemote] = useState(false);
  const [failed, setFailed] = useState(false);
  const dataUrl = typeof src === 'string' ? pageImageDataUrl(images, src) : undefined;
  const original = typeof src === 'string' && /^https?:\/\//i.test(src) ? src : undefined;
  const shown = failed ? undefined : !remote && dataUrl ? dataUrl : original;
  if (!shown) return <span>{alt ? `[${alt}]` : ''}</span>;
  return (
    <img
      src={shown}
      alt={alt ?? ''}
      referrerPolicy="no-referrer"
      className="my-2 inline-block h-auto max-w-full align-top rounded-control"
      onError={() => {
        if (dataUrl && shown === dataUrl && original) setRemote(true);
        else setFailed(true);
      }}
    />
  );
}

/** 抓取结果的全文预览。 */
export function PagePreviewSheet({
  page,
  open,
  onOpenChange,
  footer,
}: {
  page: PageRef;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const tokens = useMemo(
    () => estimatePageTokens(page.content, page.images?.length ?? 0),
    [page.content, page.images]
  );

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={page.title || t('chat.page.previewTitle')}
      description={`${t('chat.page.previewTitle')} · ${hostnameOf(page.url)} · ${t('chat.page.tokens', { count: tokens })}`}
      closeLabel={t('formAction.close')}
      side="full"
      footer={footer}
    >
      <div className="markdown pt-1 text-body">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            img: ({ src, alt }) => <PreviewImage src={src} alt={alt} images={page.images} />,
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
  );
}
