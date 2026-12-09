// The cinerama (ADR 0022): a wide, gently curved strip of plate screens, the centre one large and
// running its plate live, its neighbours angled towards the reader like the side panels of a
// Cinerama screen and showing their thumbnails. One component, used by the home page (one live
// plate per wing, index.html data-cinerama="landing") and by every node's page header (its live
// plates, data-cinerama="node"); what it shows is derived in src/landing/carousel.ts.
//
// Live within the main-thread budget (config/budgets.yaml, rule project.viz-component-layer): only
// the centre screen mounts a stage (src/core/stage.ts, the one place a p5 instance is made), once
// the strip has settled on it; the stage pauses itself off screen and under reduced motion, and a
// move destroys it before the next one starts. The side screens are the gallery's thumbnails,
// rendered one at a time by the page's queue. Every screen is a link to its plate (#/p/<id>); the
// caption links its wing, its code (#/ide/<id>) and each MCP tool that covers it (#/mcp?tool=).
// Keys: arrows move, Enter opens the centre plate, Escape leaves the maximised view.
//
// The markup is adapted from the Pro carousel (controls, indicators) and Pro cards and badges; it
// is built here, not in index.html, so both places share one component. Alpine drives only
// `sync` and `close` (src/main.ts, Alpine.data('cinerama')); nothing here is ever proxied.
import { defaults, type Plate, type Stat, type Theme } from '../core/plate';
import type { Stage } from '../core/stage';
import { ideHref, NO_TOOL, toolHref } from '../ide/links';
import { Autoplay, share, slideLabel, wrap, type Slide } from '../landing/carousel';

/** Neighbours shown on each side of the centre: two on a wide strip, one on a phone. */
export const SPAN_WIDE = 2;
export const SPAN_NARROW = 1;
/** Below this strip width only one neighbour shows on each side. */
export const NARROW_PX = 640;
/** How long the strip rests on a screen before its plate starts: a run of key presses mounts one plate. */
export const SETTLE_MS = 300;
/** Past this many screens the strip shows a counter instead of a dot per screen. */
export const MAX_DOTS = 16;
/** How far the eye stands from the strip, in strip widths: the curve's depth. */
export const PERSPECTIVE = 2.2;
/** The screens' aspect, width over height (the gallery thumbnails' 8:5). */
export const ASPECT = 8 / 5;

/** A screen in the strip: the item it shows and its place from the centre (negative: left). */
export interface Placed {
  index: number;
  offset: number;
}

/**
 * The screens around item `i` of `n`, offsets -span..span, ordered left to right. Each item
 * appears once: when the strip is longer than the items, the nearer offset keeps it, the right
 * side before the left.
 */
export function strip(i: number, n: number, span: number): Placed[] {
  if (n <= 0) return [];
  const out: Placed[] = [];
  const seen = new Set<number>();
  for (let d = 0; d <= span; d++) {
    for (const offset of d === 0 ? [0] : [d, -d]) {
      const index = wrap(i, offset, n);
      if (seen.has(index)) continue;
      seen.add(index);
      out.push({ index, offset });
    }
  }
  return out.sort((a, b) => a.offset - b.offset);
}

/** Neighbours on each side for a strip this wide. */
export const spanFor = (width: number): number => (width < NARROW_PX ? SPAN_NARROW : SPAN_WIDE);

/**
 * The centre screen's width in px: a share of the strip (larger on a phone, where fewer
 * neighbours share it), never taller than `maxHeight` allows at the screens' aspect.
 */
export function centreWidth(track: number, span: number, maxHeight = Infinity): number {
  const w = track * (span > 1 ? 0.36 : 0.66);
  return Math.max(1, Math.round(Math.min(w, maxHeight * ASPECT)));
}

/** How a screen stands: its centre's distance from the middle in centre widths, yaw, scale. */
export interface Pose {
  x: number;
  /** Degrees about the vertical axis; side screens turn their outer edge towards the reader. */
  rotate: number;
  scale: number;
  opacity: number;
  /** Stacking: the centre above its neighbours. */
  z: number;
}

