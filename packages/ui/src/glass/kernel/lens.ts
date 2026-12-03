/**
 * A small lens of clear glass for a control's lifted thumb: a capsule whose rim bends
 * what's under it, built from the same displacement maps and filter registry as surfaces.
 */
import { ensureFilter } from './filterRegistry';
import { glassImages } from './maps';
import {
  glassLevel,
  glassRefractionPreference,
  prefersReducedTransparency,
  supportsBackdropRefraction,
} from './support';

const NO_LIGHT = { lightAngle: 0, edgeShade: 0, hairline: 0 };

export interface LensOptions {
  /** Displacement scale, as a share of the lens's shorter side. */
  bend?: number;
  /** How far the rim splits colours, 0–1. */
  dispersion?: number;
  /** Width of the bending rim, as a share of the shorter side. The middle stays crisp. */
  bezel?: number;
}

/** Whether a lifted thumb may refract what's under it, by engine and the user's settings. */
export function lensAllowed(): boolean {
  return (
    supportsBackdropRefraction() &&
    !prefersReducedTransparency() &&
    glassLevel() !== 'solid' &&
    glassRefractionPreference() !== 'rest'
  );
}

/**
 * The `backdrop-filter` url for a capsule lens of this size, or null where it can't bend.
 * Cached by size, so a thumb lifting again pays nothing.
 */
export function lensFilter(
  width: number,
  height: number,
  { bend = 0.4, dispersion = 0.3, bezel = 0.3 }: LensOptions = {}
) {
  const w = Math.round(width);
  const h = Math.round(height);
  if (w < 4 || h < 4 || !lensAllowed()) return null;
  const radius = Math.min(w, h) / 2;
  const rim = Math.max(3, Math.min(w, h) * bezel);
  const images = glassImages(w, h, radius, rim, 'squircle', true, 'classic', NO_LIGHT, true);
  if (!images.map) return null;
  const { id } = ensureFilter({
    w,
    h,
    mapHref: images.map,
    refraction: Math.round(Math.min(w, h) * bend),
    dispersion,
  });
  return `url(#${id})`;
}
