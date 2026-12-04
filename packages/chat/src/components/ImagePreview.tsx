import { useEffect, useRef, type ReactNode } from 'react';
import { cn, ImagePreview as ImagePreviewDialog, type ImagePreviewItem } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

export function ImagePreview({
  open,
  onOpenChange,
  images,
  index,
  onIndexChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: ImagePreviewItem[];
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const { t } = useTranslation();
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  useEffect(() => {
    if (open && images.length === 0) onOpenChangeRef.current(false);
  }, [open, images.length]);

  const total = images.length;
  const current = total === 0 ? 0 : Math.min(Math.max(index, 0), total - 1) + 1;

  return (
    <ImagePreviewDialog
      open={open && total > 0}
      onOpenChange={onOpenChange}
      images={images}
      index={index}
      onIndexChange={onIndexChange}
      label={t('chat.imagePreview.label')}
      closeLabel={t('formAction.close')}
      previousLabel={t('chat.imagePreview.previous')}
      nextLabel={t('chat.imagePreview.next')}
      positionLabel={t('chat.imagePreview.position', { current, total })}
      unavailableLabel={t('chat.imagePreview.unavailable')}
    />
  );
}

/**
 * 一组图片在同一次渲染里按文档顺序领号。父组件每次渲染把 generation 加一、seen 清零；
 * 子树只在 generation 变化时重新领取，自己的状态更新不会把后面的图往后挤。
 */
export function usePreviewSlot(generation: number, take: () => number | null) {
  const slot = useRef({ generation: -1, index: -1 });
  if (slot.current.generation !== generation) {
    slot.current.generation = generation;
    const next = take();
    slot.current.index = next == null ? -1 : next;
  }
  return slot.current.index;
}

/** 包住一张可点的图。读屏标签走「预览」这个动作。 */
export function PreviewImageButton({
  alt,
  className,
  onClick,
  children,
}: {
  alt: string;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const name = alt.trim();
  return (
    <button
      type="button"
      className={cn(
        'cursor-zoom-in border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
        className
      )}
      aria-label={
        name ? t('chat.imagePreview.openNamed', { alt: name }) : t('chat.imagePreview.open')
      }
      onClick={onClick}
    >
      {children}
    </button>
  );
}
