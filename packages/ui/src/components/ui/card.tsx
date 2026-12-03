import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../../lib/utils';

const cardVariants = cva('rounded-xl text-sm', {
  variants: {
    variant: {
      /** 内容流里的卡片：填充底、无边框。 */
      inset: 'bg-fill',
      /** 输入区上方的附件卡：带边框和浮起阴影，不能被填充底吞掉。 */
      raised: 'border border-line bg-background/90 shadow-card',
    },
  },
  defaultVariants: { variant: 'inset' },
});

function Card({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof cardVariants>) {
  return <div className={cn(cardVariants({ variant }), className)} {...props} />;
}

export { Card, cardVariants };
