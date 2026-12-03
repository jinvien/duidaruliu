import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';

import { GLASS_RADIUS } from '../../lib/tokens';
import { cn } from '../../lib/utils';
import { GlassSurface } from '../glass/GlassSurface';

function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  side = 'bottom',
  footer,
  bare = false,
  dim = true,
  label,
  closeLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  /** Second line under the title, e.g. where the content comes from. */
  description?: React.ReactNode;
  children: React.ReactNode;
  side?: 'bottom' | 'left' | 'full';
  footer?: React.ReactNode;
  /** Children lay out the whole sheet themselves: no title row, padding or inner scroller. */
  bare?: boolean;
  /** A side panel the user works next to is not an interruption, so it keeps the page undimmed. */
  dim?: boolean;
  /** Accessible name when there is no visible title. */
  label?: string;
  /** 关闭按钮的 aria 文案，必传，调用方负责走 i18n。 */
  closeLabel: string;
}) {
  const position =
    side === 'full'
      ? 'inset-2'
      : side === 'left'
        ? 'inset-y-2 left-2 w-[min(300px,calc(100%-16px))]'
        : 'inset-x-2 bottom-2 max-h-[80%]';
  const opaque = side === 'full';
  const body = bare ? (
    children
  ) : (
    <SheetBody title={title} description={description} footer={footer} closeLabel={closeLabel}>
      {children}
    </SheetBody>
  );
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={cn('fade-backdrop fixed inset-0 z-40', dim ? 'bg-black/25' : 'bg-transparent')}
        />
        <DialogPrimitive.Popup
          data-side={side}
          aria-label={label}
          className={cn('sheet-pop fixed z-50 flex flex-col outline-none', position)}
        >
          {opaque ? (
            <div className="sheet-solid flex min-h-0 flex-1 flex-col overflow-hidden rounded-sheet bg-background shadow-sheet">
              {body}
            </div>
          ) : (
            <GlassSurface
              radius={GLASS_RADIUS.sheet}
              refraction="always"
              variant={side === 'left' ? 'thick' : 'regular'}
              pad={8}
              className="flex min-h-0 flex-1 flex-col"
            >
              {body}
            </GlassSurface>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function SheetBody({
  title,
  description,
  children,
  footer,
  closeLabel,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel: string;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {title ? (
        <div className="flex shrink-0 items-start gap-3 border-b border-line px-4 pt-3.5 pb-3">
          <div className="min-w-0 flex-1 pt-0.5">
            <DialogPrimitive.Title className="line-clamp-2 text-title leading-snug font-semibold">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-0.5 truncate text-label text-muted-foreground">
                {description}
              </DialogPrimitive.Description>
            ) : null}
          </div>
          <DialogPrimitive.Close
            aria-label={closeLabel}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-fill-hover text-muted-foreground outline-none transition-[background-color,color,scale] duration-150 hover:bg-fill-pressed hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.92]"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-4">
        {children}
      </div>
      {footer ? (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export { Sheet };
