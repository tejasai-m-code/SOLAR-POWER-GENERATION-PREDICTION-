# Pixelated Fan Gallery Component — Integration Guide & Source Bundle

## Overview
A spring-physics **Fan Gallery** component tailored to a clean, daylight pixel-art SaaS aesthetic (`#F9F9F7` warm off-white surface, `#FFFFFF` cards, `#D8D8D2` stepped pixel borders, `#1F1F1D` typography, and crisp `image-rendering: pixelated` artwork).

### Key Features
- **Subtle Stepped Pixel Card Silhouette:** Uses a 2-step `clip-path` polygon (`--px: 3px`) with a nested border shell and stepped `drop-shadow`—keeping a clean rectangular card silhouette with crisp pixel-notched corners (no heavy octagonal cuts).
- **Stats & Feature Card Layout:** Supports `title`, `stat`, `badge`, `artBg`, and either raster `src` images or inline pixel-art `art` React nodes.
- **Physics & Interaction Engine:** 6 spring-physics entrance modes (`stack`, `deal`, `rise`, `flip`, `circular`, `deck`), critically damped pointer hover parting, keyboard arrow navigation, and `prefers-reduced-motion` support.

---

## Directory Structure
Create the following files in your `components/` folder (or adjust `@components/*` aliases to match your project):

```text
components/
├── fan-gallery.tsx
├── fan-gallery.css
├── fan-layout.ts
├── fan-motion.ts
├── fan-playback.ts
└── viewport-playback.ts
```

---

## 1. `components/fan-gallery.tsx`

```tsx
'use client';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { fanDefaults, type FanEntrance, type FanOptions } from './fan-layout';
import { createFanPlayback, type FanPlayback, type FanAction } from './fan-playback';
import type { FanLayoutInfo } from './fan-motion';
import './fan-gallery.css';

export interface FanGalleryItem {
  /** Optional image source if rendering a raster/SVG asset. */
  src?: string;
  alt: string;
  href?: string;
  /** Optional custom pixel-art node or SVG illustration. */
  art?: ReactNode;
  /** Background tint for the artwork frame (e.g. '#DCE8E6'). */
  artBg?: string;
  /** Card heading (e.g. '1. Infrastructure'). */
  title?: string;
  /** Metric or subtitle text (e.g. '99.99% Uptime'). */
  stat?: string;
  /** Optional pill badge instead of plain stat text (e.g. '12 active projects'). */
  badge?: string;
}

export interface FanGalleryProps extends Partial<FanOptions> {
  items: FanGalleryItem[];
  /**
   * How cards arrive: a closed stack opening like a swatch book (stack),
   * thrown from a deck (deal), rising from below (rise), flipped in place
   * (flip), swept one by one along an arc (circular) or carried as a closed
   * deck that unfolds on arrival (deck).
   */
  entrance?: FanEntrance;
  /** Pixel step size for the subtle notched pixel corners (in px). */
  pixelStep?: number;
  /** Seconds for one card to settle into the fan. */
  speed?: number;
  /** Seconds between successive cards. */
  stagger?: number;
  /** Entrance overshoot from 0 (soft) to 1 (springy). */
  bounce?: number;
  /** Seconds for the focus to glide to the pointed card. */
  hoverSpeed?: number;
  trigger?: 'auto' | 'scroll' | 'manual' | 'hover';
  /** Entry line from either viewport edge: 75 means 75% downward / 25% upward. */
  viewportStart?: number;
  /** Upward entry line measured from the top; omitted means 100 - viewportStart. */
  viewportStartUp?: number;
  once?: boolean;
  title?: string;
  subtitle?: string;
  showTitle?: boolean;
  /** Accessible name of the gallery region. */
  ariaLabel?: string;
  /** Reports the spacing and card scale actually used to fit the container. */
  onLayout?: (info: FanLayoutInfo) => void;
  className?: string;
  style?: CSSProperties;
}

export interface FanGalleryHandle {
  play: () => void;
  reset: () => void;
  finish: () => void;
  replay: () => void;
}

export const fanMotionDefaults = {
  entrance: 'stack' as FanEntrance,
  pixelStep: 3,
  speed: 0.7,
  stagger: 0.09,
  bounce: 0.35,
  hoverSpeed: 0.28,
};

export const FanGallery = forwardRef<FanGalleryHandle, FanGalleryProps>(function FanGallery(
  {
    items,
    entrance = fanMotionDefaults.entrance,
    cardWidth = fanDefaults.cardWidth,
    aspectRatio = fanDefaults.aspectRatio,
    spacing = fanDefaults.spacing,
    curve = fanDefaults.curve,
    tilt = fanDefaults.tilt,
    lift = fanDefaults.lift,
    spread = fanDefaults.spread,
    stackFrom = fanDefaults.stackFrom,
    pixelStep = fanMotionDefaults.pixelStep,
    speed = fanMotionDefaults.speed,
    stagger = fanMotionDefaults.stagger,
    bounce = fanMotionDefaults.bounce,
    hoverSpeed = fanMotionDefaults.hoverSpeed,
    title = '',
    subtitle = '',
    showTitle = false,
    trigger = 'scroll',
    viewportStart = 75,
    viewportStartUp,
    once = true,
    ariaLabel = 'Fan gallery',
    onLayout,
    className = '',
    style,
  },
  ref,
) {
  const root = useRef<HTMLElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | HTMLAnchorElement | null)[]>([]);
  const playback = useRef<FanPlayback | null>(null);
  const pending = useRef<FanAction | null>(null);

  useImperativeHandle(ref, () => {
    const dispatch = (action: FanAction) => {
      pending.current = action;
      playback.current?.dispatch(action);
    };
    return {
      play: () => dispatch('play'),
      reset: () => dispatch('reset'),
      finish: () => dispatch('finish'),
      replay: () => dispatch('play'),
    };
  }, []);

  const motionOptions = {
    entrance,
    cardWidth,
    aspectRatio,
    spacing,
    curve,
    tilt,
    lift,
    spread,
    stackFrom,
    pixelStep,
    speed,
    stagger,
    bounce,
    hoverSpeed,
    trigger,
    viewportStart,
    viewportStartUp,
    once,
  };

  const latest = useRef(motionOptions);
  latest.current = motionOptions;
  const layoutCallback = useRef(onLayout);
  layoutCallback.current = onLayout;

  const cardKinds = items.map((item) => (item.href ? 'a' : 'b')).join('');

  useEffect(() => {
    const element = root.current,
      field = stage.current;
    if (!element || !field || !items.length) return;
    const nodes = cards.current
      .slice(0, items.length)
      .filter((node): node is HTMLButtonElement | HTMLAnchorElement => !!node);
    const controller = createFanPlayback(element, field, nodes, latest.current, pending, (info) =>
      layoutCallback.current?.(info),
    );
    playback.current = controller;
    return () => {
      controller.destroy();
      playback.current = null;
    };
  }, [cardKinds, showTitle, title, subtitle, trigger, viewportStart, viewportStartUp, once]);

  const optionsKey = JSON.stringify(motionOptions);
  const appliedKey = useRef(optionsKey);
  useEffect(() => {
    if (appliedKey.current === optionsKey) return;
    appliedKey.current = optionsKey;
    playback.current?.update(latest.current);
  }, [optionsKey]);

  const galleryStyle = {
    '--px': `${Math.max(2, pixelStep)}px`,
    ...style,
  } as CSSProperties;

  return (
    <section
      ref={root}
      className={`fan-gallery ${className}`}
      style={galleryStyle}
      aria-label={ariaLabel}
    >
      {showTitle && (title || subtitle) && (
        <header className="fan-gallery-heading">
          {title && <h2>{title}</h2>}
          {subtitle && <p>{subtitle}</p>}
        </header>
      )}
      <div
        ref={stage}
        className="fan-gallery-stage"
        onPointerMove={(event) => {
          if (event.pointerType === 'touch') return;
          playback.current?.point(event.clientX, event.clientY);
        }}
        onPointerLeave={() => {
          const focused = cards.current.findIndex((node) => node === document.activeElement);
          playback.current?.activate(focused);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            playback.current?.activate(-1);
        }}
      >
        {items.map((item, i) => {
          const props = {
            className: 'fan-gallery-card',
            ref: (node: HTMLButtonElement | HTMLAnchorElement | null) => {
              cards.current[i] = node;
            },
            'aria-label': item.alt || item.title || `Card ${i + 1}`,
            onFocus: () => playback.current?.activate(i),
            onKeyDown: (event: React.KeyboardEvent) => {
              const next =
                event.key === 'ArrowRight'
                  ? (i + 1) % items.length
                  : event.key === 'ArrowLeft'
                    ? (i - 1 + items.length) % items.length
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? items.length - 1
                        : -1;
              if (next >= 0) {
                event.preventDefault();
                cards.current[next]?.focus({ preventScroll: true });
              }
              if (event.key === 'Escape') {
                playback.current?.activate(-1);
                event.currentTarget instanceof HTMLElement && event.currentTarget.blur();
              }
            },
          };

          const hasMeta = Boolean(item.title || item.stat || item.badge);

          const cardInner = (
            <div className="fan-card-shell">
              <div className="fan-card-surface">
                <div
                  className={`fan-card-media ${hasMeta ? 'has-meta' : 'is-full'}`}
                  style={item.artBg ? { backgroundColor: item.artBg } : undefined}
                >
                  {item.art ? (
                    item.art
                  ) : item.src ? (
                    <img
                      src={item.src}
                      alt={item.alt}
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : null}
                </div>

                {hasMeta && (
                  <div className="fan-card-meta">
                    {item.title && <h3 className="fan-card-title">{item.title}</h3>}
                    {item.badge ? (
                      <span className="fan-card-badge">{item.badge}</span>
                    ) : item.stat ? (
                      <p className="fan-card-stat">{item.stat}</p>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          );

          return item.href ? (
            <a key={i} {...props} href={item.href}>
              {cardInner}
            </a>
          ) : (
            <button key={i} {...props} type="button" onClick={() => playback.current?.activate(i)}>
              {cardInner}
            </button>
          );
        })}
      </div>
    </section>
  );
});
```

