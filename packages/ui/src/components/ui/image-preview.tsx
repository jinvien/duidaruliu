import { useEffect, useState } from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

import { Button } from './button';

export type ImagePreviewItem = {
  src: string;
  alt: string;
};

const controlClass = 'bg-scrim-strong text-white hover:bg-scrim-stronger';

/** 点开一组图片。操作放在画面以外，多张时用左右按钮和方向键切换，到两端停住。 */
function ImagePreview({
  open,
  onOpenChange,
  images,
  index,
  onIndexChange,
  label,
  closeLabel,
  previousLabel,
  nextLabel,
  positionLabel,
  unavailableLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: ImagePreviewItem[];
  index: number;
  onIndexChange: (index: number) => void;
  /** 对话框的名字，调用方负责走 i18n。 */
  label: string;
  closeLabel: string;
  previousLabel: string;
  nextLabel: string;
  /** 多张图时的位置，例如「2 / 5」。 */
  positionLabel: string;
  unavailableLabel: string;
}) {
  const total = images.length;
  const current = total === 0 ? 0 : Math.min(Math.max(index, 0), total - 1);
  const image = images[current];
  const multiple = total > 1;
  const [failedAt, setFailedAt] = useState<number | null>(null);
  const failed = !image || failedAt === current;

  useEffect(() => {
    if (!open) setFailedAt(null);
  }, [open]);

  const move = (next: number) => {
    if (next < 0 || next >= total) return;
    onIndexChange(next);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fade-backdrop fixed inset-0 z-[80] bg-scrim-stronger" />
        <DialogPrimitive.Popup
          className="image-pop fixed inset-0 z-[90] flex flex-col gap-3 p-3 outline-none"
          onClick={(event) => {
            if (event.target instanceof HTMLElement && event.target.dataset.dismiss != null) {
              onOpenChange(false);
            }
          }}
          onKeyDown={(event) => {
            if (!multiple || event.altKey || event.metaKey || event.ctrlKey) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            move(event.key === 'ArrowLeft' ? current - 1 : current + 1);
          }}
        >
          <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
          <div data-dismiss="" className="flex h-10 shrink-0 items-center justify-end">
            <DialogPrimitive.Close
              aria-label={closeLabel}
              render={<Button variant="secondary" size="icon" className={controlClass} />}
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <div data-dismiss="" className="flex min-h-0 flex-1 items-center justify-center">
            {image && !failed ? (
              <img
                key={current}
                src={image.src}
                alt={image.alt}
                referrerPolicy="no-referrer"
                className="image-pop-frame max-h-full max-w-full rounded-media object-contain"
                onError={() => setFailedAt(current)}
              />
            ) : (
              <p className="image-pop-frame px-6 text-center text-sm text-white">
                {unavailableLabel}
              </p>
            )}
          </div>
          {multiple ? (
            <div data-dismiss="" className="flex h-10 shrink-0 items-center justify-center gap-3">
              <Button
                variant="secondary"
                size="icon"
                className={controlClass}
                aria-label={previousLabel}
                disabled={current === 0}
                onClick={() => move(current - 1)}
              >
                <ChevronLeft className="size-5" />
              </Button>
              <DialogPrimitive.Description
                aria-live="polite"
                className="min-w-12 text-center text-label text-white"
              >
                {positionLabel}
              </DialogPrimitive.Description>
              <Button
                variant="secondary"
                size="icon"
                className={controlClass}
                aria-label={nextLabel}
                disabled={current === total - 1}
                onClick={() => move(current + 1)}
              >
                <ChevronRight className="size-5" />
              </Button>
            </div>
          ) : (
            <DialogPrimitive.Description className="sr-only">
              {image?.alt || label}
            </DialogPrimitive.Description>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export { ImagePreview };
