/**
 * The press of a piece of glass, as iOS 26 draws it: it grows under the press,
 * stretches along a drag and squashes across it while following the pointer a
 * little, and springs back past its resting size on release.
 *
 * Adapted from glisse (MIT License), src/internal/press.ts.
 * Copyright (c) Kelvin Zhang. See ../glass/LICENSE.
 */
import { useEffect, type RefObject } from 'react';

import { createSpring } from './spring';

interface Feel {
  /** How many px the longer side grows while pressed. */
  grow: number;
  press: readonly [stiffness: number, damping: number];
  release: readonly [stiffness: number, damping: number];
}

/** A mouse press stays subtle. */
const POINTER: Feel = { grow: 6, press: [417.6, 29.2], release: [230, 23.7] };
/** A finger gets the iOS 26 glass button: about 15pt bigger, bouncing back past rest. */
const TOUCH: Feel = { grow: 15, press: [515, 27.3], release: [250, 11.8] };

/** A key's press shows for at least this long: Enter has done its work before the key is up. */
const HELD_MS = 120;

/** Marks glass that owns its press; a pressable element nested in it leaves the press to it. */
export const PRESS_ATTR = 'data-glass-press';

/** `--glass-press-stretch: none` on the element or an ancestor keeps its shape: it only grows. */
const stretches = (el: Element) =>
  getComputedStyle(el).getPropertyValue('--glass-press-stretch').trim() !== 'none';

const disabled = (el: Element) => el.matches(":disabled, [aria-disabled='true'], [data-disabled]");

export function usePress(ref: RefObject<HTMLElement | null>, active = true): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    el.setAttribute(PRESS_ATTR, '');

    const value = [1, 1, 0, 0];
    const paint = () => {
      const [sx, sy, tx, ty] = value;
      const rest =
        Math.abs(sx - 1) < 1e-4 &&
        Math.abs(sy - 1) < 1e-4 &&
        Math.abs(tx) < 0.01 &&
        Math.abs(ty) < 0.01;
      el.style.scale = rest ? '' : `${sx} ${sy}`;
      el.style.translate = rest ? '' : `${tx}px ${ty}px`;
    };
    const springs = value.map((initial, i) =>
      createSpring(initial, ...POINTER.release, (next) => {
        value[i] = next;
        paint();
      })
    );
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const target = (next: number[], [stiffness, damping]: readonly [number, number]) => {
      if (calm.matches) next = [1, 1, 0, 0];
      springs.forEach((spring, i) => {
        spring.tune(stiffness, damping);
        spring.set(next[i] ?? 0);
      });
    };

    let pointer: {
      id: number;
      x: number;
      y: number;
      box: DOMRect;
      feel: Feel;
      stretches: boolean;
    } | null = null;

    const light = (x: number, y: number, box: DOMRect) => {
      el.style.setProperty('--press-x', `${((x - box.left) / box.width) * 100}%`);
      el.style.setProperty('--press-y', `${((y - box.top) / box.height) * 100}%`);
    };

    const track = (event: PointerEvent) => {
      if (!pointer) return;
      const { box, feel } = pointer;
      light(event.clientX, event.clientY, box);
      const { width, height } = box;
      const base = 1 + feel.grow / Math.max(width, height, 1);
      const aspect = width / height;
      const dx = (event.clientX - pointer.x) / aspect;
      const dy = event.clientY - pointer.y;
      const length = Math.hypot(dx, dy);
      if (!length || !pointer.stretches) return target([base, base, 0, 0], feel.press);

      const nx = dx / length;
      const ny = dy / length;
      const rubber = 1 - 1 / (1 + length / height / (5 * aspect));
      const stretch = 1 + (6 / height) * rubber * Math.abs(Math.abs(nx) - Math.abs(ny));
      const horizontal = Math.abs(nx) > Math.abs(ny);
      target(
        [
          base * (horizontal ? stretch : 1 / stretch),
          base * (horizontal ? 1 / stretch : stretch),
          nx * 8 * rubber,
          ny * 8 * rubber,
        ],
        feel.press
      );
    };

    const move = (event: PointerEvent) => {
      if (event.pointerId === pointer?.id) track(event);
    };

    const end = (event?: PointerEvent) => {
      if (event && event.pointerId !== pointer?.id) return;
      const feel = pointer?.feel ?? POINTER;
      pointer = null;
      delete el.dataset.glassPressed;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      target([1, 1, 0, 0], feel.release);
    };

    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || pointer || disabled(el)) return;
      // Glass inside glass that answers presses leaves the press to the outer one.
      if (el.parentElement?.closest(`[${PRESS_ATTR}]`)) return;
      const hit = (event.target as Element).closest(
        'button, a[href], [role="button"], [role="switch"]'
      );
      if (hit && disabled(hit)) return;
      lift();
      pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        box: el.getBoundingClientRect(),
        feel: event.pointerType === 'mouse' ? POINTER : TOUCH,
        stretches: stretches(el),
      };
      el.dataset.glassPressed = '';
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
      track(event);
    };

    // Enter and Space press it as a pointer does, from the middle of what has the focus.
    let key: { key: string; since: number; timer: number } | null = null;

    const lift = () => {
      if (!key) return;
      clearTimeout(key.timer);
      key = null;
      window.removeEventListener('keyup', keyUp);
      if (pointer) return;
      delete el.dataset.glassPressed;
      target([1, 1, 0, 0], POINTER.release);
    };

    const keyUp = (event?: KeyboardEvent) => {
      if (!key || (event && event.key !== key.key)) return;
      clearTimeout(key.timer);
      key.timer = window.setTimeout(lift, Math.max(0, HELD_MS - (performance.now() - key.since)));
    };

    const keyDown = (event: KeyboardEvent) => {
      if (event.repeat || key || pointer || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (el.parentElement?.closest(`[${PRESS_ATTR}]`)) return;
      const at = (event.target as Element).closest<HTMLElement>('button, a[href], [role="button"]');
      if (!at || !el.contains(at) || disabled(at) || (event.key === ' ' && at.tagName === 'A'))
        return;
      const box = el.getBoundingClientRect();
      const middle = at.getBoundingClientRect();
      light(middle.left + middle.width / 2, middle.top + middle.height / 2, box);
      el.dataset.glassPressed = '';
      const grown = 1 + POINTER.grow / Math.max(box.width, box.height, 1);
      target([grown, grown, 0, 0], POINTER.press);
      key = { key: event.key, since: performance.now(), timer: 0 };
      window.addEventListener('keyup', keyUp);
    };

    const reset = () => {
      end();
      lift();
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('keydown', keyDown);
    // Still pressed as the focus leaves, it's let go: the key comes up somewhere else.
    el.addEventListener('focusout', keyUp as () => void);
    window.addEventListener('blur', reset);
    return () => {
      reset();
      springs.forEach((spring) => spring.stop());
      el.removeAttribute(PRESS_ATTR);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('keydown', keyDown);
      el.removeEventListener('focusout', keyUp as () => void);
      window.removeEventListener('blur', reset);
      el.style.removeProperty('scale');
      el.style.removeProperty('translate');
      delete el.dataset.glassPressed;
    };
  }, [ref, active]);
}