---

## 2. `components/fan-gallery.css`

```css
.fan-gallery {
  --px: 3px;
  --card-bg: #ffffff;
  --card-border: #d8d8d2;
  --card-border-active: #b8b8b0;
  --card-shadow: rgba(24, 24, 22, 0.14);
  --card-shadow-active: rgba(24, 24, 22, 0.22);

  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  overflow: clip;
  padding: 32px 0 24px;
  color: inherit;
}

.fan-gallery .fan-gallery-heading {
  margin: 0 0 28px;
  padding: 0 16px;
  font-family: inherit;
  text-align: center;
}

.fan-gallery-heading h2 {
  margin: 0;
  font: inherit;
  font-size: clamp(1.75rem, 4cqw, 2.75rem);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -0.03em;
  color: #1f1f1d;
}

.fan-gallery-heading p {
  margin: 12px 0 0;
  font: inherit;
  font-size: 1rem;
  line-height: 1.5;
  color: #63635e;
}

.fan-gallery-stage {
  position: relative;
  width: 100%;
  min-height: 140px;
  height: 340px;
  isolation: isolate;
  touch-action: pan-y;
  user-select: none;
  caret-color: transparent;
}

/* Outer button/anchor wrapper carries transform + stepped pixel drop shadow */
.fan-gallery-card {
  appearance: none;
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  width: 196px;
  aspect-ratio: 0.78;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  backface-visibility: hidden;
  transform-origin: 50% 50%;
  filter: drop-shadow(var(--px) var(--px) 0px var(--card-shadow));
  transition: filter 0.2s ease;
}

.fan-gallery-card[aria-current='true'],
.fan-gallery-card:hover {
  filter: drop-shadow(calc(var(--px) * 1.5) calc(var(--px) * 1.5) 0px var(--card-shadow-active));
}

/* Outer stepped pixel border frame (2-step subtle pixel corners, not octagonal) */
.fan-card-shell {
  width: 100%;
  height: 100%;
  padding: var(--px);
  box-sizing: border-box;
  background: var(--card-border);
  transition: background-color 0.2s ease;
  clip-path: polygon(
    calc(var(--px) * 2) 0%,
    calc(100% - var(--px) * 2) 0%,
    calc(100% - var(--px) * 2) var(--px),
    calc(100% - var(--px)) var(--px),
    calc(100% - var(--px)) calc(var(--px) * 2),
    100% calc(var(--px) * 2),
    100% calc(100% - var(--px) * 2),
    calc(100% - var(--px)) calc(100% - var(--px) * 2),
    calc(100% - var(--px)) calc(100% - var(--px)),
    calc(100% - var(--px) * 2) calc(100% - var(--px)),
    calc(100% - var(--px) * 2) 100%,
    calc(var(--px) * 2) 100%,
    calc(var(--px) * 2) calc(100% - var(--px)),
    var(--px) calc(100% - var(--px)),
    var(--px) calc(100% - var(--px) * 2),
    0% calc(100% - var(--px) * 2),
    0% calc(var(--px) * 2),
    var(--px) calc(var(--px) * 2),
    var(--px) var(--px),
    calc(var(--px) * 2) var(--px)
  );
}

.fan-gallery-card[aria-current='true'] .fan-card-shell,
.fan-gallery-card:hover .fan-card-shell {
  background: var(--card-border-active);
}

/* Inner card surface matching the stepped pixel contour */
.fan-card-surface {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background: var(--card-bg);
  display: flex;
  flex-direction: column;
  padding: 10px;
  gap: 10px;
  clip-path: polygon(
    var(--px) 0%,
    calc(100% - var(--px)) 0%,
    calc(100% - var(--px)) var(--px),
    100% var(--px),
    100% calc(100% - var(--px)),
    calc(100% - var(--px)) calc(100% - var(--px)),
    calc(100% - var(--px)) 100%,
    var(--px) 100%,
    var(--px) calc(100% - var(--px)),
    0% calc(100% - var(--px)),
    0% var(--px),
    var(--px) var(--px)
  );
}

/* Artwork viewport inside the card */
.fan-card-media {
  position: relative;
  width: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #edf2f4;
  image-rendering: pixelated;
  clip-path: polygon(
    var(--px) 0%,
    calc(100% - var(--px)) 0%,
    calc(100% - var(--px)) var(--px),
    100% var(--px),
    100% calc(100% - var(--px)),
    calc(100% - var(--px)) calc(100% - var(--px)),
    calc(100% - var(--px)) 100%,
    var(--px) 100%,
    var(--px) calc(100% - var(--px)),
    0% calc(100% - var(--px)),
    0% var(--px),
    var(--px) var(--px)
  );
}

.fan-card-media.has-meta {
  flex: 1 1 auto;
  min-height: 0;
}

.fan-card-media.is-full {
  height: 100%;
}

.fan-card-media img,
.fan-card-media svg {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  image-rendering: pixelated;
  pointer-events: none;
  user-select: none;
}

/* Card feature/stat text footer */
.fan-card-meta {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 2px 4px 4px;
  gap: 4px;
}

.fan-card-title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: #1f1f1d;
}

.fan-card-stat {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 450;
  line-height: 1.25;
  color: #666660;
}

.fan-card-badge {
  display: inline-block;
  padding: 3px 9px;
  font-size: 0.74rem;
  font-weight: 500;
  line-height: 1.2;
  color: #4f4f4a;
  background: #f1f1ed;
  clip-path: polygon(
    2px 0%,
    calc(100% - 2px) 0%,
    100% 2px,
    100% calc(100% - 2px),
    calc(100% - 2px) 100%,
    2px 100%,
    0% calc(100% - 2px),
    0% 2px
  );
}

/* Overflow rules during active/animating states */
.fan-gallery.is-active {
  position: relative;
  z-index: 1;
  overflow-x: visible;
  overflow-y: clip;
}

.fan-gallery.is-animating {
  position: relative;
  z-index: 1;
  overflow: visible;
}

.fan-gallery-stage.is-moving .fan-gallery-card {
  will-change: transform;
}

.fan-gallery-card:focus-visible {
  outline: 2px solid #1f1f1d;
  outline-offset: 2px;
}

.fan-gallery:not([data-ready]) .fan-gallery-stage,
.fan-gallery:not([data-ready]) .fan-gallery-heading {
  visibility: hidden;
}

@media (max-width: 600px) {
  .fan-gallery {
    padding-top: 24px;
  }
}
```

