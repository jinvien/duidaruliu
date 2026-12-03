/**
 * A popup leaves its trigger as a drop of glass, as an iOS 26 menu does: the glass draws in,
 * falls away leaning back towards where it was, and fills out into the card, which squares up
 * last. Closing runs it back. The curves were read off an iOS menu opening frame by frame.
 *
 * Adapted from glisse (MIT License), src/menu.tsx. Copyright (c) Kelvin Zhang. See ../glass/LICENSE.
 *
 * Played with the Web Animations API on the popup itself, so Base UI waits for it before it
 * unmounts a closing popup, and only with transforms: an opacity on the popup would cut the glass
 * inside it off from the page it frosts.
 */
import { useCallback, useRef } from 'react';

import { MOTION_MS } from './tokens';

/** How far the glass's top has fallen below the trigger's, of the furthest it falls, per twentieth of the spring. */
const FALL = [
  0, 0.02, 0.07, 0.13, 0.21, 0.3, 0.38, 0.47, 0.56, 0.65, 0.73, 0.82, 0.89, 0.95, 0.99, 1, 0.98,
  0.92, 0.78, 0.5, 0,
];
/** Degrees it leans, likewise. */
const TILT = [
  0, 0.4, 0.8, 4.5, 9.5, 11.1, 10.1, 8.4, 6.8, 4.9, 2.9, 1.9, 1.1, 0.2, 0, 0, 0, 0, 0, 0, 0,
];
const STIFFNESS = 600;
const DAMPING = 46;
const FRAME = 1 / 60;
const EXIT_MS = MOTION_MS.fast;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const curve = (points: number[], at: number) => {
  const index = Math.min(points.length - 2, Math.floor(at * (points.length - 1)));
  return (
    points[index]! + (points[index + 1]! - points[index]!) * (at * (points.length - 1) - index)
  );
};

/** The spring's value at each frame from 0 until it settles at 1. */
function springFrames(): number[] {
  const values: number[] = [];
  let x = 0;
  let v = 0;
  const steps = 16;
  const dt = FRAME / steps;
  for (let frame = 0; frame < 120; frame++) {
    values.push(x);
    for (let i = 0; i < steps; i++) {
      v += (-STIFFNESS * (x - 1) - DAMPING * v) * dt;
      x += v * dt;
    }
    if (Math.abs(x - 1) < 0.002 && Math.abs(v) < 0.02) break;
  }
  values.push(1);
  return values;
}

const FRAMES = springFrames();

interface Geometry {
  from: { width: number; height: number };
  to: { width: number; height: number };
  /** +1 when the card opens below its trigger, −1 above, 0 beside it. */
  fall: number;
  /** The way it leans: towards the edge it's held by. */
  lean: number;
}

/** The transform at spring value `t`, as the glass's size and pose relative to the settled card. */
function pose({ from, to, fall, lean }: Geometry, t: number): string {
  const at = clamp(t);
  // Drawn in before it grows.
  const dip = at < 0.4 ? Math.sin((Math.PI * at) / 0.4) ** 2 : 0;
  const grown = clamp((at - 0.27) / 0.73) ** 1.45;
  const width = from.width * (1 - 0.32 * dip) + (to.width - from.width) * grown;
  const drop = Math.min(1.85 * from.height, 0.3 * Math.max(0, to.height - from.height));
  const fallen = drop * curve(FALL, at);
  const grownHeight = from.height * (1 - 0.2 * dip) + (to.height - from.height) * grown;
  const stretch = clamp(at / 0.18) * clamp((0.9 - at) / 0.4);
  // Taller than it's wide while it falls, as far as the card's foot allows.
  // A square trigger is already as tall as it is wide, so this is just `width`.
  // A wide capsule is shorter than that: basing it on the full width opens a square
  // the size of the capsule, instead of a drop leaving the control.
  const basis = Math.min(width, Math.max(from.height, grownHeight));
  const tall = Math.min(basis * (1 + 0.45 * stretch), to.height - fallen);
  const height = Math.max(grownHeight, tall);
  // Past the end of the spring, an overshoot swells the card a touch, as the system's does.
  const swell = t > 1 ? 1 + (t - 1) * 0.35 : 1;
  const sx = (width / to.width) * swell;
  const sy = (height / to.height) * swell;
  return `translateY(${fall * fallen * 0.35}px) rotate(${lean * curve(TILT, at)}deg) scale(${sx}, ${sy})`;
}

function geometry(popup: HTMLElement): Geometry | null {
  const positioner = popup.parentElement;
  if (!positioner) return null;
  const style = getComputedStyle(positioner);
  const anchorWidth = parseFloat(style.getPropertyValue('--anchor-width'));
  const anchorHeight = parseFloat(style.getPropertyValue('--anchor-height'));
  const to = { width: popup.offsetWidth, height: popup.offsetHeight };
  if (!(anchorWidth > 0 && anchorHeight > 0 && to.width > 0 && to.height > 0)) return null;
  const side = popup.getAttribute('data-side');
  const align = popup.getAttribute('data-align');
  const vertical = side === 'bottom' || side === 'top';
  const fall = side === 'bottom' ? 1 : side === 'top' ? -1 : 0;
  const held = align === 'end' ? 1 : align === 'start' ? -1 : 0;
  return {
    from: { width: Math.min(anchorWidth, to.width), height: Math.min(anchorHeight, to.height) },
    to,
    fall,
    lean: vertical ? held * fall : 0,
  };
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A ref for a Base UI popup that should open as a drop. Its positioner must carry Base UI's
 * --anchor-width and --anchor-height, and the popup its --transform-origin.
 */
export function useDroplet<T extends HTMLElement>() {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((popup: T | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!popup) return;

    let shape: Geometry | null = null;
    let opening: Animation | null = null;
    const play = () => {
      if (reducedMotion()) return;
      shape = geometry(popup);
      if (!shape) return;
      const frames = FRAMES.map((t) => ({ transform: pose(shape!, t) }));
      opening = popup.animate(frames, { duration: FRAMES.length * FRAME * 1000, easing: 'linear' });
    };
    const leave = () => {
      if (reducedMotion() || !shape) return;
      const current = opening?.playState === 'running' ? getComputedStyle(popup).transform : 'none';
      opening?.cancel();
      popup.animate(
        [{ transform: current === 'none' ? 'none' : current }, { transform: pose(shape, 0.12) }],
        {
          duration: EXIT_MS,
          easing: 'cubic-bezier(0.4, 0, 1, 1)',
          fill: 'forwards',
        }
      );
    };

    // Played at once when Base UI has already measured the anchor, else once it has laid it out.
    play();
    const frame = opening ? 0 : requestAnimationFrame(play);
    const observer = new MutationObserver(() => {
      if (popup.hasAttribute('data-ending-style')) leave();
    });
    observer.observe(popup, { attributes: true, attributeFilter: ['data-ending-style'] });
    cleanup.current = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
}
