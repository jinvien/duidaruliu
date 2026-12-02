import { cn } from '../../lib/utils';

/** Soft blur where content scrolls under a floating control. Not a second glass layer. */
export function ScrollEdge({ edge, className }: { edge: 'top' | 'bottom'; className?: string }) {
  return <div aria-hidden className={cn('scroll-edge', edge === 'top' ? 'scroll-edge-top' : 'scroll-edge-bottom', className)} />;
}