---

## 3. `components/fan-layout.ts`

```ts
export type FanEntrance = 'stack' | 'deal' | 'rise' | 'flip' | 'circular' | 'deck';
export type FanStack = 'left' | 'right';

export interface FanOptions {
  cardWidth: number;
  aspectRatio: number;
  /** Distance between card centers, as a fraction of the card width. */
  spacing: number;
  /** How far the outermost cards drop, as a fraction of the card height. */
  curve: number;
  /** Tilt of the outermost cards, in degrees (inner cards tilt proportionally). */
  tilt: number;
  /** Pixels the active card rises. */
  lift: number;
  /** Extra space opened on each side of the active card, as a fraction of the card width. */
  spread: number;
  /** Which side's cards lie in front at rest (and where travelling entrances come from). */
  stackFrom: FanStack;
}

export const fanDefaults: FanOptions = {
  cardWidth: 196,
  aspectRatio: 0.78,
  spacing: 0.78,
  curve: 0.14,
  tilt: 13.5,
  lift: 38,
  spread: 0.18,
  stackFrom: 'left',
};

export interface FanPose {
  x: number;
  y: number;
  /** In-plane rotation, degrees. */
  rotation: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const radians = Math.PI / 180;

function restPose(index: number, count: number, options: FanOptions): FanPose {
  const width = options.cardWidth,
    height = width / options.aspectRatio;
  const middle = (count - 1) / 2;
  const offset = index - middle;
  const share = offset / Math.max(1, middle);
  return {
    x: offset * Math.max(0, options.spacing) * width,
    y: Math.max(0, options.curve) * height * share * share,
    rotation: options.tilt * share,
  };
}

const leftX = new Float64Array(4),
  leftY = new Float64Array(4),
  rightX = new Float64Array(4),
  rightY = new Float64Array(4);
const signs = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

function corners(pose: FanPose, width: number, height: number, xs: Float64Array, ys: Float64Array) {
  const cos = Math.cos(pose.rotation * radians),
    sin = Math.sin(pose.rotation * radians);
  for (let k = 0; k < 4; k++) {
    const dx = (signs[k][0] * width) / 2,
      dy = (signs[k][1] * height) / 2;
    xs[k] = pose.x + dx * cos - dy * sin;
    ys[k] = pose.y + dx * sin + dy * cos;
  }
}

function edgeAt(xs: Float64Array, ys: Float64Array, y: number, side: number) {
  let best = side > 0 ? -Infinity : Infinity;
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) & 3;
    const ay = ys[k],
      by = ys[j];
    if ((ay - y) * (by - y) > 0 || ay === by) continue;
    const x = xs[k] + ((y - ay) / (by - ay)) * (xs[j] - xs[k]);
    best = side > 0 ? Math.max(best, x) : Math.min(best, x);
  }
  return best;
}

function overlapWidth(left: FanPose, right: FanPose, width: number, height: number) {
  corners(left, width, height, leftX, leftY);
  corners(right, width, height, rightX, rightY);
  const top = Math.max(Math.min(...leftY), Math.min(...rightY));
  const bottom = Math.min(Math.max(...leftY), Math.max(...rightY));
  if (top >= bottom) return -Infinity;
  let overlap = -Infinity;
  const check = (y: number) => {
    if (y < top || y > bottom) return;
    const a = edgeAt(leftX, leftY, y, 1),
      b = edgeAt(rightX, rightY, y, -1);
    if (Number.isFinite(a) && Number.isFinite(b)) overlap = Math.max(overlap, a - b);
  };
  check(top);
  check(bottom);
  for (let k = 0; k < 4; k++) {
    check(leftY[k]);
    check(rightY[k]);
  }
  return overlap;
}

const shiftCache = new WeakMap<FanOptions, { count: number; left: Float64Array; right: Float64Array }>();

function sideShifts(count: number, options: FanOptions) {
  const cached = shiftCache.get(options);
  if (cached && cached.count === count) return cached;
  const width = options.cardWidth,
    height = width / options.aspectRatio;
  const gap = Math.max(0, options.spread) * width;
  const left = new Float64Array(count),
    right = new Float64Array(count);
  for (let active = 0; active < count; active++) {
    const lifted = { ...restPose(active, count, options), rotation: 0 };
    lifted.y -= options.lift;
    let l = 0,
      r = 0;
    for (let i = 0; i < count; i++) {
      if (i === active) continue;
      const pose = restPose(i, count, options);
      if (i > active) r = Math.max(r, overlapWidth(lifted, pose, width, height));
      else l = Math.max(l, overlapWidth(pose, lifted, width, height));
    }
    left[active] = l + gap;
    right[active] = r + gap;
  }
  const result = { count, left, right };
  shiftCache.set(options, result);
  return result;
}

export function fanPose(index: number, count: number, options: FanOptions, active = -1): FanPose {
  const pose = restPose(index, count, options);
  if (active < 0 || active >= count) return pose;
  if (index === active) return { x: pose.x, y: pose.y - options.lift, rotation: 0 };
  const shifts = sideShifts(count, options);
  pose.x += index > active ? shifts.right[active] : -shifts.left[active];
  return pose;
}

export function fanSlot(t: number, count: number) {
  return clamp(Math.floor(clamp(t, 0, 0.9999) * count), 0, Math.max(0, count - 1));
}

export function fanLayer(index: number, count: number, options: FanOptions) {
  return options.stackFrom === 'right' ? index : count - 1 - index;
}

export function fanOverlaps(count: number, options: FanOptions) {
  if (count < 2) return false;
  const width = options.cardWidth,
    height = width / options.aspectRatio;
  for (let i = 1; i < count; i++)
    if (overlapWidth(restPose(i - 1, count, options), restPose(i, count, options), width, height) > 0)
      return true;
  return false;
}

function extents(rotation: number, width: number, height: number) {
  const c = Math.abs(Math.cos(rotation * radians)),
    s = Math.abs(Math.sin(rotation * radians));
  return { x: (c * width + s * height) / 2, y: (s * width + c * height) / 2 };
}

export function fanLayout(availableWidth: number, count: number, input: FanOptions) {
  const width = Math.max(40, input.cardWidth),
    aspectRatio = clamp(input.aspectRatio, 0.3, 3),
    height = width / aspectRatio;
  const padding = 16;
  const available = Math.max(1, availableWidth - padding * 2);
  const middle = (count - 1) / 2;
  const requested = Math.max(0, input.spacing);
  let spacing = requested;
  for (let i = 0; i < count; i++) {
    const offset = Math.abs(i - middle);
    if (!offset) continue;
    const edge = extents(input.tilt * ((i - middle) / Math.max(1, middle)), width, height).x;
    spacing = Math.min(spacing, (available / 2 - edge) / (offset * width));
  }
  spacing = clamp(spacing, requested * 0.4, requested);
  const options: FanOptions = { ...input, cardWidth: width, aspectRatio, spacing };
  let half = 1,
    top = 0,
    restTop = Infinity,
    bottom = 0;
  for (let i = 0; i < count; i++) {
    const pose = restPose(i, count, options);
    const e = extents(pose.rotation, width, height);
    half = Math.max(half, Math.abs(pose.x) + e.x);
    restTop = Math.min(restTop, pose.y - e.y);
    top = Math.min(top, pose.y - e.y, pose.y - options.lift - height / 2);
    bottom = Math.max(bottom, pose.y + e.y);
  }
  if (!count) restTop = 0;
  const fit = Math.min(1, available / (half * 2));
  return {
    fit,
    width: width * fit,
    height: height * fit,
    originX: availableWidth / 2,
    originY: -top * fit + padding,
    stageHeight: (bottom - top) * fit + padding * 2,
    bandTop: padding + (restTop - top) * fit,
    bandBottom: padding + (bottom - top) * fit,
    spacing,
    options,
  };
}
```

