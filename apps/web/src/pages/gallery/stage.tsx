import type { ReactNode } from 'react';

import { cn } from '@ddrl/ui';

import { sectionOf, type SectionId } from './catalog';

export function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const item = sectionOf(id);
  return (
    <section id={id} className="scroll-mt-48 space-y-3">
      <div>
        <h2 className="text-title font-semibold">{item?.label}</h2>
        <p className="mt-1 text-label leading-relaxed text-muted-foreground">{item?.note}</p>
      </div>
      {children}
    </section>
  );
}

export function Specimen({
  label,
  plain = false,
  children,
}: {
  label?: string;
  /** 玻璃直接放在画布上，不再垫一层底板。 */
  plain?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        plain ? 'space-y-3' : 'space-y-3 rounded-card border border-line bg-background/70 p-4'
      }
    >
      {label ? <p className="text-xs text-muted-foreground">{label}</p> : null}
      {children}
    </div>
  );
}

export function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-label text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function NavButton({
  active,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'rounded-control px-2 py-1.5 text-left text-label transition-colors duration-150',
        active ? 'bg-fill-hover font-medium' : 'text-muted-foreground hover:bg-fill',
        className
      )}
      {...props}
    />
  );
}
