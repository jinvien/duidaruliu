import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';

import { GLASS_RADIUS } from '../../lib/tokens';
import { GlassSurface } from '../glass/GlassSurface';
import { Button } from './button';

function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Backdrop className="fade-backdrop fixed inset-0 z-40 bg-black/25" />
        <AlertDialogPrimitive.Popup className="glass-pop fixed top-1/2 left-1/2 z-50 w-[min(340px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 outline-none">
          <GlassSurface
            radius={GLASS_RADIUS.dialog}
            refraction="always"
            variant="regular"
            pad={16}
            className="p-4"
          >
            <AlertDialogPrimitive.Title className="text-title font-semibold">
              {title}
            </AlertDialogPrimitive.Title>
            {description ? (
              <AlertDialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                {description}
              </AlertDialogPrimitive.Description>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <AlertDialogPrimitive.Close render={<Button variant="ghost" size="sm" />}>
                {cancelLabel}
              </AlertDialogPrimitive.Close>
              <Button
                size="sm"
                variant={destructive ? 'destructive' : 'prominent'}
                onClick={() => {
                  onConfirm();
                  onOpenChange(false);
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </GlassSurface>
        </AlertDialogPrimitive.Popup>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}

export { ConfirmDialog };