---

## 4. `components/fan-motion.ts`

```ts
import {
  fanLayer,
  fanSlot,
  fanLayout,
  fanPose,
  type FanEntrance,
  type FanOptions,
} from './fan-layout';

export type FanCardElement = HTMLButtonElement | HTMLAnchorElement;
export interface FanMotionOptions extends FanOptions {
  entrance: FanEntrance;
  pixelStep: number;
  /** Seconds for one card to settle into the fan. */
  speed: number;
  /** Seconds between successive cards. */
  stagger: number;
  /** 0 lands softly; 1 overshoots and wobbles. */
  bounce: number;
  /** Seconds for the focus to glide to the pointed card. */
  hoverSpeed: number;
}
export interface FanSurface {
  stage: HTMLDivElement;
  cards: FanCardElement[];
  heading: HTMLElement | null;
}

export function fanSpring(time: number, speed: number, bounce: number) {
  if (time <= 0) return 0;
  const zeta = 1 - 0.68 * Math.max(0, Math.min(1, bounce));
  const omega = 6.6 / Math.max(0.05, speed);
  if (zeta >= 0.999) return 1 - (1 + omega * time) * Math.exp(-omega * time);
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  return (
    1 -
    Math.exp(-zeta * omega * time) *
      (Math.cos(damped * time) + ((zeta * omega) / damped) * Math.sin(damped * time))
  );
}

export function fanSettleTime(speed: number, bounce: number) {
  const zeta = 1 - 0.68 * Math.max(0, Math.min(1, bounce));
  const omega = 6.6 / Math.max(0.05, speed);
  const tolerance = 1e-3;
  if (zeta >= 0.999) {
    let t = Math.log(1 / tolerance) / omega;
    for (let i = 0; i < 8; i++) t = (Math.log(1 + omega * t) + Math.log(1 / tolerance)) / omega;
    return t;
  }
  return Math.log(1 / (tolerance * Math.sqrt(1 - zeta * zeta))) / (zeta * omega);
}

const radians = Math.PI / 180;

function follow(state: { x: number; v: number }, target: number, omega: number, dt: number) {
  const decay = Math.exp(-omega * dt);
  const change = state.x - target;
  const lag = (state.v + omega * change) * dt;
  state.x = target + (change + lag) * decay;
  state.v = (state.v - omega * lag) * decay;
}

export interface FanLayoutInfo {
  spacing: number;
  requestedSpacing: number;
  scale: number;
}

export function createFanMotion(
  surface: FanSurface,
  initial: FanMotionOptions,
  reduced: MediaQueryList,
  onLayout?: (info: FanLayoutInfo) => void,
) {
  const { stage, cards, heading } = surface;
  const count = cards.length;
  const root = stage.closest<HTMLElement>('.fan-gallery');
  let options = initial;
  let layout = fanLayout(stage.clientWidth, count, options);
  let measuredWidth = -1;
  let rank: number[] = [];
  let length = 0;

  const derive = () => {
    rank = cards.map((_, i) => (options.stackFrom === 'right' ? count - 1 - i : i));
    length = (count - 1) * Math.max(0, options.stagger) + fanSettleTime(options.speed, options.bounce);
  };
  derive();

  let time: number | null = null;
  let started = 0;
  let onComplete: (() => void) | null = null;
  let active = -1;

  const offsets = cards.map(() => ({
    x: { x: 0, v: 0 },
    y: { x: 0, v: 0 },
    r: { x: 0, v: 0 },
    tx: 0,
    ty: 0,
    tr: 0,
  }));

  const retarget = () => {
    for (let i = 0; i < count; i++) {
      const rest = fanPose(i, count, layout.options);
      const target = fanPose(i, count, layout.options, active);
      const o = offsets[i];
      o.tx = (target.x - rest.x) * layout.fit;
      o.ty = (target.y - rest.y) * layout.fit;
      o.tr = target.rotation - rest.rotation;
    }
  };

  const snap = () => {
    for (const o of offsets) {
      o.x.x = o.tx;
      o.y.x = o.ty;
      o.r.x = o.tr;
      o.x.v = o.y.v = o.r.v = 0;
    }
  };

  let frame = 0;
  let last = 0;
  const written = cards.map(() => ({ transform: '', z: -1, opacity: -1 }));
  let headingOpacity = -1;

  const place = (i: number, progress: number, carried: number) => {
    const fit = layout.fit;
    const final = fanPose(i, count, layout.options);
    let x = final.x * fit,
      y = final.y * fit,
      rotation = final.rotation,
      rotateY = 0,
      opacity = 1;
    const p = progress;
    if (p < 1 || p > 1) {
      const h = layout.height;
      const pivot = h * 3.2;
      const polar = (px: number, py: number) => ({
        angle: Math.atan2(px, pivot - py) / radians,
        reach: Math.hypot(px, pivot - py),
      });
      const fromPolar = (angle: number, reach: number) => {
        x = Math.sin(angle * radians) * reach;
        y = pivot - Math.cos(angle * radians) * reach;
      };
      const side = options.stackFrom === 'right' ? 1 : -1;
      if (options.entrance === 'stack') {
        const end = polar(x, y);
        fromPolar(end.angle * p, end.reach);
        rotation *= p;
      } else if (options.entrance === 'deal') {
        const startX = side * (layout.originX + layout.width * 1.2);
        const startY = layout.stageHeight - layout.originY + h * 0.4;
        const controlX = (startX + x) / 2;
        const controlY = Math.min(startY, y) - h * 0.9;
        const q = 1 - p;
        x = q * q * startX + 2 * q * p * controlX + p * p * x;
        y = q * q * startY + 2 * q * p * controlY + p * p * y;
        rotation = side * -75 + (rotation - side * -75) * p;
      } else if (options.entrance === 'circular' || options.entrance === 'deck') {
        const start = side * 100;
        const end = polar(x, y);
        let angle: number;
        if (options.entrance === 'circular') angle = start + (end.angle - start) * p;
        else {
          const lead = options.stackFrom === 'right' ? count - 1 : 0;
          const leadPose = fanPose(lead, count, layout.options);
          const leadAngle = polar(leadPose.x * fit, leadPose.y * fit).angle;
          const open = Math.max(0, Math.min(1, (p - 0.55) / 0.45));
          const unfold = open * open * (3 - 2 * open);
          angle = start + (leadAngle - start) * carried + (end.angle - leadAngle) * unfold;
        }
        fromPolar(angle, end.reach);
        rotation += angle - end.angle;
      } else if (options.entrance === 'rise') {
        const startY = layout.stageHeight - layout.originY + h * 0.9;
        const wobble = ((i * 37) % 11) - 5;
        y = startY + (y - startY) * p;
        rotation = rotation + wobble * 4 * (1 - p);
      } else {
        rotateY = 90 * (1 - p);
        opacity = Math.max(0, Math.min(1, p * 3));
      }
    }
    const o = offsets[i];
    return { x: x + o.x.x, y: y + o.y.x, rotation: rotation + o.r.x, rotateY, opacity };
  };

  const render = (only?: Uint8Array) => {
    const now = time;
    const carried =
      now === null ? 0 : now === Infinity ? 1 : fanSpring(now, options.speed, options.bounce);
    for (let i = 0; i < count; i++) {
      if (only && !only[i]) continue;
      const delay = rank[i] * Math.max(0, options.stagger);
      const progress =
        now === null ? 0 : now === Infinity ? 1 : fanSpring(now - delay, options.speed, options.bounce);
      const pose = place(i, progress, carried);
      const left = layout.originX + pose.x - layout.width / 2;
      const top = layout.originY + pose.y - layout.height / 2;
      const transform =
        `translate(${left.toFixed(2)}px,${top.toFixed(2)}px) rotate(${pose.rotation.toFixed(3)}deg)` +
        (pose.rotateY ? ` perspective(1400px) rotateY(${pose.rotateY.toFixed(2)}deg)` : '');
      const z = 1 + fanLayer(i, count, layout.options) + (i === active ? count : 0);
      const cache = written[i];
      const style = cards[i].style;
      if (cache.transform !== transform) style.transform = cache.transform = transform;
      if (cache.z !== z) style.zIndex = String((cache.z = z));
      const opacity = Math.round(pose.opacity * 1000) / 1000;
      if (cache.opacity !== opacity) style.opacity = String((cache.opacity = opacity));
    }
    if (heading) {
      const opacity =
        now === null ? 0 : now === Infinity ? 1 : Math.min(1, Math.max(0, now / (options.speed * 0.8)));
      if (opacity !== headingOpacity) heading.style.opacity = String((headingOpacity = opacity));
    }
  };

  const settled = (state: { x: number; v: number }, target: number) =>
    Math.abs(state.x - target) < 0.02 && Math.abs(state.v) < 0.05;
  const cardMoving = (o: (typeof offsets)[number]) =>
    !settled(o.x, o.tx) || !settled(o.y, o.ty) || !settled(o.r, o.tr);
  const entering = () => time !== null && time !== Infinity;
  const moving = () => entering() || offsets.some(cardMoving);

  const changed = new Uint8Array(count);
  let fullRepaint = true;
  const tick = (now: number) => {
    frame = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const omega = 6.6 / Math.max(0.05, options.hoverSpeed);
    changed.fill(0);
    for (let i = 0; i < count; i++) {
      const o = offsets[i];
      if (!cardMoving(o)) continue;
      follow(o.x, o.tx, omega, dt);
      follow(o.y, o.ty, omega, dt);
      follow(o.r, o.tr, omega, dt);
      if (!cardMoving(o)) {
        o.x.x = o.tx;
        o.y.x = o.ty;
        o.r.x = o.tr;
        o.x.v = o.y.v = o.r.v = 0;
      }
      changed[i] = 1;
    }
    if (entering()) {
      time = (now - started) / 1000;
      if (time >= length) {
        time = Infinity;
        const done = onComplete;
        onComplete = null;
        done?.();
      }
      fullRepaint = true;
    }
    render(fullRepaint ? undefined : changed);
    fullRepaint = false;
    const still = !moving();
    setAnimating(!still);
    if (!still) frame = requestAnimationFrame(tick);
    else last = 0;
  };

  let animating = false;
  const setAnimating = (on: boolean) => {
    if (on === animating) return;
    animating = on;
    stage.classList.toggle('is-moving', on);
    root?.classList.toggle('is-animating', on);
  };
  const wake = () => {
    setAnimating(true);
    if (!frame) frame = requestAnimationFrame(tick);
  };
  const setActive = (next: number) => {
    if (next === active) return false;
    if (active >= 0) cards[active]?.removeAttribute('aria-current');
    active = next;
    if (active >= 0) cards[active]?.setAttribute('aria-current', 'true');
    root?.classList.toggle('is-active', active >= 0);
    return true;
  };
  const relayout = () => {
    measuredWidth = stage.clientWidth;
    layout = fanLayout(stage.clientWidth, count, options);
    retarget();
    stage.style.height = `${layout.stageHeight}px`;
    const scaledPx = Math.max(2, Math.round(options.pixelStep * layout.fit));
    root?.style.setProperty('--px', `${scaledPx}px`);
    for (const card of cards) {
      card.style.width = `${layout.width}px`;
      card.style.height = `${layout.height}px`;
    }
    onLayout?.({
      spacing: layout.spacing,
      requestedSpacing: Math.max(0, options.spacing),
      scale: layout.fit,
    });
  };

  return {
    measure() {
      if (measuredWidth === stage.clientWidth) return false;
      relayout();
      snap();
      render();
      return true;
    },
    update(next: FanMotionOptions) {
      options = next;
      derive();
      relayout();
      fullRepaint = true;
      if (reduced.matches) {
        snap();
        render();
      } else {
        render();
        wake();
      }
    },
    reset() {
      time = null;
      onComplete = null;
      if (!frame) setAnimating(false);
      render();
    },
    play(done: () => void) {
      time = 0;
      started = performance.now();
      last = 0;
      onComplete = done;
      render();
      wake();
    },
    finish() {
      time = Infinity;
      onComplete = null;
      if (!frame) setAnimating(false);
      render();
    },
    focusCard(index: number | null) {
      if (!setActive(index === null ? -1 : Math.round(index))) return;
      retarget();
      fullRepaint = true;
      if (reduced.matches) {
        snap();
        render();
      } else wake();
    },
    focusPoint(clientX: number, clientY: number) {
      const box = stage.getBoundingClientRect();
      const y = clientY - box.top;
      const rise = active >= 0 ? Math.max(0, options.lift) * layout.fit : 0;
      if (y < layout.bandTop - rise - 8 || y > layout.bandBottom + 8) {
        this.focusCard(null);
        return;
      }
      const slot = Math.max(1e-3, layout.options.spacing * layout.options.cardWidth * layout.fit);
      const first = layout.originX + fanPose(0, count, layout.options).x * layout.fit - slot / 2;
      this.focusCard(fanSlot((clientX - box.left - first) / (slot * count), count));
    },
    cancel() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      onComplete = null;
      setAnimating(false);
    },
    destroy() {
      this.cancel();
      setActive(-1);
    },
  };
}
```

