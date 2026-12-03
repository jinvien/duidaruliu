import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';

import { lensFilter } from '../../glass/kernel/lens';
import { createSpring, heldLongEnough } from '../../lib/spring';
import { cn } from '../../lib/utils';

/** Slide and lift at rest, and the stiffer pair while a drag carries the selection. From iOS 26.1. */
const REST = [1024, 58.9, 676, 47.8] as const;
const DRAG = [2500, 94, 576, 44.2] as const;
/** How far the lifted lens grows past the thumb, in px. Kept inside the track's own glass. */
const GROW_X = 14;
const GROW_Y = 10;
/** A press becomes a drag once it has moved this far. */
const SLOP = 6;

interface Slot {
  x: number;
  w: number;
}

/**
 * A segmented control whose selection springs between options, follows a drag, and while
 * held lifts off the track into a lens of clear glass that bends the labels under its rim.
 */
function Segmented<Value extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: Value;
  onChange: (value: Value) => void;
  options: { value: Value; label: React.ReactNode }[];
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const latest = useRef({ value, onChange, options });
  latest.current = { value, onChange, options };
  const api = useRef<{ settle(instant?: boolean): void } | null>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const thumb = thumbRef.current!;
    const lens = lensRef.current!;
    let slots: Slot[] = [];
    let shown = false;
    const state = { x: 0, w: 0, lift: 0 };
    let lensW = 0;
    let height = 0;

    const measure = () => {
      slots = [...root.querySelectorAll<HTMLElement>(':scope > button')].map((button) => ({
        x: button.offsetLeft,
        w: button.offsetWidth,
      }));
      height = thumb.offsetHeight;
    };

    const paint = () => {
      const { x, w, lift } = state;
      const amount = Math.min(1, Math.max(0, lift));
      thumb.style.width = `${w}px`;
      thumb.style.translate = `${x}px 0`;
      thumb.style.opacity = String(1 - amount);
      const width = lensW || w;
      const sx = 1 + (GROW_X / Math.max(width, 1)) * lift;
      const sy = 1 + (GROW_Y / Math.max(height, 1)) * lift;
      lens.style.width = `${width}px`;
      lens.style.translate = `${x + (w - width) / 2}px 0`;
      lens.style.scale = `${sx} ${sy}`;
      lens.style.opacity = String(amount);
      lens.style.visibility = amount > 0.01 ? 'visible' : 'hidden';
    };

    const slide = createSpring(0, REST[0], REST[1], (next) => {
      state.x = next;
      paint();
    });
    const size = createSpring(0, REST[0], REST[1], (next) => {
      state.w = next;
      paint();
    });
    const lift = createSpring(0, REST[2], REST[3], (next) => {
      state.lift = next;
      if (next < 0.01 && !gesture) {
        lens.style.removeProperty('backdrop-filter');
        lens.style.removeProperty('-webkit-backdrop-filter');
      }
      paint();
    });

    let gesture: {
      id: number;
      x: number;
      y: number;
      anchor: number;
      index: number;
      moved: boolean;
      at: number;
      box: DOMRect;
      scale: number;
    } | null = null;
    let suppressClick = false;

    const tune = (pair: readonly [number, number, number, number]) => {
      slide.tune(pair[0], pair[1]);
      size.tune(pair[0], pair[1]);
      lift.tune(pair[2], pair[3]);
    };

    const selectedIndex = () =>
      latest.current.options.findIndex((option) => option.value === latest.current.value);

    const settle = (instant = false) => {
      if (gesture) return;
      const slot = slots[selectedIndex()];
      if (!slot) {
        thumb.style.opacity = '0';
        return;
      }
      tune(REST);
      const now = instant || !shown;
      slide.set(slot.x, now);
      size.set(slot.w, now);
      lift.set(0, now);
      shown = true;
    };
    api.current = { settle };

    /** The slot whose middle the lens is nearest. */
    const nearest = (center: number) => {
      let best = 0;
      slots.forEach((slot, i) => {
        if (
          Math.abs(slot.x + slot.w / 2 - center) <
          Math.abs(slots[best]!.x + slots[best]!.w / 2 - center)
        )
          best = i;
      });
      return best;
    };

    const centerAt = (event: PointerEvent) => {
      const g = gesture!;
      const first = slots[0]!;
      const last = slots[slots.length - 1]!;
      const center = g.anchor + (event.clientX - g.x) / g.scale;
      return Math.min(last.x + last.w / 2, Math.max(first.x + first.w / 2, center));
    };

    const release = () => {
      const old = gesture;
      gesture = null;
      delete root.dataset.lifted;
      if (old && root.hasPointerCapture(old.id)) root.releasePointerCapture(old.id);
      return old;
    };

    const pick = (index: number) => {
      const option = latest.current.options[index];
      if (option && option.value !== latest.current.value) latest.current.onChange(option.value);
      // A controlled value that's declined, or committed after this frame, settles back to what it is.
      requestAnimationFrame(() => settle());
    };

    const down = (event: PointerEvent) => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button');
      if (!event.isPrimary || event.button !== 0 || gesture || !button || !root.contains(button))
        return;
      measure();
      const index = [...root.querySelectorAll(':scope > button')].indexOf(button);
      const slot = slots[index];
      if (!slot) return;
      const box = root.getBoundingClientRect();
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        anchor: slot.x + slot.w / 2,
        index,
        moved: false,
        at: performance.now(),
        box,
        scale: root.offsetWidth && box.width ? box.width / root.offsetWidth : 1,
      };
      suppressClick = false;
      root.dataset.lifted = '';
      lensW = slot.w;
      const filter = lensFilter(slot.w, height, { bend: 0.3, dispersion: 0.35, bezel: 0.28 });
      const frost = 'blur(0.5px) saturate(1.5) brightness(1.04)';
      lens.style.setProperty('backdrop-filter', filter ? `${filter} ${frost}` : frost);
      lens.style.setProperty('-webkit-backdrop-filter', frost);
      tune(REST);
      // The press lifts the lens over the pressed option; the thumb heads there under it.
      slide.set(slot.x);
      size.set(slot.w);
      lift.set(1);
    };

    const move = (event: PointerEvent) => {
      if (event.pointerId !== gesture?.id) return;
      const dx = event.clientX - gesture.x;
      const dy = Math.abs(event.clientY - gesture.y);
      // A quick vertical swipe is a scroll; once held, the control keeps it.
      if (!heldLongEnough(gesture.at, gesture.moved) && dy > 10 && dy > Math.abs(dx) + 4) {
        release();
        suppressClick = true;
        return settle();
      }
      if (!gesture.moved && Math.abs(dx) > SLOP) {
        gesture.moved = true;
        root.setPointerCapture(event.pointerId);
      }
      if (!gesture.moved) return;
      tune(DRAG);
      const center = centerAt(event);
      const under = slots[nearest(center)]!;
      slide.set(center - under.w / 2);
      size.set(under.w);
    };

    const end = (event: PointerEvent) => {
      if (event.pointerId !== gesture?.id) return;
      if (event.type === 'lostpointercapture' && event.target !== root) return;
      const index = gesture.moved ? nearest(centerAt(event)) : gesture.index;
      const { moved, box } = release()!;
      // A drag selects wherever it leaves the lens; a tap only counts if it ends on the control.
      const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
      if (event.type === 'pointerup' && (moved || near)) {
        suppressClick = true;
        pick(index);
      } else {
        suppressClick = moved;
        settle();
      }
    };

    const keep = (event: TouchEvent) => {
      if (gesture && event.cancelable && heldLongEnough(gesture.at, gesture.moved))
        event.preventDefault();
    };

    const click = (event: MouseEvent) => {
      // A pointer's tap was taken on release; keyboard activation (detail 0) still selects.
      if (suppressClick && event.detail !== 0) {
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const button = (event.target as Element).closest('button');
      if (!button) return;
      const index = [...root.querySelectorAll(':scope > button')].indexOf(button);
      if (index >= 0) pick(index);
    };

    const reset = () => {
      release();
      settle(true);
    };

    const observer = new ResizeObserver(() => {
      measure();
      settle(true);
    });

    measure();
    settle(true);
    root.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    root.addEventListener('lostpointercapture', end);
    root.addEventListener('touchmove', keep, { passive: false });
    root.addEventListener('click', click, true);
    window.addEventListener('blur', reset);
    observer.observe(root);
    for (const child of root.children) observer.observe(child);
    return () => {
      api.current = null;
      [slide, size, lift].forEach((spring) => spring.stop());
      observer.disconnect();
      root.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      root.removeEventListener('lostpointercapture', end);
      root.removeEventListener('touchmove', keep);
      root.removeEventListener('click', click, true);
      window.removeEventListener('blur', reset);
    };
  }, []);

  useLayoutEffect(() => {
    api.current?.settle();
  }, [value, options]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > button')];
    const current = options.findIndex((option) => option.value === value);
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? options.length - 1
          : (current + (event.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length;
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
    buttons[index]?.focus();
  };

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      onKeyDown={onKeyDown}
      className={cn(
        'segmented relative inline-flex h-8 shrink-0 touch-pan-y rounded-full bg-foreground/8 p-0.5 select-none',
        className
      )}
    >
      <span ref={thumbRef} aria-hidden className="segmented-thumb" />
      {options.map((option, index) => {
        const selected = option.value === value;
        const focusable =
          selected || (index === 0 && !options.some((item) => item.value === value));
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={focusable ? 0 : -1}
            data-selected={selected ? '' : undefined}
            className="relative z-[1] rounded-full px-3 text-[13px] whitespace-nowrap text-muted-foreground transition-colors duration-200 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40 data-[selected]:text-foreground"
          >
            {option.label}
          </button>
        );
      })}
      <span ref={lensRef} aria-hidden className="segmented-lens" />
    </div>
  );
}

export { Segmented };
