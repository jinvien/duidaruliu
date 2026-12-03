import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../../lib/utils';

/** 圆角要裁住铺到边缘的悬停，否则悬停底的方角会盖出卡片圆角。 */
const cardVariants = cva('overflow-hidden rounded-card text-sm', {
  variants: {
    variant: {
      /** 内容流里的卡片：填充底、无边框。 */
      inset: 'bg-fill',
      /** 输入区上方的附件卡：带边框和浮起阴影，不能被填充底吞掉；圆角和输入区一致。 */
      raised: 'rounded-float border border-line bg-background/90 shadow-card',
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

export { Card };