---

## 5. `components/fan-playback.ts`

```ts
import { createViewportPlayback, type ViewportPlayback } from './viewport-playback';
import {
  createFanMotion,
  type FanCardElement,
  type FanLayoutInfo,
  type FanMotionOptions,
} from './fan-motion';
import { fanSettleTime } from './fan-motion';

export type FanAction = 'play' | 'reset' | 'finish';
export type FanTrigger = 'auto' | 'scroll' | 'manual' | 'hover';
export interface FanPlaybackOptions extends FanMotionOptions {
  trigger: FanTrigger;
  viewportStart: number;
  viewportStartUp?: number;
  once: boolean;
}
export interface FanPlayback {
  dispatch: (action: FanAction) => void;
  activate: (index: number) => void;
  point: (clientX: number, clientY: number) => void;
  update: (options: FanPlaybackOptions) => void;
  destroy: () => void;
}

export function createFanPlayback(
  element: HTMLElement,
  stage: HTMLDivElement,
  cards: FanCardElement[],
  initial: FanPlaybackOptions,
  pending: { current: FanAction | null },
  onLayout?: (info: FanLayoutInfo) => void,
): FanPlayback {
  let options = initial;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion = createFanMotion(
    { stage, cards, heading: element.querySelector<HTMLElement>('.fan-gallery-heading') },
    options,
    reduced,
    onLayout,
  );
  let state: 'idle' | 'playing' | 'finished' = 'idle';
  let played = false;
  let ready = false;
  let disposed = false;
  let viewport: ViewportPlayback | undefined;

  const setState = (next: typeof state) => {
    element.dataset.state = state = next;
  };
  const finish = () => {
    motion.cancel();
    motion.finish();
    setState('finished');
  };
  const reset = () => {
    if (reduced.matches) {
      finish();
      return;
    }
    motion.cancel();
    motion.reset();
    setState('idle');
  };
  const play = () => {
    if (disposed) return;
    played = true;
    viewport?.markPlayed();
    if (reduced.matches || fanSettleTime(options.speed, options.bounce) <= 0) {
      finish();
      return;
    }
    motion.cancel();
    setState('playing');
    motion.play(() => setState('finished'));
  };
  const activate = (index: number) => {
    if (state === 'idle') return;
    motion.focusCard(index < 0 ? null : index);
  };
  const point = (clientX: number, clientY: number) => {
    if (state === 'idle') return;
    motion.focusPoint(clientX, clientY);
  };
  const update = (next: FanPlaybackOptions) => {
    options = next;
    motion.update(next);
  };
  const dispatch = (action: FanAction) => {
    if (!ready) {
      pending.current = action;
      return;
    }
    pending.current = null;
    if (action === 'play') play();
    else if (action === 'reset') reset();
    else finish();
  };
  const measure = () => {
    if (!motion.measure()) return;
    element.dataset.ready = 'true';
  };
  measure();

  let resizeFrame: number | undefined;
  const resize = new ResizeObserver(() => {
    if (resizeFrame !== undefined) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = undefined;
      if (!disposed) measure();
    });
  });
  resize.observe(stage);

  const onHover = () => {
    if (options.trigger === 'hover' && state !== 'playing') play();
  };
  const onFocus = (event: FocusEvent) => {
    if (!event.relatedTarget || !element.contains(event.relatedTarget as Node)) onHover();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') onHover();
  };
  const onMotionChange = () => {
    if (reduced.matches) finish();
  };
  element.addEventListener('pointerenter', onHover);
  element.addEventListener('focusin', onFocus);
  element.addEventListener('pointerdown', onPointer);
  reduced.addEventListener('change', onMotionChange);

  Promise.resolve().then(() => {
    if (disposed) return;
    ready = true;
    if (pending.current) dispatch(pending.current);
    else if (reduced.matches) finish();
    else if (options.trigger === 'auto') play();
    else reset();
    if (options.trigger === 'scroll') {
      viewport = createViewportPlayback(element, {
        viewportStart: options.viewportStart,
        viewportStartUp: options.viewportStartUp,
        once: options.once,
        played,
        play,
        reset,
        finish,
        isPlaying: () => state === 'playing',
      });
    }
  });

  const destroy = () => {
    disposed = true;
    viewport?.disconnect();
    resize.disconnect();
    if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
    reduced.removeEventListener('change', onMotionChange);
    element.removeEventListener('pointerenter', onHover);
    element.removeEventListener('focusin', onFocus);
    element.removeEventListener('pointerdown', onPointer);
    motion.destroy();
    delete element.dataset.state;
    delete element.dataset.ready;
  };
  return { dispatch, activate, point, update, destroy };
}
```

