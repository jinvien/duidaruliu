import { cn } from '../../lib/utils';

/**
 * Where content scrolls under a floating control, it softens progressively towards the
 * edge, as iOS and macOS draw it: four blurs stacked from least to most, each ending
 * sooner than the one before, so the blur lessens down to none with no line where it stops.
 * Not a second glass layer.
 */
export function ScrollEdge({ edge, className }: { edge: 'top' | 'bottom'; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'scroll-edge',
        edge === 'top' ? 'scroll-edge-top' : 'scroll-edge-bottom',
        className
      )}
    >
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
