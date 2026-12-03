/**
 * Displacement maps and specular rims for liquid glass.
 *
 * Vendored from liqui-design (MIT License), packages/glass/src/LiquiGlass.tsx.
 * Copyright (c) liqui-design contributors. See ../LICENSE.
 * The Safari/Firefox backdrop-copy path (LiquiBackdrop) is not included:
 * this app refracts the live backdrop in Chromium and frosts elsewhere.
 */

export type GlassMaterial = 'auto' | 'frost' | 'clear';
export type GlassProfile = 'squircle' | 'convex' | 'rim';
/**
 * How the surface is lit and toned — orthogonal to the optics dials.
 *
 * - 'classic' — light from above and below: the top and bottom arcs catch a
 *   highlight, the flanks fall into a thin shade, and a frosted tint carries
 *   legibility.
 * - 'prism' — the look of glass type: one key light (from above by default,
 *   see `lightAngle`), so the edges facing it catch a crisp highlight and
 *   the edges facing away a dark rim; a hairline around the whole outline;
 *   a brightened, lightly tinted interior. Reads as a cut slab rather than a
 *   frosted pane, and wants a narrow bezel, a soft bend and a colour fringe
 *   at the edge (see `prismGlassTheme`).
 */
export type GlassFinish = 'classic' | 'prism' | 'ios';

/**
 * The lighting dials. Not prism-specific: every finish has a value for each,
 * and a finish is just a light *model* (`classic` = a dual light along one
 * axis, `prism` = a single key light) plus these defaults (`FINISH_LIGHTING`).
 * Any of them can be set on the theme or on a surface; unset ones fall back to
 * the finish's own.
 */
export interface GlassLighting {
  /**
   * Direction the light comes from, in degrees clockwise from straight up:
   * 0 = above, −45 = top left, 45 = top right. Classic lights both ends of
   * this axis; prism only the end it names.
   */
  lightAngle: number;
  /** Strength of the shade on the edges facing away from the light, 0–1. */
  edgeShade: number;
  /**
   * Opacity of a ~0.6px line around the whole outline, 0–1. Dark in the light
   * appearance and light in the dark one, so the outline never sinks into a
   * backdrop of its own tone.
   */
  hairline: number;
  /** Brightness pushed through the glass; 1 leaves the backdrop as it is. */
  brightness: number;
  /** Tint opacity left at frost 0, 0–1 — how far from truly clear the glass gets. */
  tintFloor: number;
}

export const FINISH_LIGHTING: Record<GlassFinish, GlassLighting> = {
  // Edge shade is the opacity of a one-device-pixel line, before `specular`:
  // classic's 0.8 at the default specular 0.85 darkens the flank by about
  // two thirds, a little past the system's ~55% — both finishes were settled
  // by eye on the home stage, this one at that specular.
  classic: { lightAngle: 0, edgeShade: 0.8, hairline: 0, brightness: 1, tintFloor: 0.25 },
  prism: { lightAngle: 1, edgeShade: 0.48, hairline: 0.35, brightness: 1.14, tintFloor: 0.08 },
  ios: { lightAngle: -45, edgeShade: 0, hairline: 0.06, brightness: 1, tintFloor: 0.25 },
};

/**
 * The 'ios' finish: the rim of `.glassEffect()` as iOS 26.1 draws it, measured at 3x over
 * flat grey (after glisse's rimMap, MIT, Kelvin Zhang). A key light and its reflection
 * light every straight side: a line brightest at the very edge and gone ~1.2px in, slightly
 * bowed, fading out over the two corners across the light and a little wider on the two it
 * faces. Under it a 0.5px edge line keeps the outline over a backdrop of its own tone.
 */
const IOS_RIM_WIDTH = 1.22;
const IOS_EDGE_WIDTH = 0.5;
/** White rim strength: iOS's own white, without the backdrop colour it lets through at the edge. */
const IOS_SHINE_LIGHT = 0.55;
const IOS_SHINE_DARK = 0.26;

/** Shade is stronger in the dark appearance, where a dim rim reads weaker. */
const DARK_SHADE = 1.25;