---

## 6. `components/viewport-playback.ts`

```ts
export type ViewportEntrySide = 'above' | 'below' | null;
export type ViewportPlayback = {
  disconnect: () => void;
  markPlayed: () => void;
  getEntrySide: () => ViewportEntrySide;
};

function verticalVisibleBounds(element: HTMLElement, rootBounds: DOMRectReadOnly | null) {
  let top = rootBounds?.top ?? 0;
  let bottom = rootBounds?.bottom ?? innerHeight;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (!/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowY)) continue;
    const bounds = parent.getBoundingClientRect();
    const scale = parent.offsetHeight ? bounds.height / parent.offsetHeight : 1;
    const clipTop = bounds.top + parent.clientTop * scale;
    top = Math.max(top, clipTop);
    bottom = Math.min(bottom, clipTop + parent.clientHeight * scale);
  }
  return { top, bottom };
}

export function createViewportPlayback(
  element: HTMLElement,
  {
    viewportStart = 85,
    viewportStartUp,
    once = true,
    played: initiallyPlayed = false,
    play,
    reset,
    finish,
    isPlaying = () => false,
    entryElement = element,
    entrySide = null,
  }: {
    viewportStart?: number;
    viewportStartUp?: number;
    once?: boolean;
    played?: boolean;
    play: () => void;
    reset: () => void;
    finish: () => void;
    isPlaying?: () => boolean;
    entryElement?: HTMLElement;
    entrySide?: ViewportEntrySide;
  },
): ViewportPlayback {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let played = initiallyPlayed,
    armed = !initiallyPlayed,
    disposed = false;
  let side = entrySide;
  let frame = 0,
    generation = 0;
  let observers: IntersectionObserver[] = [];

  const stop = () => {
    generation++;
    cancelAnimationFrame(frame);
    observers.forEach((observer) => observer.disconnect());
    observers = [];
  };
  const markPlayed = () => {
    played = true;
    armed = false;
  };
  const observe = () => {
    stop();
    if (disposed || motion.matches || (once && played)) return;
    if (typeof IntersectionObserver === 'undefined') {
      markPlayed();
      play();
      return;
    }
    const down = Number.isFinite(viewportStart) ? Math.min(100, Math.max(1, viewportStart)) : 85;
    const up =
      typeof viewportStartUp === 'number' && Number.isFinite(viewportStartUp)
        ? Math.min(100, Math.max(0, viewportStartUp))
        : 100 - down;
    const run = generation;
    const intersections: { visible?: boolean; above?: boolean; below?: boolean } = {};
    const evaluate = () => {
      if (disposed || motion.matches || run !== generation) return;
      if (intersections.visible === false) {
        if (!once) {
          const shouldReset = !armed || played || isPlaying();
          played = false;
          armed = true;
          if (shouldReset) reset();
        }
      } else if (intersections.visible && armed && side && intersections[side] && !isPlaying()) {
        markPlayed();
        play();
        if (once) stop();
      }
    };
    const watch = (key: keyof typeof intersections, rootMargin: string) => {
      const observer = new IntersectionObserver(
        (entries) => {
          if (disposed || run !== generation) return;
          const entry = entries.at(-1);
          if (!entry) return;
          intersections[key] = entry.isIntersecting;
          if (key === 'visible') {
            if (!entry.isIntersecting) {
              const { top, bottom } = verticalVisibleBounds(element, entry.rootBounds);
              if (entry.boundingClientRect.bottom <= top) side = 'above';
              else if (entry.boundingClientRect.top >= bottom) side = 'below';
            } else if (!side) {
              side = 'below';
            }
          }
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(evaluate);
        },
        { rootMargin, threshold: 0 },
      );
      observers.push(observer);
      observer.observe(key === 'visible' ? element : entryElement);
    };
    watch('visible', '0px');
    watch('below', `0px 0px -${innerHeight * (1 - down / 100)}px 0px`);
    watch('above', `-${(innerHeight * up) / 100}px 0px 0px 0px`);
  };
  const onMotion = () => {
    if (motion.matches) {
      stop();
      finish();
    } else observe();
  };
  window.addEventListener('resize', observe);
  motion.addEventListener('change', onMotion);
  if (motion.matches) finish();
  else observe();
  return {
    markPlayed,
    getEntrySide: () => side,
    disconnect: () => {
      disposed = true;
      stop();
      window.removeEventListener('resize', observe);
      motion.removeEventListener('change', onMotion);
    },
  };
}
```

