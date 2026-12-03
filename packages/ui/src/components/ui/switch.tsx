import { useEffect, useRef, useState, type ButtonHTMLAttributes } from 'react';

import { lensFilter } from '../../glass/kernel/lens';
import { createSpring, heldLongEnough, type Spring } from '../../lib/spring';
import { cn } from '../../lib/utils';

/** The thumb travels this far across the track; drawn at its lifted box (see .switch-thumb). */
const GEOMETRY = {
  /** 62x26 的默认档。 */
  md: { travel: 22, thumbW: 57, thumbH: 36 },
  /** 46x20 的紧凑档，放进模型选择这类窄浮层。 */
  sm: { travel: 16, thumbW: 42, thumbH: 28 },
} as const;
const THUMB = { rest: 0.65, lifted: 0.9 };
const unit = (value: number) => Math.min(1, Math.max(0, value));

type Props = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'value' | 'defaultValue' | 'defaultChecked' | 'onChange'
> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** md 是设置页的默认尺寸；sm 放进窄浮层。 */
  size?: 'md' | 'sm';
};

/**
 * An iOS 26 switch: tap or drag it. While held its thumb stretches and lifts into clear
 * glass that bends the track under its rim, and it lands with a spring.
 */
function Switch({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  size = 'md',
  className,
  ...props
}: Props) {
  const [inner, setInner] = useState(defaultChecked);
  const checked = checkedProp ?? inner;
  const ref = useRef<HTMLButtonElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const faceRef = useRef<HTMLSpanElement>(null);
  const springs = useRef<{ position: Spring; color: Spring } | null>(null);
  const latest = useRef({ checked, set: (_next: boolean) => {} });
  latest.current = {
    checked,
    set: (next: boolean) => {
      if (checkedProp === undefined) setInner(next);
      onCheckedChange?.(next);
    },
  };

  useEffect(() => {
    springs.current?.position.set(checked ? 1 : 0);
    springs.current?.color.set(checked ? 1 : 0);
  }, [checked]);

  useEffect(() => {
    const el = ref.current!;
    const fill = fillRef.current!;
    const thumb = thumbRef.current!;
    const face = faceRef.current!;
    const { travel, thumbW, thumbH } = GEOMETRY[size];
    let x = latest.current.checked ? travel : 0;
    let scale = THUMB.rest;
    const paint = () => {
      thumb.style.transform = `translate(${x}px, -50%) scale(${scale})`;
    };

    const initial = latest.current.checked ? 1 : 0;
    const position = createSpring(initial, 1000, 80, (value) => {
      x = value * travel;
      paint();
    });
    const color = createSpring(initial, 1000, 80, (value) => {
      fill.style.opacity = String(unit(value));
    });
    const lift = createSpring(0, 2000, 80, (value) => {
      const amount = unit(value);
      scale = THUMB.rest + (THUMB.lifted - THUMB.rest) * value;
      face.style.opacity = String(1 - 0.85 * amount);
      thumb.style.setProperty('--lift', String(amount));
      if (amount < 0.01) thumb.style.removeProperty('--lens');
      paint();
    });
    springs.current = { position, color };
    position.paint();
    color.paint();
    lift.paint();

    let gesture: {
      id: number;
      x: number;
      y: number;
      from: number;
      moved: boolean;
      at: number;
      box: DOMRect;
      scale: number;
    } | null = null;
    let ignoreClick = false;

    const sync = () => {
      position.set(latest.current.checked ? 1 : 0);
      color.set(latest.current.checked ? 1 : 0);
    };

    const settle = (next?: boolean) => {
      const old = gesture;
      gesture = null;
      lift.set(0);
      if (old && el.hasPointerCapture(old.id)) el.releasePointerCapture(old.id);
      if (next === undefined || next === latest.current.checked) return sync();
      latest.current.set(next);
      requestAnimationFrame(sync);
    };

    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || el.disabled) return;
      event.preventDefault();
      ignoreClick = false;
      const box = el.getBoundingClientRect();
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from: latest.current.checked ? 1 : 0,
        moved: false,
        at: performance.now(),
        box,
        // The pointer moves in screen px and the thumb in the switch's own: a scaled switch differs.
        scale: el.offsetWidth && box.width ? box.width / el.offsetWidth : 1,
      };
      el.setPointerCapture(event.pointerId);
      const filter = lensFilter(thumbW, thumbH, { bend: 0.4, dispersion: 0.5, bezel: 0.32 });
      if (filter) thumb.style.setProperty('--lens', `${filter} blur(0.5px) saturate(1.5)`);
      lift.set(1);
    };

    const move = (event: PointerEvent) => {
      if (event.pointerId !== gesture?.id) return;
      const dx = (event.clientX - gesture.x) / gesture.scale;
      const dy = Math.abs(event.clientY - gesture.y);
      // A quick vertical swipe is a scroll; once held, the switch keeps it.
      if (!heldLongEnough(gesture.at, gesture.moved) && dy > 10 && dy > Math.abs(dx) + 4) {
        ignoreClick = true;
        return settle();
      }
      if (!gesture.moved && Math.abs(dx) < 4) return;
      gesture.moved = true;
      const value = gesture.from + dx / travel;
      const overshoot = value < 0 ? value : value > 1 ? value - 1 : 0;
      position.set(unit(value) + overshoot / travel);
      color.set(value > 0.5 ? 1 : 0);
    };

    const up = (event: PointerEvent) => {
      if (event.pointerId !== gesture?.id) return;
      ignoreClick = true;
      const { from, x: startX, moved, box, scale: by } = gesture;
      const value = from + (event.clientX - startX) / by / travel;
      // A drag lands where it's let go; a tap only counts on the switch.
      const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
      settle(moved ? value > 0.5 : near ? !latest.current.checked : undefined);
    };

    const keep = (event: TouchEvent) => {
      if (gesture && event.cancelable && heldLongEnough(gesture.at, gesture.moved))
        event.preventDefault();
    };

    const cancel = () => {
      if (!gesture) return;
      ignoreClick = true;
      settle();
    };

    const click = () => {
      if (ignoreClick) ignoreClick = false;
      else if (!el.disabled) latest.current.set(!latest.current.checked);
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('lostpointercapture', cancel);
    el.addEventListener('touchmove', keep, { passive: false });
    el.addEventListener('click', click);
    return () => {
      springs.current = null;
      [position, color, lift].forEach((spring) => spring.stop());
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('lostpointercapture', cancel);
      el.removeEventListener('touchmove', keep);
      el.removeEventListener('click', click);
    };
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      data-checked={checked ? '' : undefined}
      className={cn('switch', size === 'sm' && 'switch-sm', className)}
      {...props}
    >
      <span className="switch-track" aria-hidden>
        <span ref={fillRef} className="switch-fill" />
      </span>
      <span ref={thumbRef} className="switch-thumb" aria-hidden>
        <span ref={faceRef} className="switch-face" />
      </span>
    </button>
  );
}

export { Switch };
