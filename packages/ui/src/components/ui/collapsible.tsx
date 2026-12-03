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
  triggerClassName,
  panelClassName,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 标题行的额外内边距。默认贴着容器左缘，卡片行自己补 12px。 */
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
          'flex w-full items-center gap-2 rounded-control py-2 text-left text-sm transition-colors hover:bg-fill',
          triggerClassName
        )}
      >
        <ChevronRight
          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-220 ease-out ${isOpen ? 'rotate-90' : ''}`}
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
