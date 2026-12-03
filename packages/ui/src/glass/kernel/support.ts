/**
 * Chromium is the only engine that applies an SVG filter inside backdrop-filter,
 * which is what bends the real content behind a surface.
 * `userAgentData.brands` is the check the plan calls for; the UA fallback covers
 * Chromium builds that do not expose client hints.
 */
export function supportsBackdropRefraction(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof CSS !== 'undefined' && !CSS.supports('backdrop-filter', 'blur(1px)')) return false;
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } })
    .userAgentData?.brands;
  if (brands?.some((item) => /chromium|google chrome|microsoft edge/i.test(item.brand))) {
    return true;
  }
  const ua = navigator.userAgent;
  if (/firefox/i.test(ua)) return false;
  if (/^((?!chrome|chromium|edg|android).)*safari/i.test(ua)) return false;
  return /chrome|chromium|edg/i.test(ua);
}

export function prefersReducedTransparency(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-transparency: reduce)').matches
  );
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** User's material choice on <html data-glass-material>. `clear` thins every regular surface. */
export function glassMaterialPreference(): 'regular' | 'clear' {
  if (typeof document === 'undefined') return 'regular';
  return document.documentElement.dataset.glassMaterial === 'clear' ? 'clear' : 'regular';
}

/**
 * User's refraction choice on <html data-glass-refraction>. `interactive` keeps each
 * surface's own default; `rest` and `always` override every surface.
 */
export function glassRefractionPreference(): 'rest' | 'interactive' | 'always' {
  if (typeof document === 'undefined') return 'interactive';
  const value = document.documentElement.dataset.glassRefraction;
  return value === 'rest' || value === 'always' ? value : 'interactive';
}

export function glassLevel(): 'clear' | 'regular' | 'solid' {
  if (typeof document === 'undefined') return 'regular';
  const value = document.documentElement.dataset.glass;
  if (value === 'clear' || value === 'solid') return value;
  return 'regular';
}
