import type { HTMLAttributes } from 'react';

import { cn } from '../../lib/utils';
import { GlassSurface, type GlassRefraction, type GlassVariant } from './GlassSurface';

/** A shared glass capsule. Buttons inside stay flat so glass is not stacked on glass. */
export function GlassGroup({
  className,
  children,
  variant = 'regular',
  refraction = 'interactive',
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  variant?: GlassVariant;
  refraction?: GlassRefraction;
}) {
  return (
    <GlassSurface
      {...rest}
      variant={variant}
      refraction={refraction}
      radius={999}
      pad={2}
      className={cn('inline-flex items-center p-0.5', className)}
    >
      {children}
    </GlassSurface>
  );
}
