import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../../lib/utils';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium outline-none select-none',
    'transition-[background-color,color,box-shadow,opacity,filter,scale] duration-200 ease-out',
    'motion-safe:active:scale-[0.94] motion-safe:active:duration-100',
    'focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40',
    'disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs hover:opacity-90',
        prominent: 'bg-[var(--accent-blue)] text-white shadow-sm hover:brightness-110',
        destructive: 'bg-destructive text-white hover:opacity-90',
        outline: 'border bg-background hover:bg-accent',
        secondary: 'bg-foreground/7 text-foreground hover:bg-foreground/11',
        ghost: 'hover:bg-foreground/8 active:bg-foreground/12',
        glass: 'bg-transparent hover:bg-foreground/8 active:bg-foreground/12 data-[popup-open]:bg-foreground/8',
        link: 'text-[var(--accent-blue)] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 rounded-full px-4',
        sm: 'h-8 rounded-full px-3 text-[13px]',
        lg: 'h-11 rounded-full px-5',
        icon: 'size-10 rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
