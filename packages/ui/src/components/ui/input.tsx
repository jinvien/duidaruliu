import { ChevronsUpDown } from 'lucide-react';

import { cn } from '../../lib/utils';

const fieldClass =
  'w-full rounded-control border bg-background px-3 text-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:border-brand/50 focus-visible:ring-3 focus-visible:ring-brand/15';

function Input({
  className,
  size = 'md',
  ...props
}: Omit<React.ComponentProps<'input'>, 'size'> & { size?: 'md' | 'sm' }) {
  return (
    <input
      className={cn(fieldClass, size === 'sm' ? 'h-8 px-2.5' : 'h-10', className)}
      {...props}
    />
  );
}

/** 外观和输入框一致的容器，里面放标签和一个裸 input，聚焦时整框亮起。 */
function InputBox({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        fieldClass,
        'py-2 focus-within:border-brand/50 focus-within:ring-3 focus-within:ring-brand/15',
        className
      )}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn('min-h-24 resize-y py-2', fieldClass, className)} {...props} />;
}

/** Native select, so the OS list stays; drawn as a pill that sits beside a Segmented. */
function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <select
        className="h-8 w-full cursor-default appearance-none rounded-full bg-fill pr-8 pl-3 text-label outline-none transition-colors duration-150 hover:bg-fill-hover focus-visible:ring-2 focus-visible:ring-brand/40"
        {...props}
      >
        {children}
      </select>
      <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}

export { Input, InputBox, Select, Textarea };
