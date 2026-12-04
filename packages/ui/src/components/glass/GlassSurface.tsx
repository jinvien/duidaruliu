import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
} from 'react';

import {
  ensureFilter,
  prewarmImage,
  removeLiveFilter,
  syncLiveFilter,
} from '../../glass/kernel/filterRegistry';
import { glassImages, rimTile, rimTileKey } from '../../glass/kernel/maps';
import {
  glassLevel,
  glassMaterialPreference,
  glassRefractionPreference,
  prefersReducedTransparency,
  supportsBackdropRefraction,
} from '../../glass/kernel/support';
import { usePress } from '../../lib/press';
import { cn } from '../../lib/utils';

/** `thick` is for large panels holding lists of text, which Apple makes more opaque rather than clearer. */
export type GlassVariant = 'regular' | 'clear' | 'thick';
export type GlassRefraction = 'rest' | 'interactive' | 'always';

type Props = HTMLAttributes<HTMLDivElement> & {
  variant?: GlassVariant;
  radius: number;
  refraction?: GlassRefraction;
  /** Padding used to derive the concentric inner radius: outer − pad. */
  pad?: number;
  tint?: string;
  /**
   * Grows, stretches and springs back under a press. For a surface that is itself one control,
   * or a capsule of buttons that reads as one. Panels holding content must not squash.
   */
  pressable?: boolean;
};

/** iOS 26.1's rim: a key light from the top left and its reflection, over a faint edge line. */
const FINISH = 'ios' as const;
const LIGHTING = { lightAngle: -45, edgeShade: 0, hairline: 0.06 };
const REFRACT_FADE_MS = 220;
/** How long a surface keeps one size before it's taken to have stopped resizing. */
const STILL_MS = 120;

function subscribeAppearance(onChange: () => void) {
  const media = window.matchMedia('(prefers-reduced-transparency: reduce)');
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-glass', 'data-glass-material', 'data-glass-refraction', 'class'],
  });
  media.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener('change', onChange);
  };
}

function appearanceSnapshot() {
  const transparency = prefersReducedTransparency() ? 'reduce' : 'full';
  return `${glassLevel()}:${transparency}:${glassMaterialPreference()}:${glassRefractionPreference()}`;
}

