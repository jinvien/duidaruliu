import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
} from 'react';

import { ensureFilter, prewarmImage } from '../../glass/kernel/filterRegistry';
import { glassImages } from '../../glass/kernel/maps';
import {
  glassLevel,
  prefersReducedTransparency,
  supportsBackdropRefraction,
} from '../../glass/kernel/support';
import { cn } from '../../lib/utils';

export type GlassVariant = 'regular' | 'clear';
export type GlassRefraction = 'rest' | 'interactive' | 'always';

type Props = HTMLAttributes<HTMLDivElement> & {
  variant?: GlassVariant;
  radius?: number;
  refraction?: GlassRefraction;
  /** Padding used to derive the concentric inner radius: outer − pad. */
  pad?: number;
  tint?: string;
  /** Only for a surface that is itself one control. Panels holding controls must not squash. */
  pressable?: boolean;
};

/**
 * The classic finish draws a dark line along both flanks. In a narrow light
 * sidebar that reads as two black rules, so the flanks only get a faint shade
 * and the outline comes from the CSS ring in --glass-shadow.
 */
const LIGHTING = { lightAngle: 0, edgeShade: 0.16, hairline: 0 };
const REFRACT_FADE_MS = 220;

function subscribeAppearance(onChange: () => void) {
  const media = window.matchMedia('(prefers-reduced-transparency: reduce)');
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-glass', 'class'],
  });
  media.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener('change', onChange);
  };
}

function appearanceSnapshot() {
  const level = glassLevel();
  return `${level}:${prefersReducedTransparency() ? 'reduce' : 'full'}`;
}

export function GlassSurface({
  variant = 'regular',
  radius = 22,
  refraction = 'interactive',
  pad = 0,
  tint,
  pressable = false,
  className,
  style,
  children,
  ...rest
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [hot, setHot] = useState(false);
  const [canRefract, setCanRefract] = useState(false);
  const appearance = useSyncExternalStore(subscribeAppearance, appearanceSnapshot, () => 'regular:full');
  const solid = appearance.endsWith(':reduce') || appearance.startsWith('solid');
  const level = appearance.startsWith('clear') ? 'clear' : appearance.startsWith('solid') ? 'solid' : 'regular';

  useLayoutEffect(() => {
    setCanRefract(supportsBackdropRefraction());
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w <= 0 || h <= 0) return;
      setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const mayRefract = !solid && canRefract && refraction !== 'rest';
  const wantRefract = mayRefract && (refraction === 'always' || hot);
  const [refractMounted, setRefractMounted] = useState(wantRefract);
  useEffect(() => {
    if (wantRefract) {
      setRefractMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setRefractMounted(false), REFRACT_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [wantRefract]);

  // Circular corners so the baked rim lies exactly on the CSS border-radius clip.
  const drawnRadius = size ? Math.min(radius, size.w / 2, size.h / 2) : Math.min(radius, 999);
  const frost = (variant === 'clear' ? 0.16 : 0.7) * (level === 'clear' ? 0.55 : 1);

  // The map is baked whenever this surface may refract, so hovering only toggles the filter layer.
  const images = useMemo(() => {
    if (!size || solid) return null;
    const next = glassImages(size.w, size.h, drawnRadius, 22, 'squircle', true, 'classic', LIGHTING, mayRefract);
    if (next.specular) prewarmImage(next.specular);
    if (next.specularDark) prewarmImage(next.specularDark);
    return next;
  }, [size, solid, drawnRadius, mayRefract]);

  const filterId = useMemo(() => {
    if (!mayRefract || !images?.map || !size) return null;
    return ensureFilter({
      w: size.w,
      h: size.h,
      mapHref: images.map,
      refraction: 84,
      dispersion: 0,
      toneLift: Math.round(160 * (1 - 0.4 * frost)) / 1000,
      toneRoll: Math.round(120 * (1 - 0.4 * frost)) / 1000,
    }).id;
  }, [mayRefract, images, size, frost]);

  const blur = solid ? undefined : `blur(${Math.round(6 + frost * 12)}px) saturate(1.45)`;
  const showRefract = filterId && (wantRefract || refractMounted);

  return (
    <div
      {...rest}
      ref={ref}
      data-glass-surface=""
      data-pressable={pressable ? '' : undefined}
      className={cn('glass-surface', solid && 'glass-surface-solid', className)}
      style={{
        ...style,
        ['--r-outer' as string]: `${Math.round(drawnRadius)}px`,
        ['--pad' as string]: `${pad}px`,
        ...(tint ? { ['--glass-tint' as string]: tint } : null),
      }}
      onPointerEnter={(event) => {
        if (refraction === 'interactive') setHot(true);
        rest.onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        if (refraction === 'interactive') setHot(false);
        delete event.currentTarget.dataset.pressed;
        rest.onPointerLeave?.(event);
      }}
      onFocus={(event) => {
        if (refraction === 'interactive') setHot(true);
        rest.onFocus?.(event);
      }}
      onBlur={(event) => {
        if (refraction === 'interactive' && !event.currentTarget.contains(event.relatedTarget)) setHot(false);
        rest.onBlur?.(event);
      }}
      onPointerDown={(event) => {
        if (pressable) {
          const box = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty('--px', `${event.clientX - box.left}px`);
          event.currentTarget.style.setProperty('--py', `${event.clientY - box.top}px`);
          event.currentTarget.dataset.pressed = 'true';
        }
        rest.onPointerDown?.(event);
      }}
      onPointerUp={(event) => {
        delete event.currentTarget.dataset.pressed;
        rest.onPointerUp?.(event);
      }}
    >
      {blur ? (
        <span
          className="glass-layer glass-backdrop"
          style={{ backdropFilter: blur, WebkitBackdropFilter: blur }}
        />
      ) : null}
      {showRefract ? (
        <span
          className="glass-layer glass-refract"
          data-on={wantRefract ? '' : undefined}
          style={{
            backdropFilter: `url(#${filterId})`,
            WebkitBackdropFilter: `url(#${filterId})`,
          }}
        />
      ) : null}
      <span className="glass-layer glass-tint" style={{ opacity: solid ? 1 : 0.28 + frost * 0.62 }} />
      {images?.specular ? (
        <>
          <span
            className="glass-layer glass-specular glass-specular-light"
            style={{ backgroundImage: `url(${images.specular})` }}
          />
          <span
            className="glass-layer glass-specular glass-specular-dark"
            style={{ backgroundImage: `url(${images.specularDark})` }}
          />
        </>
      ) : null}
      {children}
    </div>
  );
}
