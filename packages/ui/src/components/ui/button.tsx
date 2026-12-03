import { useCallback, useRef, type Ref } from 'react';
import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { usePress } from '../../lib/press';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium outline-none select-none',
    'transition-[background-color,color,box-shadow,opacity,filter] duration-200 ease-out',
    'focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40',
    'disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs hover:opacity-90 active:opacity-80',
        prominent:
          'bg-[var(--accent-blue)] text-white shadow-sm hover:brightness-110 active:brightness-95',
        destructive: 'bg-destructive text-white hover:opacity-90 active:opacity-80',
        outline: 'border bg-background hover:bg-accent',
        secondary: 'bg-foreground/7 text-foreground hover:bg-foreground/11 active:bg-foreground/14',
        ghost: 'hover:bg-foreground/8 active:bg-foreground/12',
        glass:
          'bg-transparent hover:bg-foreground/8 active:bg-foreground/12 data-[popup-open]:bg-foreground/8',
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
  }
);

type Variant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;

/** Plain text buttons dim under a press; everything shaped like a capsule grows as iOS glass does. */
const GROWS: Record<Variant, boolean> = {
  default: true,
  prominent: true,
  destructive: true,
  outline: true,
  secondary: true,
  glass: true,
  ghost: false,
  link: false,
};

function Button({
  className,
  variant,
  size,
  ref: outerRef,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  const own = useRef<HTMLElement | null>(null);
  usePress(own, GROWS[variant ?? 'default']);
  const ref = useCallback(
    (node: HTMLButtonElement | null) => {
      own.current = node;
      const outer = outerRef as Ref<HTMLButtonElement> | undefined;
      if (typeof outer === 'function') outer(node);
      else if (outer) outer.current = node;
    },
    [outerRef]
  );
  return (
    <ButtonPrimitive
      ref={ref}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