/**
 * Refraction magnitude along the bezel, indexed by normalized depth from the
 * outer edge (0 = edge, 1 = inner end of the bezel). The physical profiles
 * model a glass slab whose top surface follows a height function h(t): the
 * surface slope gives the incident angle, Snell's law (n = 1.5) the bend, and
 * the remaining glass depth the lateral shift — giving the sharp peak at the
 * rim and smooth falloff of real thick glass. 'rim' is the cheap stylized
 * falloff kept for comparison.
 */
const LUT_SIZE = 128;
interface SurfaceLUTs {
  /** Refraction displacement magnitude, normalized to [0, 1]. */
  mag: Float32Array;
  /** Surface slope dh/dd × thickness — drives the 3D normal for lighting. */
  slope: Float32Array;
}
const lutCache = new Map<GlassProfile, SurfaceLUTs>();

function surfaceLUTs(profile: GlassProfile): SurfaceLUTs {
  const cached = lutCache.get(profile);
  if (cached) return cached;

  const mag = new Float32Array(LUT_SIZE);
  const slope = new Float32Array(LUT_SIZE);
  const n = 1.5; // refractive index of glass
  const T = 0.6; // slab thickness relative to bezel width
  const h =
    profile === 'squircle'
      ? (t: number) => Math.pow(1 - Math.pow(1 - t, 4), 0.25)
      : profile === 'convex'
        ? (t: number) => Math.sqrt(1 - (1 - t) * (1 - t))
        : (t: number) => 1 - (1 - t) * (1 - t); // 'rim' pseudo-height
  const eps = 1 / 1024;
  let max = 0;
  for (let i = 0; i < LUT_SIZE; i++) {
    const t = Math.max(i / (LUT_SIZE - 1), eps);
    const hi = Math.min(t + eps, 1);
    const lo = Math.max(t - eps, 0);
    slope[i] = ((h(hi) - h(lo)) / (hi - lo)) * T;
    if (profile === 'rim') {
      mag[i] = (1 - t) * (1 - t);
    } else {
      const thetaI = Math.atan(Math.abs(slope[i]));
      const delta = thetaI - Math.asin(Math.sin(thetaI) / n);
      mag[i] = h(t) * T * Math.tan(delta);
      max = Math.max(max, mag[i]);
    }
  }
  if (max > 0) for (let i = 0; i < LUT_SIZE; i++) mag[i] /= max;
  const luts = { mag, slope };
  lutCache.set(profile, luts);
  return luts;
}

/**
 * Rim lighting is derived from the surface normal: a directional light from
 * above and its counterpart from below catch the top and bottom arcs — a
 * straight edge lights evenly along its whole run — while the left/right
 * flanks keep a crisp dark line. What keeps this from reading as a bevelled
 * button is the shaping: the highlight lives in a ~1pt line hugging the
 * boundary plus a few px of glow, and the shade in a single device pixel,
 * not wide bands across the bezel.
 * (The earlier positional-azimuth model lit straight edges unevenly, which is
 * the single most visible tell against real glass.)
 */
const LIGHT_SPREAD = 1.08; // radians off vertical the top/bottom highlight reaches
const DIFFUSE_SPREAD = LIGHT_SPREAD * 0.65;
/** CSS px: depth of the solid highlight line — the system's is about 1pt. */
const HIGHLIGHT_DEPTH = 1;
/** CSS px: how far the glow under the highlight reaches, at most. */
const GLOW_REACH = 4;
/** Glow opacity just under the highlight line, classic — measured ~0.6. */
const CLASSIC_GLOW = 0.6;
/**
 * Prism's highlight gain, from the glass-type study it is drawn from
 * (titles.html 09): the lit edge runs past full strength and clips, so it
 * reads as a cut edge catching the light rather than a gradient.
 */
const PRISM_HIGHLIGHT = 1.2;

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

interface SurfaceField {
  /** Signed distance to the outline, negative inside. */
  sd: number;
  nx: number;
  ny: number;
}