---

## 7. Integration Example

```tsx
import { FanGallery, type FanGalleryItem } from '@components/fan-gallery';

const items: FanGalleryItem[] = [
  {
    src: '/assets/pixel-infra.png',
    alt: 'Infrastructure uptime',
    artBg: '#FCE28B',
    title: '1. Infrastructure',
    stat: '99.99% Uptime',
  },
  {
    src: '/assets/pixel-inbox.png',
    alt: 'Automated inbox and docs',
    artBg: '#D4E6F6',
    title: '2. Inbox & Docs',
    stat: '1.2k automated tasks',
  },
  {
    src: '/assets/pixel-workspace.png',
    alt: 'Smart workspaces',
    artBg: '#8FD3FF',
    title: '3. Smart Workspaces',
    badge: '12 active projects',
  },
  {
    src: '/assets/pixel-analytics.png',
    alt: 'Growth analytics',
    artBg: '#D4E4E2',
    title: '4. Analytics',
    stat: '2.4x growth',
  },
  {
    src: '/assets/pixel-outreach.png',
    alt: 'Outreach launches',
    artBg: '#CBE3F5',
    title: '5. Outreach',
    stat: '15 launches',
  },
];

export function OperationsSection() {
  return (
    <FanGallery
      showTitle
      title="Automate your daily operations"
      subtitle="Give agents the context, tools, and approvals they need to keep company work moving"
      items={items}
      entrance="stack"
      trigger="scroll"
      pixelStep={3}
    />
  );
}
```