/** Yaw and scale by distance from the centre; the curve of the screen. */
const TILT = [0, 26, 40];
const SCALE = [1, 0.84, 0.7];
const GAP = 0.02;
const OPACITY = [1, 0.92, 0.6];

/**
 * A screen's pose at `offset` from the centre: the screens abut edge to edge along a concave
 * curve (each one's projected half width, cos of its yaw times its scale, plus a gap), so the
 * strip reads as one wide panoramic screen. Symmetric: pose(-o) mirrors pose(o).
 */
export function pose(offset: number): Pose {
  const a = Math.min(Math.abs(offset), TILT.length - 1);
  const sign = Math.sign(offset);
  const half = (k: number) => 0.5 * SCALE[k] * Math.cos((TILT[k] * Math.PI) / 180);
  let x = 0;
  for (let k = 1; k <= a; k++) x += half(k - 1) + half(k) + GAP;
  return { x: sign * x, rotate: a ? -sign * TILT[a] : 0, scale: SCALE[a], opacity: OPACITY[a], z: TILT.length - a };
}

/** The CSS transform of a screen of width `w` px at `offset`, around the strip's middle. */
export function transform(offset: number, w: number): string {
  const p = pose(offset);
  return `translate(-50%, -50%) translateX(${Math.round(p.x * w)}px) rotateY(${p.rotate}deg) scale(${p.scale})`;
}

export interface CineramaDeps {
  load(id: string): Promise<Plate | null>;
  seed(id: string): number;
  /** Mounted paused (reduced motion): the centre shows its first frame until the reader plays it. */
  paused: boolean;
}

export interface CineramaState {
  items: Slide[];
  thumbs: Record<string, string>;
  theme: Theme;
  want: (id: string) => void;
  active: boolean;
  label?: string;
}

export interface CineramaOptions {
  /** The region's accessible name. */
  label: string;
  /** Moves on by itself (the landing), unless the reader asked for reduced motion. */
  autoplay: boolean;
}

const BTN = 'absolute z-30 flex items-center justify-center w-10 h-10 rounded-full bg-white/80 text-gray-900 hover:bg-white focus:outline-none focus:ring-4 focus:ring-primary-300 dark:bg-gray-800/80 dark:text-white dark:hover:bg-gray-800 dark:focus:ring-primary-800';
const CHEVRON_LEFT = '<svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"></path></svg>';
const CHEVRON_RIGHT = '<svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"></path></svg>';
const EXPAND = '<svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"></path></svg>';
const SHRINK = '<svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"></path></svg>';
const PAUSE = '<svg class="w-4 h-4 mr-1.5" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20"><path d="M6 4h3v12H6zM11 4h3v12h-3z"></path></svg>';
const PLAY = '<svg class="w-4 h-4 mr-1.5" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20"><path d="M6 4l10 6-10 6z"></path></svg>';
const LINK = 'inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg focus:outline-none focus:ring-4';
const PRIMARY = `${LINK} text-white bg-primary-700 hover:bg-primary-800 focus:ring-primary-300 dark:bg-primary-700 dark:hover:bg-primary-800 dark:focus:ring-primary-800`;
const SECONDARY = `${LINK} text-gray-900 bg-white border border-gray-300 hover:bg-gray-100 focus:ring-gray-100 dark:text-white dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700 dark:focus:ring-gray-700`;
/** Classes the maximised view adds to the region: the full viewport, above the site's shell. */
const MAXIMISED = ['fixed', 'inset-0', 'z-50', 'overflow-y-auto', 'p-4', 'bg-gray-50', 'dark:bg-gray-900'];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', attrs: Record<string, string> = {}): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

interface Screen { root: HTMLElement; surface: HTMLElement; img: HTMLImageElement; open: HTMLAnchorElement }

