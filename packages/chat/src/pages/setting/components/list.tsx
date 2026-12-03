import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

import { Card } from '@ddrl/ui';

/** iOS 设置风格的分组列表。设置页的列表、行和行内操作都从这里取，保证各页一致。 */
export function Group({
  label,
  action,
  note,
  children,
}: {
  label?: ReactNode;
  /** 分组标题右侧的操作，例如分类的更多菜单。 */
  action?: ReactNode;
  /** 分组下方的说明文字。 */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      {label || action ? (
        <div className="flex min-h-7 items-center gap-2 px-3 pb-1">
          <div className="min-w-0 flex-1 truncate text-xs font-semibold text-muted-foreground">
            {label}
          </div>
          {action}
        </div>
      ) : null}
      <Card className="overflow-hidden">{children}</Card>
      {note ? (
        <p className="px-3 pt-1.5 text-xs leading-relaxed text-muted-foreground">{note}</p>
      ) : null}
    </section>
  );
}

const rowLine = 'border-b border-line last:border-0';
const rowPress =
  'outline-none transition-colors duration-150 hover:bg-fill focus-visible:bg-fill active:bg-fill-hover';

export function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div
      className={`flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 ${rowLine}`}
    >
      <span className="text-body">{label}</span>
      {children}
    </div>
  );
}

export function NavRow({
  title,
  subtitle,
  onClick,
  current = false,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClick: () => void;
  current?: boolean;
}) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      className={`flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left ${rowLine} ${rowPress} ${
        current ? 'bg-fill-hover' : ''
      }`}
      onClick={onClick}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body">{title}</span>
        {subtitle ? (
          <span className="mt-0.5 block truncate text-label text-muted-foreground">{subtitle}</span>
        ) : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

export function ActionRow({
  icon,
  children,
  onClick,
  tone = 'accent',
  disabled,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick: () => void;
  tone?: 'accent' | 'destructive';
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={`flex min-h-12 w-full items-center gap-2.5 px-3 text-left text-body disabled:opacity-40 ${rowLine} ${rowPress} ${
        tone === 'destructive' ? 'text-danger' : 'text-brand'
      }`}
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}

/** 设置页顶部的一段说明。 */
export function PageIntro({ children }: { children: ReactNode }) {
  return <p className="px-1 text-label leading-relaxed text-muted-foreground">{children}</p>;
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <div className={`px-3 py-3 text-label text-muted-foreground ${rowLine}`}>{children}</div>;
}
