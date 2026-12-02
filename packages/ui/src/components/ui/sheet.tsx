import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';

import { cn } from '../../lib/utils';
import { GlassSurface } from '../glass/GlassSurface';

function Sheet({
  open,
  onOpenChange,
  title,
  children,
  side = 'bottom',
  footer,
  bare = false,
  label,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  side?: 'bottom' | 'left' | 'full';
  footer?: React.ReactNode;
  /** Children lay out the whole sheet themselves: no title row, padding or inner scroller. */
  bare?: boolean;
  /** Accessible name when there is no visible title. */
  label?: string;
}) {
  const position =
    side === 'full'
      ? 'inset-2'
      : side === 'left'
        ? 'inset-y-2 left-2 w-[min(300px,calc(100%-16px))]'
        : 'inset-x-2 bottom-2 max-h-[min(88%,680px)]';
  const opaque = side === 'full';
  const body = bare ? (
    children
  ) : (
    <SheetBody title={title} footer={footer}>
      {children}
    </SheetBody>
  );
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={cn('fade-backdrop fixed inset-0 z-40', side === 'left' ? 'bg-black/15' : 'bg-black/25')}
        />
        <DialogPrimitive.Popup
          data-side={side}
          aria-label={label}
          className={cn('sheet-pop fixed z-50 flex flex-col outline-none', position)}
        >
          {opaque ? (
            <div className="sheet-solid flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] bg-background shadow-xl">
              {body}
            </div>
          ) : (
            <GlassSurface
              radius={28}
              refraction="always"
              variant="regular"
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
  children,
  footer,
}: {
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {title ? (
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2 text-[15px] font-semibold">
          <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">{children}</div>
      {footer ? <div className="flex items-center justify-end gap-2 px-4 pt-1 pb-3">{footer}</div> : null}
    </div>
  );
}

export { Sheet };
