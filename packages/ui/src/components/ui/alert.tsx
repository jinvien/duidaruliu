import { cn } from '../../lib/utils';

function Alert({
  tone = 'info',
  children,
  action,
}: {
  tone?: 'info' | 'warning' | 'danger';
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const toneClass =
    tone === 'danger'
      ? 'bg-danger-soft text-danger'
      : tone === 'warning'
        ? 'bg-warning-soft'
        : 'bg-fill';
  return (
    <div
      className={cn('flex items-start gap-2 rounded-bubble px-3 py-2 text-sm', toneClass)}
      role="status"
    >
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

export { Alert };