export function GlassSurface({
  variant: ownVariant = 'regular',
  radius,
  refraction: ownRefraction = 'interactive',
  pad = 0,
  tint,
  pressable = false,
  className,
  style,
  children,
  ...rest
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const liveId = `lq-live-${useId().replace(/:/g, '')}`;
  const filterIdRef = useRef<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [hot, setHot] = useState(false);
  const [canRefract, setCanRefract] = useState(false);
  const appearance = useSyncExternalStore(
    subscribeAppearance,
    appearanceSnapshot,
    () => 'regular:full:regular:interactive'
  );
  usePress(ref, pressable);
  const [level, transparency, material, refractionPref] = appearance.split(':');
  const solid = transparency === 'reduce' || level === 'solid';
  // Lists on a thick panel stay legible under the clear material: it drops to regular, not to clear.
  const variant: GlassVariant =
    material === 'clear' ? (ownVariant === 'thick' ? 'regular' : 'clear') : ownVariant;
  const refraction: GlassRefraction =
    refractionPref === 'rest' || refractionPref === 'always' ? refractionPref : ownRefraction;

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
      const source = filterIdRef.current;
      if (source) syncLiveFilter(liveId, source, w, h);
      setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => {
      observer.disconnect();
      removeLiveFilter(liveId);
    };
  }, [liveId]);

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
  const frost =
    (variant === 'clear' ? 0.16 : variant === 'thick' ? 1 : 0.7) * (level === 'clear' ? 0.55 : 1);

  // The rim is one nine-slice tile per radius, so resizing never redraws it.
  const tileKey = size ? rimTileKey(size.w, size.h, drawnRadius) : '';
  const tile = useMemo(() => {
    if (!size || solid) return null;
    const next = rimTile(size.w, size.h, drawnRadius, FINISH, LIGHTING);
    prewarmImage(next.specular);
    prewarmImage(next.specularDark);
    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the tile changes only with its key
  }, [tileKey, solid]);

  // The refraction map is per size, so a box that animates is fitted again only once it has
  // held one size: fitted every frame, a panel sliding open would stall on canvas work.
  const [fitted, setFitted] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (!size) return;
    if (!fitted) {
      setFitted(size);
      return;
    }
    if (fitted.w === size.w && fitted.h === size.h) return;
    const timer = window.setTimeout(() => setFitted(size), STILL_MS);
    return () => window.clearTimeout(timer);
  }, [size, fitted]);

  // The map is baked whenever this surface may refract, so hovering only toggles the filter layer.
  const filterId = useMemo(() => {
    if (!mayRefract || !fitted) return null;
    const fittedRadius = Math.min(radius, fitted.w / 2, fitted.h / 2);
    const { map } = glassImages(
      fitted.w,
      fitted.h,
      fittedRadius,
      22,
      'squircle',
      true,
      FINISH,
      LIGHTING,
      true,
      false
    );
    if (!map) return null;
    return ensureFilter({
      w: fitted.w,
      h: fitted.h,
      mapHref: map,
      refraction: 84,
      dispersion: 0,
      toneLift: Math.round(160 * (1 - 0.4 * frost)) / 1000,
      toneRoll: Math.round(120 * (1 - 0.4 * frost)) / 1000,
    }).id;
  }, [mayRefract, fitted, radius, frost]);
  filterIdRef.current = filterId;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !filterId || el.offsetWidth <= 0 || el.offsetHeight <= 0) return;
    syncLiveFilter(liveId, filterId, el.offsetWidth, el.offsetHeight);
  }, [filterId, liveId]);
  const blur = solid
    ? undefined
    : variant === 'thick'
      ? 'blur(28px) saturate(1.8) brightness(1.04)'
      : `blur(${Math.round(6 + frost * 12)}px) saturate(1.45)`;
  // Keep the previous map while the box is still moving, stretched to the live
  // size. Dropping the layer, or leaving it at the old height, flashes white.
  const showRefract = Boolean(filterId) && (wantRefract || refractMounted);
  const rimStyle = (href: string) =>
    tile
      ? {
          borderImage: `url(${href}) ${tile.sliceY * tile.density} ${tile.sliceX * tile.density} / ${tile.sliceY}px ${tile.sliceX}px stretch`,
        }
      : undefined;

  return (
    <div
      {...rest}
      ref={ref}
      data-glass-surface=""
      className={cn(
        'glass-surface',
        variant === 'thick' && 'glass-thick',
        solid && 'glass-surface-solid',
        className
      )}
      style={{
        ...style,
        ['--r-outer' as string]: `${Math.round(drawnRadius)}px`,
        ['--pad' as string]: `${pad}px`,
        // 同心内圆角：内容区想贴着玻璃边缘再圆一次时用 rounded-(--inner-radius)。
        ['--inner-radius' as string]: `${Math.max(0, Math.round(drawnRadius - pad))}px`,
        ...(tint ? { ['--glass-tint' as string]: tint } : null),
      }}
      onPointerEnter={(event) => {
        if (refraction === 'interactive') setHot(true);
        rest.onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        if (refraction === 'interactive') setHot(false);
        rest.onPointerLeave?.(event);
      }}
      onFocus={(event) => {
        if (refraction === 'interactive') setHot(true);
        rest.onFocus?.(event);
      }}
      onBlur={(event) => {
        if (refraction === 'interactive' && !event.currentTarget.contains(event.relatedTarget))
          setHot(false);
        rest.onBlur?.(event);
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
            backdropFilter: `url(#${liveId})`,
            WebkitBackdropFilter: `url(#${liveId})`,
          }}
        />
      ) : null}
      <span
        className="glass-layer glass-tint"
        style={{ opacity: solid ? 1 : 0.28 + frost * 0.62 }}
      />
      {tile ? (
        <>
          <span
            className="glass-layer glass-specular glass-specular-light"
            style={rimStyle(tile.specular)}
          />
          <span
            className="glass-layer glass-specular glass-specular-dark"
            style={rimStyle(tile.specularDark)}
          />
        </>
      ) : null}
      {children}
    </div>
  );
}