export class Cinerama {
  private items: Slide[] = [];
  private key = '';
  private index = 0;
  private theme: Theme = 'dark';
  private thumbs: Record<string, string> = {};
  private want: (id: string) => void = () => {};
  private readonly screens = new Map<number, Screen>();
  private readonly viewport: HTMLElement;
  private readonly track: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly dots: HTMLElement;
  private readonly counter: HTMLElement;
  private readonly status: HTMLElement;
  private readonly maxBtn: HTMLButtonElement;
  private readonly playBtn: HTMLButtonElement | null = null;
  private readonly resizer: ResizeObserver;
  private readonly autoplay: Autoplay | null = null;
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private width = 0;
  private maximised = false;
  private settle = 0;
  private liveToken = 0;
  private live: { stage: Stage; host: HTMLElement; id: string } | null = null;
  private closed = false;
  private active = false;

  constructor(private readonly host: HTMLElement, opts: CineramaOptions, private readonly deps: CineramaDeps) {
    host.setAttribute('role', 'region');
    host.setAttribute('aria-roledescription', 'carousel');
    host.setAttribute('aria-label', opts.label);
    host.tabIndex = 0;
    host.classList.add('focus:outline-none', 'focus-visible:ring-4', 'focus-visible:ring-primary-300', 'dark:focus-visible:ring-primary-800', 'rounded-lg');

    this.viewport = el('div', 'relative overflow-hidden rounded-lg bg-gray-100 ring-1 ring-gray-200 dark:bg-gray-900 dark:ring-gray-700', { 'data-cinerama-viewport': '' });
    this.track = el('div', 'relative w-full', { 'data-cinerama-track': '' });
    this.track.style.perspectiveOrigin = '50% 50%';
    const prev = el('button', `${BTN} start-2 top-1/2 -translate-y-1/2`, { type: 'button', 'aria-label': 'Previous plate', 'data-carousel-step': '-1' });
    prev.innerHTML = CHEVRON_LEFT;
    prev.addEventListener('click', () => this.step(-1));
    const next = el('button', `${BTN} end-2 top-1/2 -translate-y-1/2`, { type: 'button', 'aria-label': 'Next plate', 'data-carousel-step': '1' });
    next.innerHTML = CHEVRON_RIGHT;
    next.addEventListener('click', () => this.step(1));
    this.maxBtn = el('button', `${BTN} top-2 end-2`, { type: 'button', 'data-cinerama-maximise': '' });
    this.maxBtn.addEventListener('click', () => this.maximise(!this.maximised));
    this.viewport.append(this.track, prev, next, this.maxBtn);

    this.caption = el('div', 'mt-4', { 'data-cinerama-caption': '' });
    const controls = el('div', 'flex items-center justify-between gap-3 mt-3');
    this.dots = el('div', 'flex flex-wrap items-center gap-1', { role: 'group', 'aria-label': 'Choose a plate' });
    this.counter = el('span', 'font-mono text-sm text-gray-600 dark:text-gray-300', { 'data-cinerama-counter': '' });
    const left = el('div', 'flex flex-wrap items-center gap-3');
    left.append(this.dots, this.counter);
    controls.append(left);
    if (opts.autoplay) {
      this.autoplay = new Autoplay(() => {
        if (this.active && !document.hidden && this.host.isConnected) this.step(1, false);
      }, this.reduced);
      this.playBtn = el('button', 'inline-flex items-center px-3 py-1.5 text-sm font-medium text-gray-900 bg-white border border-gray-300 rounded-lg shrink-0 hover:bg-gray-100 focus:ring-4 focus:ring-gray-100 dark:text-white dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700 dark:focus:ring-gray-700', { type: 'button', 'data-carousel-play': '' });
      this.playBtn.addEventListener('click', () => { this.autoplay?.toggle(); this.paintPlay(); });
      controls.append(this.playBtn);
      host.addEventListener('mouseenter', () => this.autoplay?.hold(true));
      host.addEventListener('mouseleave', () => this.autoplay?.hold(this.maximised));
      host.addEventListener('focusin', () => this.autoplay?.hold(true));
      host.addEventListener('focusout', () => this.autoplay?.hold(this.maximised));
    }
    this.status = el('p', 'sr-only', { 'aria-live': 'polite', 'data-cinerama-status': '' });
    const hint = el('p', 'mt-2 text-xs text-gray-500 dark:text-gray-400');
    hint.textContent = 'The centre screen runs the plate\'s own code in your browser; the side screens are its neighbours. Arrow keys move, Enter opens, Escape leaves the full view.';
    host.replaceChildren(this.viewport, this.caption, controls, hint, this.status);
    host.addEventListener('keydown', (e) => this.onKey(e));

    this.resizer = new ResizeObserver(() => this.layout());
    this.resizer.observe(this.viewport);
    this.paintMax();
    this.paintPlay();
  }

