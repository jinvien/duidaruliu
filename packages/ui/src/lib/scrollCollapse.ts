import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const TOP_THRESHOLD = 16;
const HIDE_MIN_TOP = 24;
const HIDE_DELTA = 16;
const SHOW_DELTA = 12;

function readMetrics(element: HTMLElement): { top: number; span: number } {
  const span = Math.max(0, element.scrollHeight - element.clientHeight);
  return { top: Math.min(span, Math.max(0, element.scrollTop)), span };
}

/**
 * Collapses a floating bar's title and scroll-edge wash as content scrolls down past it,
 * and brings them back on an upward scroll or once the scroller returns to the top.
 * Clamping to `[0, maxScroll]` ignores rubber-band bounce at both ends.
 */
export function useScrollCollapse(
  scrollerRef: RefObject<HTMLElement | null>,
  resetKey?: unknown
): boolean {
  const [collapsed, setCollapsed] = useState(false);
  const stateRef = useRef({
    lastTop: 0,
    anchorTop: 0,
    lastSpan: 0,
    dir: 0 as -1 | 0 | 1,
    resetting: false,
  });

  useLayoutEffect(() => {
    const state = stateRef.current;
    state.resetting = true;
    state.dir = 0;
    setCollapsed(false);
    const syncAnchor = () => {
      const el = scrollerRef.current;
      const { top, span } = el ? readMetrics(el) : { top: 0, span: 0 };
      state.lastTop = top;
      state.anchorTop = top;
      state.lastSpan = span;
    };
    syncAnchor();
    let frame2 = 0;
    const frame1 = requestAnimationFrame(() => {
      syncAnchor();
      frame2 = requestAnimationFrame(() => {
        syncAnchor();
        state.resetting = false;
      });
    });
    return () => {
      cancelAnimationFrame(frame1);
      if (frame2) cancelAnimationFrame(frame2);
      state.resetting = false;
    };
  }, [scrollerRef, resetKey]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const state = stateRef.current;

    const update = () => {
      const { top, span } = readMetrics(el);
      if (span < state.lastSpan) {
        state.lastTop = Math.min(state.lastTop, span);
        state.anchorTop = Math.min(state.anchorTop, span);
      }
      state.lastSpan = span;
      if (state.resetting) {
        state.lastTop = top;
        state.anchorTop = top;
        return;
      }
      if (top <= TOP_THRESHOLD) {
        state.lastTop = top;
        state.anchorTop = top;
        state.dir = 0;
        setCollapsed(false);
        return;
      }
      const step = top - state.lastTop;
      state.lastTop = top;
      if (step > 0) {
        if (state.dir <= 0) {
          state.anchorTop = top - step;
          state.dir = 1;
        }
        if (top > HIDE_MIN_TOP && top - state.anchorTop >= HIDE_DELTA) {
          setCollapsed(true);
        }
      } else if (step < 0) {
        if (state.dir >= 0) {
          state.anchorTop = top - step;
          state.dir = -1;
        }
        if (state.anchorTop - top >= SHOW_DELTA) {
          setCollapsed(false);
        }
      }
    };

    const onResize = () => {
      const { top, span } = readMetrics(el);
      state.lastTop = top;
      state.anchorTop = top;
      state.lastSpan = span;
      if (top <= TOP_THRESHOLD) {
        state.dir = 0;
        setCollapsed(false);
      }
    };

    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(onResize);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [scrollerRef, resetKey]);

  return collapsed;
}
