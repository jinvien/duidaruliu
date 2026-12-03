import { FC, useMemo, useState } from 'react';
import { Badge, Button, Sheet } from '@ddrl/ui';
import {
  Eye,
  FileText,
  Image as ImageIcon,
  Link2,
  LoaderCircle,
  TriangleAlert,
  X,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';

import { APPROX_IMAGE_TOKENS, listPageImageUrls } from '../../../page/images';
import { estimateTokens } from '../../../page/tokens';

import type { PageImageStatus } from '../../../store/pageSlice';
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
  'rounded-xl border border-foreground/8 bg-background/90 p-3 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.04)]';

/** 引用页面的加载态和失败态，和引用卡片占同一个位置，不再单独弹横条。 */
export const PageStatusCard: FC<{
  state: 'loading' | 'error';
  text: string;
  onClose?: () => void;
}> = ({ state, text, onClose }) => {
  const { t } = useTranslation();
  return (
    <div
      className={`${cardShell} transition-[opacity,translate] duration-200 ease-out starting:translate-y-1 starting:opacity-0`}
      role="status"
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
            state === 'error'
              ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              : 'bg-foreground/6 text-muted-foreground'
          }`}
        >
          {state === 'error' ? (
            <TriangleAlert className="size-4" />
          ) : (
            <LoaderCircle className="size-4 animate-spin" />
          )}
        </span>
        <span className={`min-w-0 flex-1 ${state === 'error' ? '' : 'text-muted-foreground'}`}>
          {text}
        </span>
        {onClose ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            aria-label={t('formAction.close')}
            onClick={onClose}
          >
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
  imageStatus: PageImageStatus;
  /** 有值时说明当前模型带不了图片，按钮置灰并用它做提示。 */
  imagesBlockedHint?: string;
  onRemove: () => void;
  onChip: (text: string) => void;
  onToggleImages: () => void;
  onRemoveImage: (url: string) => void;
};

const PageRefCard: FC<Props> = ({
  page,
  chips,
  contextLimit,
  disabled,
  imageStatus,
  imagesBlockedHint,
  onRemove,
  onChip,
  onToggleImages,
  onRemoveImage,
}) => {
  const { t } = useTranslation();
  const [previewOpen, setPreviewOpen] = useState(false);
  const textTokens = useMemo(() => estimateTokens(page.content), [page.content]);
  const hasImageCandidates = useMemo(
    () => listPageImageUrls(page.content).length > 0,
    [page.content]
  );
  const images = page.images ?? [];
  const tokens = textTokens + images.length * APPROX_IMAGE_TOKENS;
  const overflow = contextLimit != null && tokens > contextLimit;
  const linkedCount = images.filter((image) => !image.dataUrl).length;
  const imageByUrl = useMemo(
    () =>
      new Map(
        (page.images ?? []).flatMap((image): [string, string][] =>
          image.dataUrl ? [[image.url, image.dataUrl]] : []
        )
      ),
    [page.images]
  );
  const imagesOn = imageStatus === 'on';
  const imagesLoading = imageStatus === 'loading';
  const imageLabel = imagesLoading
    ? t('chat.page.imagesLoading')
    : imagesOn
      ? t('chat.page.imagesOn', { count: images.length })
      : t('chat.page.imagesOff');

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
          <span className="block truncate text-xs text-muted-foreground">
            {hostnameOf(page.url)}
          </span>
          {page.description ? (
            <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
              {page.description}
            </span>
          ) : null}
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground"
          aria-label={t('chat.page.preview')}
          onClick={() => setPreviewOpen(true)}
        >
          <Eye className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground"
          aria-label={t('chat.page.remove')}
          onClick={onRemove}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge variant={overflow ? 'warning' : 'default'}>
          {t('chat.page.tokens', { count: tokens })}
        </Badge>
        {page.truncated ? <Badge variant="warning">{t('chat.page.truncated')}</Badge> : null}
        {hasImageCandidates ? (
          <button
            type="button"
            aria-pressed={imagesOn}
            disabled={Boolean(imagesBlockedHint) || imagesLoading}
            title={
              imagesBlockedHint ??
              (imagesOn ? t('chat.page.imagesTurnOff') : t('chat.page.imagesHint'))
            }
            className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40 disabled:cursor-not-allowed disabled:opacity-50 ${
              imagesOn
                ? 'bg-[var(--accent-blue)] text-white'
                : 'bg-foreground/6 text-muted-foreground hover:bg-foreground/10'
            }`}
            onClick={onToggleImages}
          >
            {imagesLoading ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <ImageIcon className="size-3.5" />
            )}
            {imageLabel}
          </button>
        ) : null}
        {overflow ? (
          <span className="text-xs text-amber-700 dark:text-amber-300">
            {t('chat.page.overContext', { limit: contextLimit })}
          </span>
        ) : null}
      </div>
      {imagesOn && images.length ? (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
          {images.map((image, index) => (
            <div
              key={image.url}
              className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-foreground/6"
            >
              {image.dataUrl ? (
                <img
                  src={image.dataUrl}
                  alt={t('chat.page.imageIndex', { index: index + 1 })}
                  className="size-full object-cover"
                />
              ) : (
                <span
                  className="flex size-full items-center justify-center text-muted-foreground"
                  title={image.url}
                >
                  <Link2 className="size-4" />
                </span>
              )}
              <button
                type="button"
                className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                aria-label={t('chat.removeImage')}
                onClick={() => onRemoveImage(image.url)}
              >
                <X className="size-2.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {imagesOn && linkedCount ? (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {t('chat.page.imagesLinked', { count: linkedCount })}
        </p>
      ) : null}
      {chips.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <Button
              key={chip.key}
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={() => onChip(chip.text)}
            >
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
              // 只显示已经带上的图，预览不再额外请求外部地址。
              img: ({ src, alt }) => {
                const dataUrl = typeof src === 'string' ? imageByUrl.get(src) : undefined;
                if (dataUrl)
                  return <img src={dataUrl} alt={alt ?? ''} className="my-2 max-h-80 rounded-lg" />;
                return <span>{alt ? `[${alt}]` : ''}</span>;
              },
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