  /**
   * What the page gives the strip: its items, the page's thumbnails, its theme, the queue that
   * renders a missing thumbnail, whether the strip's view is shown (a plate's page hides the
   * collection without removing it: then nothing runs, moves or renders) and its name.
   */
  sync(o: CineramaState): void {
    if (this.closed) return;
    const { items, thumbs, theme, want, active } = o;
    if (o.label) this.host.setAttribute('aria-label', o.label);
    this.want = want;
    this.thumbs = thumbs;
    if (!active) {
      if (this.active) this.sleep();
      return;
    }
    const woke = !this.active;
    this.active = true;
    if (woke) this.autoplay?.resume();
    const key = items.map((s) => s.id).join(',');
    const themed = theme !== this.theme;
    this.theme = theme;
    if (key !== this.key) {
      const keep = this.items[this.index]?.id;
      this.items = items;
      this.key = key;
      const at = items.findIndex((s) => s.id === keep);
      this.index = at >= 0 ? at : 0;
      for (const s of this.screens.values()) s.root.remove();
      this.screens.clear();
      this.render(true);
    } else if (themed || woke) {
      this.paintThumbs();
      this.scheduleLive();
    } else {
      this.paintThumbs();
    }
  }

  /** Show item `i` (wrapped). */
  go(i: number): void {
    if (!this.items.length) return;
    const to = wrap(i, 0, this.items.length);
    if (to === this.index && this.live) return;
    this.index = to;
    this.render(true);
  }

  /** Move by `d` items; a reader's move restarts the clock. */
  step(d: number, fromReader = true): void {
    this.go(wrap(this.index, d, this.items.length));
    if (fromReader) this.autoplay?.resume();
  }

  /** The centre item's plate route. */
  get href(): string {
    const s = this.items[this.index];
    return s ? `#/p/${s.id}` : '';
  }

  /** Fill the viewport with the strip, or give it back to the page. */
  maximise(on: boolean): void {
    if (on === this.maximised) return;
    this.maximised = on;
    for (const c of MAXIMISED) this.host.classList.toggle(c, on);
    document.body.classList.toggle('overflow-hidden', on);
    this.autoplay?.hold(on);
    this.paintMax();
    this.layout();
    if (on) this.host.focus({ preventScroll: true });
  }

  /** The strip's view is hidden: its plate stops, its clock stops, the full view closes. */
  private sleep(): void {
    this.active = false;
    this.liveToken++;
    window.clearTimeout(this.settle);
    this.stopLive();
    this.autoplay?.stop();
    if (this.maximised) this.maximise(false);
  }

  close(): void {
    this.closed = true;
    this.liveToken++;
    window.clearTimeout(this.settle);
    this.stopLive();
    this.autoplay?.stop();
    this.resizer.disconnect();
    if (this.maximised) document.body.classList.remove('overflow-hidden');
    this.screens.clear();
    this.host.replaceChildren();
  }

