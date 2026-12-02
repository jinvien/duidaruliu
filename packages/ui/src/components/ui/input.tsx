import { ChevronsUpDown } from 'lucide-react';

import { cn } from '../../lib/utils';

const fieldClass =
  'w-full rounded-xl border bg-background px-3 text-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:border-[var(--accent-blue)]/50 focus-visible:ring-3 focus-visible:ring-[var(--accent-blue)]/15';

function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn('h-10', fieldClass, className)} {...props} />;
}

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn('min-h-24 resize-y py-2', fieldClass, className)} {...props} />;
}

/** Native select, so the OS list stays; drawn as a pill that sits beside a Segmented. */
function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <select
        className="h-8 w-full cursor-default appearance-none rounded-full bg-foreground/8 pr-8 pl-3 text-[13px] outline-none transition-colors duration-150 hover:bg-foreground/11 focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40"
        {...props}
      >
        {children}
      </select>
      <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}

export { Input, Select, Textarea };
