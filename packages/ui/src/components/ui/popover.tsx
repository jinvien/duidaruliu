import { Popover as PopoverPrimitive } from '@base-ui/react/popover';

import { useDroplet } from '../../lib/droplet';
import { GLASS_RADIUS } from '../../lib/tokens';
import { cn } from '../../lib/utils';
import { GlassSurface } from '../glass/GlassSurface';

function Popover({
  trigger,
  children,
  side = 'top',
  align = 'start',
  open,
  onOpenChange,
  className,
}: {
  trigger: React.ReactElement;
  children: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const drop = useDroplet<HTMLDivElement>();
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Trigger render={trigger} />
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          side={side}
          align={align}
          sideOffset={8}
          className="z-50 outline-none"
        >
          <PopoverPrimitive.Popup ref={drop} className="glass-drop outline-none">
            <GlassSurface
              radius={GLASS_RADIUS.popover}
              refraction="always"
              variant="regular"
              pad={4}
              className={cn('min-w-52 p-3 text-sm', className)}
            >
              {children}
            </GlassSurface>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { Popover };
