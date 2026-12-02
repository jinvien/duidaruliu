import { useEffect, useState } from 'react';

import { prefersReducedMotion } from '../glass/kernel/support';

/**
 * Keeps an element mounted for its exit animation. `closing` is true while it plays,
 * which is what `data-closing` on a `.glass-pop-in` element keys off.
 */
export function usePresence(open: boolean, exitMs = 180) {
  const [lingering, setLingering] = useState(open);

  useEffect(() => {
    if (open) {
      setLingering(true);
      return;
    }
    if (prefersReducedMotion()) {
      setLingering(false);
      return;
    }
    const timer = window.setTimeout(() => setLingering(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted: open || lingering, closing: !open && lingering };
}
