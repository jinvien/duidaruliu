import { useState } from 'react';
import { Collapsible as CollapsiblePrimitive } from '@base-ui/react/collapsible';
import { ChevronRight } from 'lucide-react';

import { cn } from '../../lib/utils';

function Collapsible({
  title,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  variant = 'plain',
  tone = 'default',
  triggerClassName,
  panelClassName,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** inset：放在 px-3 的卡片里，标题行铺满卡片宽度，hover 贴到卡片边缘。 */
  variant?: 'plain' | 'inset';
  /** warning：标题行用提醒色，表示里面有事情在等用户。 */
  tone?: 'default' | 'warning';
  /** 标题行的额外样式。 */
  triggerClassName?: string;
  /** 展开区默认缩进到标题文字处，自带层级线的内容可以改掉。 */
  panelClassName?: string;
}) {
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  return (
    <CollapsiblePrimitive.Root
      open={isOpen}
      onOpenChange={(next) => {
        setInner(next);
        onOpenChange?.(next);
      }}
    >
      <CollapsiblePrimitive.Trigger
        className={cn(
          'flex w-full items-center gap-2 py-2 text-left text-sm transition-colors duration-150 active:bg-fill-pressed',
          tone === 'warning'
            ? 'bg-warning-soft text-warning hover:bg-warning-soft'
            : 'bg-transparent hover:bg-fill-hover',
          // 卡片里的标题铺满宽度，方角由卡片自己裁成圆角。标题自己再圆一次，两端和下沿会空出一角。
          variant === 'inset' ? '-mx-3 w-[calc(100%+1.5rem)] rounded-none px-3' : 'rounded-control',
          isOpen && 'mb-1.5',
          triggerClassName
        )}
      >
        <ChevronRight
          className={`size-4 shrink-0 transition-transform duration-220 ease-out ${
            tone === 'warning' ? 'text-warning' : 'text-muted-foreground'
          } ${isOpen ? 'rotate-90' : ''}`}
        />
        <span className="min-w-0 flex-1">{title}</span>
      </CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Panel
        className={cn(
          'h-[var(--collapsible-panel-height)] overflow-hidden pl-6 transition-[height,opacity] duration-220 ease-out data-[ending-style]:h-0 data-[ending-style]:opacity-0 data-[starting-style]:h-0 data-[starting-style]:opacity-0 motion-reduce:transition-none',
          panelClassName
        )}
      >
        {children}
      </CollapsiblePrimitive.Panel>
    </CollapsiblePrimitive.Root>
  );
}

export { Collapsible };
