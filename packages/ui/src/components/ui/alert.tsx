import { cn } from '../../lib/utils';

function Alert({
  tone = 'info',
  children,
  action,
  onClose,
}: {
  tone?: 'info' | 'warning' | 'danger';
  children: React.ReactNode;
  action?: React.ReactNode;
  onClose?: () => void;
}) {
  const toneClass =
    tone === 'danger'
      ? 'bg-destructive/10 text-destructive'
      : tone === 'warning'
        ? 'bg-amber-500/12'
        : 'bg-foreground/6';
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
          className="text-xs text-muted-foreground"
          onClick={onClose}
          aria-label="close"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

export { Alert };