  private onKey(e: KeyboardEvent): void {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      this.step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Escape' && this.maximised) {
      e.preventDefault();
      e.stopPropagation();
      this.maximise(false);
    } else if (e.key === 'Enter' && e.target === this.host && this.href) {
      e.preventDefault();
      location.hash = this.href;
    }
  }

  /** Size the strip from its width (and the viewport, when maximised) and pose every screen. */
  private layout(): void {
    const w = Math.floor(this.viewport.clientWidth);
    if (!w) return;
    this.width = w;
    const span = spanFor(w);
    const maxH = this.maximised ? Math.max(160, window.innerHeight - 300) : Infinity;
    const cw = centreWidth(w, span, maxH);
    this.track.style.height = `${Math.round(cw / ASPECT + 48)}px`;
    // a gentle curve: the eye stands about two strip widths away, whatever the width
    this.track.style.perspective = `${Math.round(w * PERSPECTIVE)}px`;
    if (this.items.length) this.render(false);
  }

  private render(moved: boolean): void {
    const n = this.items.length;
    const span = spanFor(this.width || this.viewport.clientWidth || 1024);
    const maxH = this.maximised ? Math.max(160, window.innerHeight - 300) : Infinity;
    const cw = centreWidth(this.width || 1024, span, maxH);
    const placed = strip(this.index, n, span);
    const want = new Set(placed.map((p) => p.index));
    for (const [i, s] of this.screens) {
      if (!want.has(i)) { s.root.remove(); this.screens.delete(i); }
    }
    for (const { index, offset } of placed) {
      const s = this.screens.get(index) ?? this.screen(index);
      const p = pose(offset);
      s.root.style.width = `${cw}px`;
      s.root.style.height = `${Math.round(cw / ASPECT)}px`;
      s.root.style.transform = transform(offset, cw);
      s.root.style.opacity = String(p.opacity);
      s.root.style.zIndex = String(p.z);
      s.root.dataset.offset = String(offset);
      s.root.setAttribute('aria-label', `${slideLabel(index, n)}: ${this.items[index].title}`);
      s.open.tabIndex = offset === 0 ? 0 : -1;
      if (offset === 0) delete s.img.dataset.cineramaThumb;
      else s.img.dataset.cineramaThumb = this.items[index].id;
    }
    this.paintThumbs();
    if (moved) {
      this.paintCaption();
      this.paintDots();
      this.scheduleLive();
    }
  }

  private screen(index: number): Screen {
    const s = this.items[index];
    const root = el('div', 'absolute top-1/2 left-1/2', { role: 'group', 'aria-roledescription': 'slide', 'data-slide': s.id });
    root.style.transformStyle = 'preserve-3d';
    root.style.willChange = 'transform';
    if (!this.reduced) root.style.transition = 'transform 500ms ease-out, opacity 500ms ease-out';
    const surface = el('div', 'absolute inset-0 overflow-hidden rounded-lg bg-white shadow-xl ring-1 ring-gray-200 dark:bg-gray-800 dark:ring-gray-700');
    const img = el('img', 'object-cover w-full h-full', { alt: '', width: '800', height: '500' });
    img.hidden = true;
    surface.append(img);
    const open = el('a', 'absolute inset-0 z-20 rounded-lg focus:outline-none focus:ring-4 focus:ring-inset focus:ring-primary-300 dark:focus:ring-primary-800', {
      href: `#/p/${s.id}`, 'aria-label': `Open ${s.title}`, 'data-cinerama-open': s.id,
    });
    root.append(surface, open);
    this.track.append(root);
    const sc = { root, surface, img, open };
    this.screens.set(index, sc);
    return sc;
  }

  private paintThumbs(): void {
    for (const [index, s] of this.screens) {
      const id = this.items[index]?.id;
      if (!id) continue;
      const src = this.thumbs[id];
      if (src) {
        if (s.img.getAttribute('src') !== src) s.img.src = src;
        s.img.hidden = false;
      } else {
        s.img.hidden = true;
        // outside the caller's reactive effect: the queue may store a cached picture at once
        queueMicrotask(() => { if (!this.closed && this.active) this.want(id); });
      }
    }
  }

  private paintCaption(): void {
    const s = this.items[this.index];
    this.caption.replaceChildren();
    if (!s) return;
    const n = this.items.length;
    const badges = el('div', 'flex flex-wrap items-center gap-2 mb-2');
    const wing = el('a', 'bg-primary-100 text-primary-800 text-xs font-medium px-2.5 py-0.5 rounded-md hover:underline dark:bg-primary-900 dark:text-primary-300', { href: `#/c/${s.wingKey}`, 'data-cinerama-wing': s.wingKey });
    wing.textContent = s.wing;
    const frac = el('span', 'inline-flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300', { 'data-cinerama-fraction': `${s.live}/${s.total}` });
    const bar = el('span', 'w-16 h-1.5 bg-gray-200 rounded-full dark:bg-gray-700', { role: 'img', 'aria-label': `${share(s.live, s.total)}% of the wing live` });
    const fill = el('span', 'block h-1.5 rounded-full bg-primary-700 dark:bg-primary-500');
    fill.style.width = `${share(s.live, s.total)}%`;
    bar.append(fill);
    const fracText = el('span');
    fracText.textContent = `${s.live}/${s.total} live`;
    frac.append(bar, fracText);
    const liveBadge = el('span', 'inline-flex items-center gap-1.5 bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-md dark:bg-green-900 dark:text-green-300', { 'data-cinerama-running': 'false' });
    liveBadge.innerHTML = '<span class="w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true"></span>';
    const liveText = el('span');
    liveText.textContent = 'Starting';
    liveBadge.append(liveText);
    badges.append(wing, frac, liveBadge);
    if (s.capability) {
      const cap = el('span', 'bg-gray-100 text-gray-800 text-xs font-medium px-2.5 py-0.5 rounded-md dark:bg-gray-700 dark:text-gray-300');
      cap.textContent = 'Also a Claude Code tool';
      badges.append(cap);
    }
    const title = el('h2', 'mb-1 text-lg font-bold text-gray-900 sm:text-xl dark:text-white');
    const titleLink = el('a', 'hover:underline focus:outline-none focus:ring-4 focus:ring-primary-300 rounded dark:focus:ring-primary-800', { href: `#/p/${s.id}`, 'data-cinerama-title': s.id });
    titleLink.textContent = s.title;
    title.append(titleLink);
    const summary = el('p', 'mb-3 text-sm text-gray-600 line-clamp-2 dark:text-gray-300');
    summary.textContent = s.summary;
    const stat = el('p', 'mb-3 font-mono text-xs text-gray-600 truncate min-h-4 dark:text-gray-300', { 'data-cinerama-stat': '' });
    const links = el('div', 'flex flex-wrap items-center gap-2', { 'data-cinerama-links': '' });
    const open = el('a', PRIMARY, { href: `#/p/${s.id}`, 'data-cinerama-link': 'plate' });
    open.textContent = 'Open the plate';
    const code = el('a', SECONDARY, { href: ideHref(s.id), 'data-cinerama-link': 'ide' });
    code.textContent = 'Code and docs';
    links.append(open, code);
    for (const t of s.tools) {
      const a = el('a', SECONDARY, { href: toolHref(t), 'data-cinerama-link': 'mcp', title: `Call the MCP tool ${t}` });
      a.textContent = s.tools.length > 1 ? `MCP: ${t}` : 'MCP tool';
      links.append(a);
    }
    if (!s.tools.length) {
      const none = el('span', 'text-xs text-gray-500 dark:text-gray-400', { 'data-cinerama-link': 'mcp-none' });
      none.textContent = NO_TOOL;
      links.append(none);
    }
    this.caption.append(badges, title, summary, stat, links);
    this.counter.textContent = `${this.index + 1} / ${n}`;
    if (!this.autoplay?.ticking) this.status.textContent = `${slideLabel(this.index, n)}: ${s.title}`;
  }

  private paintDots(): void {
    const n = this.items.length;
    this.dots.replaceChildren();
    this.dots.hidden = n > MAX_DOTS;
    if (n > MAX_DOTS) return;
    this.items.forEach((s, i) => {
      const b = el('button', 'flex items-center justify-center w-6 h-6 rounded-full focus:outline-none focus:ring-4 focus:ring-primary-300 dark:focus:ring-primary-800', {
        type: 'button', 'aria-label': `Show plate ${slideLabel(i, n)}: ${s.title}`, 'data-carousel-dot': '',
      });
      if (i === this.index) b.setAttribute('aria-current', 'true');
      b.innerHTML = `<span class="block w-2.5 h-2.5 rounded-full ${i === this.index ? 'bg-primary-700 dark:bg-primary-400' : 'bg-gray-300 dark:bg-gray-600'}"></span>`;
      b.addEventListener('click', () => { this.go(i); this.autoplay?.resume(); });
      this.dots.append(b);
    });
  }

  private paintMax(): void {
    this.maxBtn.setAttribute('aria-pressed', String(this.maximised));
    this.maxBtn.setAttribute('aria-label', this.maximised ? 'Leave the full view (Escape)' : 'Fill the screen');
    this.maxBtn.innerHTML = this.maximised ? SHRINK : EXPAND;
  }

  private paintPlay(): void {
    if (!this.playBtn || !this.autoplay) return;
    const on = this.autoplay.playing;
    this.playBtn.setAttribute('aria-label', on ? 'Pause the carousel' : 'Play the carousel');
    this.playBtn.innerHTML = `${on ? PAUSE : PLAY}<span>${on ? 'Pause' : 'Play'}</span>`;
  }

  private paintLive(running: boolean): void {
    const b = this.caption.querySelector<HTMLElement>('[data-cinerama-running]');
    if (!b) return;
    b.dataset.cineramaRunning = String(running);
    const t = b.lastElementChild;
    if (t) t.textContent = running ? 'Live' : 'Paused';
  }

  /** The centre's plate starts once the strip rests on it; a pending start is replaced. */
  private scheduleLive(): void {
    window.clearTimeout(this.settle);
    this.liveToken++;
    this.stopLive();
    const token = this.liveToken;
    this.settle = window.setTimeout(() => { void this.startLive(token); }, SETTLE_MS);
  }

  private async startLive(token: number): Promise<void> {
    const s = this.items[this.index];
    const screen = this.screens.get(this.index);
    if (!s || !screen || this.closed || !this.active) return;
    const [plate, { Stage }] = await Promise.all([this.deps.load(s.id), import('../core/stage')]);
    if (token !== this.liveToken || !plate || this.closed || !this.active || !screen.root.isConnected) return;
    const host = el('div', 'absolute inset-0', { 'data-cinerama-live': s.id });
    screen.surface.append(host);
    const stage = new Stage(host, () => {
      // the host was resized (the full view, a new width): mount again at its size
      if (token === this.liveToken) this.scheduleLive();
    });
    this.live = { stage, host, id: s.id };
    stage.mount(plate, {
      params: defaults(plate), seed: this.deps.seed(s.id), theme: this.theme, paused: this.deps.paused,
      fit: true, density: 1, interactive: false,
      onStats: (rows: Stat[]) => {
        const out = this.caption.querySelector('[data-cinerama-stat]');
        if (out && token === this.liveToken) out.textContent = rows[0] ? `${rows[0].label}: ${rows[0].value}` : '';
      },
      onLoopChange: (running) => {
        if (token !== this.liveToken) return;
        host.dataset.running = String(running);
        this.paintLive(running);
      },
    });
  }

  private stopLive(): void {
    if (!this.live) return;
    this.live.stage.destroy();
    this.live.host.remove();
    this.live = null;
  }
}