/**
 * Signed distance and outward normal for the surface outline: straight edges
 * joined by superellipse corners, |x|⁴ + |y|⁴ = r⁴ — the curve CSS
 * `corner-shape: squircle` draws, so the refraction map, the baked lighting
 * and the CSS clip agree on one geometry. The corner distance is a
 * first-order estimate (field / |gradient|): exact at the curve, drifting
 * only well inside, where nothing reads absolute distance anymore.
 *
 * `round` swaps in circular corners, for capsules, discs and `corner: 'round'` — see
 * `isCapsule`. Exact distance there, since a circle has one.
 */
function surfaceField(
  px: number,
  py: number,
  bx: number,
  by: number,
  r: number,
  round: boolean,
  out: SurfaceField
) {
  const qx = Math.abs(px) - bx;
  const qy = Math.abs(py) - by;
  if (round && qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy) || 1;
    out.sd = len - r;
    out.nx = (Math.sign(px) * qx) / len;
    out.ny = (Math.sign(py) * qy) / len;
  } else if (qx > 0 && qy > 0) {
    const x3 = qx * qx * qx;
    const y3 = qy * qy * qy;
    const q = Math.pow(qx * x3 + qy * y3, 0.25);
    const len = Math.hypot(x3, y3) || 1;
    out.sd = ((q - r) * q * q * q) / len;
    out.nx = (Math.sign(px) * x3) / len;
    out.ny = (Math.sign(py) * y3) / len;
  } else {
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    out.sd = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
    if (qx > qy) {
      out.nx = Math.sign(px);
      out.ny = 0;
    } else {
      out.nx = 0;
      out.ny = Math.sign(py);
    }
  }
}

/**
 * Displacement map for the lens effect, generated per-pixel on a canvas.
 * R encodes horizontal displacement, B vertical; 128 is neutral. A
 * rounded-rect signed distance field gives depth + outward normal per pixel;
 * the LUT above gives the magnitude. Pixels sample toward the center
 * (convex-lens edge magnification) — sampling outward would hit Chromium's
 * backdrop edge-clamp and smear instead of refract.
 *
 * (Canvas instead of an SVG data-URI: feImage rasterizes SVG images with CSS
 * features like mix-blend-mode disabled, which silently corrupts
 * gradient-composited maps.)
 */
/**
 * Maps are cached module-wide: popups remount at identical sizes on every
 * open, so a reopen costs a Map lookup instead of a canvas render. Large
 * displacement maps render at half resolution — displacement vectors are a
 * smooth field, so feImage stretching is invisible, and generation + PNG
 * decode get ~4× cheaper (less pop-in latency). The specular always renders
 * at full resolution: its rim is a ~1px stroke, which is exactly the feature
 * stretching would soften.
 *
 * Bounded LRU: a surface that animates its box (an accordion panel expanding)
 * walks through a distinct size every frame, so an unbounded cache would grow
 * a PNG set per intermediate height and never release them.
 */
const IMAGE_CACHE_MAX = 48;
const imageCache = new Map<string, { map: string; specular: string; specularDark: string }>();

function cacheGet(key: string) {
  const hit = imageCache.get(key);
  if (!hit) return undefined;
  // Re-insert to mark most-recently-used (Map preserves insertion order).
  imageCache.delete(key);
  imageCache.set(key, hit);
  return hit;
}

function cacheSet(key: string, value: { map: string; specular: string; specularDark: string }) {
  imageCache.set(key, value);
  if (imageCache.size > IMAGE_CACHE_MAX) {
    imageCache.delete(imageCache.keys().next().value!);
  }
}

/** px a rim tile runs past each corner's arc, and of straight side between the corners. */
const TILE_PAST = 3;
const TILE_BETWEEN = 2;

/**
 * The rim as a nine-slice tile: the corners of a small surface with a sliver of straight side
 * between them, stretched to any size by CSS border-image. Only for a finish lit evenly along
 * its straight sides ('ios'), so the stretch is exact. One tile serves every size of a radius,
 * so a surface that animates its box (a panel expanding) never redraws its rim.
 */
