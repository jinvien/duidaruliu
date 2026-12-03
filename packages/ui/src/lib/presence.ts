import { useEffect, useRef, useState } from 'react';

import { prefersReducedMotion } from '../glass/kernel/support';
import { MOTION_MS } from './tokens';

/**
 * Keeps an element mounted for its exit animation. `closing` is true while it plays,
 * which is what `data-closing` on a `.glass-pop-in` element keys off.
 */
export function usePresence(open: boolean, exitMs: number = MOTION_MS.fast) {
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

/** 同 usePresence，但内容会消失：退场期间继续给出最后一次的值。 */
export function usePresentValue<T>(value: T | null | undefined, exitMs?: number) {
  const last = useRef(value);
  if (value != null) last.current = value;
  const presence = usePresence(value != null, exitMs);
  return { ...presence, value: value ?? last.current };
}
