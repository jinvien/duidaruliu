import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Sheet } from '@ddrl/ui';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';

import { ImagePreview, PreviewImageButton, usePreviewSlot } from '../../../components/ImagePreview';
import { pageImageDataUrl } from '../../../page/images';
import { estimatePageTokens } from '../../../page/tokens';
import { listMarkdownImages, sameImageSrc } from '../../../utils/markdownImages';
import { hostnameOf } from '../../../utils/url';

import type { ImagePreviewItem } from '@ddrl/ui';
import type { PageRef } from '../../../page/types';

type ShownImage = ImagePreviewItem & {
  markdownSrc: string;
  fallback?: string;
};

/** 正文里能点开的图。已下载的用本地数据，没有的用原文地址。 */
function shownPageImages(page: PageRef): ShownImage[] {
  return listMarkdownImages(page.content).flatMap((image) => {
    const dataUrl = pageImageDataUrl(page.images, image.src);
    const remote = /^https?:\/\//i.test(image.src) ? image.src : undefined;
    const src = dataUrl ?? remote;
    if (!src) return [];
    return [
      {
        src,
        alt: image.alt,
        markdownSrc: image.src,
        fallback: dataUrl && remote && dataUrl !== remote ? remote : undefined,
      },
    ];
  });
}

const PageImageFrame = createContext<{
  generation: number;
  seen: { current: number };
  items: ShownImage[];
  openAt: (index: number, src: string) => void;
  openOne: (image: ImagePreviewItem) => void;
} | null>(null);

function PageMarkdownImage({ src, alt }: { src?: string; alt?: string }) {
  const frame = useContext(PageImageFrame);
  const source = typeof src === 'string' ? src : '';
  const altText = alt ?? '';
  const index = usePreviewSlot(frame?.generation ?? 0, () => {
    if (!frame || !source) return null;
    const item = frame.items[frame.seen.current];
    if (!item || !sameImageSrc(item.markdownSrc, source)) return null;
    const at = frame.seen.current;
    frame.seen.current += 1;
    return at;
  });
  if (!source) return null;
  const item = frame && index >= 0 ? frame.items[index] : undefined;
  if (!frame || !item) {
    return (
      <PreviewImageButton
        alt={altText}
        className="my-2 inline-block max-w-full align-top"
        onClick={() => frame?.openOne({ src: source, alt: altText })}
      >
        <img
          src={source}
          alt=""
          referrerPolicy="no-referrer"
          className="h-auto max-w-full rounded-media"
        />
      </PreviewImageButton>
    );
  }
  return <PageImage item={item} onOpen={(shown) => frame.openAt(index, shown)} />;
}

/** 已下载的图直接用本地数据。加载失败时改用原文地址，空 Referer 躲开常见防盗链。 */
function PageImage({ item, onOpen }: { item: ShownImage; onOpen: (src: string) => void }) {
  const [remote, setRemote] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = failed ? undefined : remote && item.fallback ? item.fallback : item.src;
  if (!shown) return <span>{item.alt ? `[${item.alt}]` : ''}</span>;
  return (
    <PreviewImageButton
      alt={item.alt}
      className="my-2 inline-block max-w-full align-top"
      onClick={() => onOpen(shown)}
    >
      <img
        src={shown}
        alt=""
        referrerPolicy="no-referrer"
        className="h-auto max-w-full rounded-media"
        onError={() => {
          if (!remote && item.fallback) setRemote(true);
          else setFailed(true);
        }}
      />
    </PreviewImageButton>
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
  const items = useMemo(() => shownPageImages(page), [page]);
  const generation = useRef(0);
  const seen = useRef(0);
  generation.current += 1;
  seen.current = 0;
  const [preview, setPreview] = useState<{ images: ImagePreviewItem[]; index: number } | null>(
    null
  );
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const openAt = (index: number, src: string) => {
    setPreview({
      index,
      images: itemsRef.current.map((item, itemIndex) => ({
        src: itemIndex === index ? src : item.src,
        alt: item.alt,
      })),
    });
  };
  const openOne = (image: ImagePreviewItem) => setPreview({ images: [image], index: 0 });

  return (
    <>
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
          <PageImageFrame.Provider
            value={{ generation: generation.current, seen, items, openAt, openOne }}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                img: PageMarkdownImage,
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noreferrer noopener">
                    {children}
                  </a>
                ),
              }}
            >
              {page.content}
            </ReactMarkdown>
          </PageImageFrame.Provider>
        </div>
      </Sheet>
      <ImagePreview
        open={preview != null}
        images={preview?.images ?? []}
        index={preview?.index ?? 0}
        onIndexChange={(index) =>
          setPreview((current) => (current ? { ...current, index } : current))
        }
        onOpenChange={(next) => {
          if (!next) setPreview(null);
        }}
      />
    </>
  );
}
