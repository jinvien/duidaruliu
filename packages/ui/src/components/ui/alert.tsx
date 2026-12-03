import { X } from 'lucide-react';

import { cn } from '../../lib/utils';

function Alert({
  tone = 'info',
  children,
  action,
  onClose,
  closeLabel,
}: {
  tone?: 'info' | 'warning' | 'danger';
  children: React.ReactNode;
  action?: React.ReactNode;
  onClose?: () => void;
  /** 关闭按钮的 aria 文案，给了 onClose 就必须给，走 i18n。 */
  closeLabel?: string;
}) {
  const toneClass =
    tone === 'danger'
      ? 'bg-danger-soft text-danger'
      : tone === 'warning'
        ? 'bg-warning-soft'
        : 'bg-fill';
  return (
    <div
      className={cn('flex items-start gap-2 rounded-xl px-3 py-2 text-sm', toneClass)}
      role="status"
    >
      <div className="min-w-0 flex-1">{children}</div>
      {action}
      {onClose ? (
        <button
          type="button"
          className="flex size-6 shrink-0 items-center justify-center text-muted-foreground outline-none transition-colors hover:text-foreground"
          onClick={onClose}
          aria-label={closeLabel ?? 'close'}
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export { Alert };
