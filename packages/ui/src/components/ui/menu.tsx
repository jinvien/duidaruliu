import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { Check } from 'lucide-react';

import { useDroplet } from '../../lib/droplet';
import { GLASS_RADIUS } from '../../lib/tokens';
import { cn } from '../../lib/utils';
import { GlassSurface } from '../glass/GlassSurface';

function Menu({
  trigger,
  children,
  side = 'bottom',
  align = 'start',
}: {
  trigger: React.ReactElement;
  children: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}) {
  const drop = useDroplet<HTMLDivElement>();
  return (
    <MenuPrimitive.Root>
      <MenuPrimitive.Trigger render={trigger} />
      <MenuPrimitive.Portal>
        <MenuPrimitive.Positioner
          side={side}
          align={align}
          sideOffset={8}
          className="z-50 outline-none"
        >
          <MenuPrimitive.Popup ref={drop} className="glass-drop outline-none">
            <GlassSurface
              radius={GLASS_RADIUS.popover}
              refraction="always"
              variant="regular"
              pad={8}
              className="min-w-48 p-2"
            >
              {children}
            </GlassSurface>
          </MenuPrimitive.Popup>
        </MenuPrimitive.Positioner>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  );
}

function MenuItem({
  className,
  checked,
  children,
  ...props
}: MenuPrimitive.Item.Props & { checked?: boolean }) {
  return (
    <MenuPrimitive.Item
      className={cn(
        'flex cursor-default items-center gap-2 rounded-control px-3 py-2 text-sm outline-none transition-colors duration-150 data-[disabled]:opacity-40 data-[highlighted]:bg-fill-hover',
        className
      )}
      {...props}
    >
      {children}
      {checked !== undefined ? (
        <Check className={cn('ml-auto size-4 shrink-0', checked ? 'opacity-100' : 'opacity-0')} />
      ) : null}
    </MenuPrimitive.Item>
  );
}

function MenuSeparator() {
  return <div className="mx-2 my-1 h-px bg-fill-hover" />;
}

function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-3 py-1 text-micro font-medium text-muted-foreground">{children}</div>;
}

export { Menu, MenuItem, MenuLabel, MenuSeparator };