export function rimTile(
  w: number,
  h: number,
  radius: number,
  finish: GlassFinish,
  lighting: Pick<GlassLighting, 'lightAngle' | 'edgeShade' | 'hairline'>
) {
  const r = Math.min(radius, w / 2, h / 2);
  const most = Math.ceil(2 * (r + TILE_PAST) + TILE_BETWEEN);
  const tw = w > most ? most : w;
  const th = h > most ? most : h;
  const { specular, specularDark } = glassImages(
    tw,
    th,
    r,
    22,
    'squircle',
    true,
    finish,
    lighting,
    false
  );
  return {
    specular,
    specularDark,
    /** CSS px of each border-image edge; the PNG is baked at `density` pixels to the px. */
    sliceX: w > most ? r + TILE_PAST : tw / 2,
    sliceY: h > most ? r + TILE_PAST : th / 2,
    density: Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))),
  };
}

/** The key a surface's tile changes with: sizes past the tile collapse to one. */
export function rimTileKey(w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const most = Math.ceil(2 * (r + TILE_PAST) + TILE_BETWEEN);
  return `${r}|${w > most ? '*' : w}|${h > most ? '*' : h}`;
}

export function glassImages(
  fullW: number,
  fullH: number,
  fullRadius: number,
  fullBezel: number,
  profile: GlassProfile,
  round: boolean,
  finish: GlassFinish,
  lighting: Pick<GlassLighting, 'lightAngle' | 'edgeShade' | 'hairline'>,
  /** False on a tier with no filter to feed — the frost tier wants the rim alone. */
  needMap: boolean,
  /** False where the rim is drawn from a sliced tile instead (see rimTile). */
  needSpecular = true
) {
  const { lightAngle, edgeShade, hairline: hairlineOpacity } = lighting;
  const key =
    `${fullW}x${fullH}r${fullRadius}b${fullBezel}${profile}${round ? 'o' : 's'}` +
    `${finish}a${lightAngle}e${edgeShade}h${hairlineOpacity}` +
    `@${Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)))}${needMap ? '' : 'n'}${needSpecular ? '' : 'm'}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  const scale = fullW * fullH > 32000 ? 0.5 : 1;
  const w = Math.ceil(fullW * scale);
  const h = Math.ceil(fullH * scale);
  const radius = fullRadius * scale;
  const bezel = fullBezel * scale;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  const data = image.data;

  const { mag: lut } = surfaceLUTs(profile);
  const field: SurfaceField = { sd: 0, nx: 0, ny: 0 };

  const r = Math.min(radius, w / 2, h / 2);
  const bx = w / 2 - r;
  const by = h / 2 - r;

  for (let y = 0; y < (needMap ? h : 0); y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      surfaceField(px, py, bx, by, r, round, field);
      const depth = -field.sd; // distance from the edge, measured inward

      const d = depth / bezel;
      const inRim = d < 1 && d >= 0;
      const idx = inRim ? Math.min(Math.round(d * (LUT_SIZE - 1)), LUT_SIZE - 1) : 0;
      const mag = inRim ? lut[idx] : 0;

      const i = (y * w + x) * 4;
      data[i] = Math.round(128 - field.nx * mag * 127); // R → x displacement
      data[i + 1] = 128;
      data[i + 2] = Math.round(128 - field.ny * mag * 127); // B → y displacement
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  if (!needSpecular) {
    const mapOnly = { map: needMap ? canvas.toDataURL() : '', specular: '', specularDark: '' };
    cacheSet(key, mapOnly);
    return mapOnly;
  }

  /**
   * Specular overlay, one image per appearance, drawn from the outline's
   * normal and signed distance. Measured off the system's own control center
   * (macOS 26, 2× captures, light and dark):
   *
   * - highlight — a solid white line about 1pt deep on the edges that face
   *   the light, and inside it a glow fading out over about 4pt;
   * - edge line — a crisp dark line one *device* pixel wide, right at the
   *   boundary, wherever the highlight is not: the flanks in classic, the far
   *   edges in prism. Light appearance darkens by about half there, dark
   *   almost to black. Not a soft band: a wide grey falloff is what made the
   *   edge read as a bevel rather than the cut edge of a sheet.
   * - hairline — the same one-device-pixel line all the way round, at its own
   *   opacity; dark on the light appearance, a faint light line on the dark,
   *   where a dark one vanishes into the backdrop.
   *
   * The image is baked at the device pixel ratio (up to 2×) for that reason:
   * at CSS-pixel resolution the narrowest line it can hold is a CSS pixel,
   * which the screen then draws two device pixels wide and soft.
   *
   * Dark appearance dims the highlight and deepens the shade; the two PNGs
   * are swapped by CSS (see glass.css) so the appearance change needs no JS.
   */
  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  const specW = fullW * dpr;
  const specH = fullH * dpr;
  const specR = Math.min(fullRadius, fullW / 2, fullH / 2);
  const specBx = fullW / 2 - specR;
  const specBy = fullH / 2 - specR;

  const makeSpecCanvas = () => {
    const c = document.createElement('canvas');
    c.width = specW;
    c.height = specH;
    return c;
  };
  const lightCanvas = makeSpecCanvas();
  const darkCanvas = makeSpecCanvas();
  const lightCtx = lightCanvas.getContext('2d')!;
  const darkCtx = darkCanvas.getContext('2d')!;
  const lightImage = lightCtx.createImageData(specW, specH);
  const darkImage = darkCtx.createImageData(specW, specH);

  const cosLight = Math.cos(LIGHT_SPREAD);
  const cosDiffuse = Math.cos(DIFFUSE_SPREAD);
  // The glow under the highlight: about 4pt on a module the size of the
  // system's, less on a small control so it doesn't fill a button.
  const reach = Math.min(GLOW_REACH, Math.max(1.5, Math.min(fullW, fullH) * 0.035));
  // Half a device pixel, in CSS pixels: each sample covers ±px of distance.
  const half = 0.5 / dpr;
  const device = 1 / dpr;
  /** How much of this sample's pixel lies in the band `[-depth, 0]` of distance. */
  const band = (sd: number, depth: number) =>
    Math.max(0, Math.min(sd + half, 0) - Math.max(sd - half, -depth)) / device;

  // The light axis (toward the light) and its perpendicular, from the angle.
  const rad = (lightAngle * Math.PI) / 180;
  const lx = Math.sin(rad);
  const ly = -Math.cos(rad);

  const compose = (
    out: Uint8ClampedArray,
    i: number,
    specAmount: number,
    diffuse: number,
    shadeBase: number,
    specScale: number,
    diffuseScale: number,
    shadeStrength: number,
    glint = 0
  ) => {
    const highlight = sat(specAmount * specScale + diffuse * diffuseScale + glint);
    const shade = sat(shadeBase * shadeStrength);
    const alpha = highlight + shade * (1 - highlight);
    if (alpha <= 0) return;
    // Light over a dark rim, unpremultiplied for the PNG encoder. The scale
    // greys the light as well as thinning it, for the dark appearance.
    const value = Math.min((specScale * highlight) / alpha, 1);
    const v = Math.round(value * 255);
    out[i] = v;
    out[i + 1] = v;
    out[i + 2] = v;
    out[i + 3] = Math.round(Math.min(alpha, 1) * 255);
  };

  for (let y = 0; y < specH; y++) {
    for (let x = 0; x < specW; x++) {
      const px = (x + 0.5) / dpr - fullW / 2;
      const py = (y + 0.5) / dpr - fullH / 2;
      surfaceField(px, py, specBx, specBy, specR, round, field);
      const sd = field.sd;
      // Everything lives within a hair of the boundary; skip the bulk early.
      if (sd > half || sd < -(reach + HIGHLIGHT_DEPTH + 1)) continue;

      const i = (y * specW + x) * 4;
      const highlightBand = band(sd, HIGHLIGHT_DEPTH);
      const line = band(sd, device);
      // Under the highlight line, fading to nothing over `reach`.
      const inner = -sd - HIGHLIGHT_DEPTH;
      const glow = inner <= 0 ? 0 : Math.pow(sat(1 - inner / reach), 1.4);
      const hairline = line * hairlineOpacity;
      const darkShade = Math.min(1, edgeShade * DARK_SHADE);

      if (finish === 'ios') {
        const depth = -sd;
        if (depth > 2 * IOS_RIM_WIDTH) continue;
        // 1 along every straight side, √2 on the corners facing the light, 0 across it.
        const facing = Math.SQRT2 * Math.abs(field.nx * lx + field.ny * ly);
        const along = Math.max(0, depth) / (IOS_RIM_WIDTH * Math.sqrt(Math.max(1, facing)));
        const cover = sat((depth + half) * dpr);
        const lined = sat(
          (Math.min(IOS_EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * dpr
        );
        const shape =
          along < 1 ? Math.pow(Math.min(1, facing), 1.5) * (1 - Math.pow(along, 1.5)) * cover : 0;
        // Light appearance: white light over a dark edge line. Dark: both light, the line fainter.
        const write = (
          out: Uint8ClampedArray,
          shine: number,
          edgeValue: number,
          edgeAlpha: number
        ) => {
          const light = shine * shape;
          const edge = edgeAlpha * lined * (1 - light);
          const alpha = light + edge;
          if (alpha <= 0) return;
          const v = Math.round((255 * light + edgeValue * edge) / alpha);
          out[i] = v;
          out[i + 1] = v;
          out[i + 2] = v;
          out[i + 3] = Math.round(Math.min(alpha, 1) * 255);
        };
        write(lightImage.data, IOS_SHINE_LIGHT, 0, hairlineOpacity);
        write(darkImage.data, IOS_SHINE_DARK, 255, hairlineOpacity * 1.3);
        continue;
      }

      if (finish === 'prism') {
        // One key light. The highlight follows how squarely the outward normal
        // faces it; the far edges get the line.
        const lit = field.nx * lx + field.ny * ly;
        const facing = sat(lit);
        const away = sat(-lit);
        const specAmount = sat(Math.pow(facing, 1.1) * PRISM_HIGHLIGHT) * highlightBand;
        const diffuse = Math.pow(facing, 2) * 0.12 * glow;
        const rim = Math.pow(away, 1.2) * line;
        // Light appearance: the hairline is dark, merged with the rim.
        // Dark: a dark line on dark glass over a dark backdrop vanishes —
        // the down-right edge and with it the outline disappeared — so there
        // it turns into a faint light line instead.
        compose(
          lightImage.data,
          i,
          specAmount,
          diffuse,
          Math.max(rim * edgeShade, hairline),
          1,
          1,
          1
        );
        compose(
          darkImage.data,
          i,
          specAmount,
          diffuse,
          rim * darkShade,
          0.9,
          0.6,
          1,
          hairline * 0.75
        );
        continue;
      }

      const vertical = Math.abs(field.nx * lx + field.ny * ly);
      const directional = Math.pow(sat((vertical - cosLight) / (1 - cosLight)), 1.25);
      const diffuseDir = Math.pow(sat((vertical - cosDiffuse) / (1 - cosDiffuse)), 1.25);
      const specAmount = directional * highlightBand;
      const diffuse = diffuseDir * CLASSIC_GLOW * glow;

      // The edge line runs all the way round; the highlight is composited
      // over it, so it shows where the highlight does not — the flanks, and
      // fading in round the corners as the highlight fades out.
      compose(
        lightImage.data,
        i,
        specAmount,
        diffuse,
        Math.max(line * edgeShade, hairline),
        1,
        1,
        1
      );
      compose(
        darkImage.data,
        i,
        specAmount,
        diffuse,
        line * darkShade,
        0.82,
        0.55,
        1,
        hairline * 0.75
      );
    }
  }
  lightCtx.putImageData(lightImage, 0, 0);
  darkCtx.putImageData(darkImage, 0, 0);

  const result = {
    map: needMap ? canvas.toDataURL() : '',
    specular: lightCanvas.toDataURL(),
    specularDark: darkCanvas.toDataURL(),
  };
  cacheSet(key, result);
  return result;
}
