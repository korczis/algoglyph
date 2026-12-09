// The home page's carousel (index.html, data-carousel-landing): which plates it shows and how it
// moves. The slides are derived from the catalogue, one live plate per wing, each rendered in the
// reader's browser from the plate's own code (src/core/thumbs.ts); nothing is a stock picture.
// The markup is adapted from the Pro carousel (indicators, previous/next controls) and is driven
// by Alpine, because its slides exist only after Alpine renders the home page.

/** How long a slide stays before the next one, while the carousel plays. */
export const SLIDE_MS = 6000;

/** What a slide needs from a catalogue entry. */
export interface SlideEntry {
  id: string;
  title: string;
  summary: string;
  status: 'live' | 'planned';
  path: string[];
  capability: string | null;
}

export interface Slide {
  id: string;
  title: string;
  summary: string;
  /** The wing's title, shown as the slide's badge. */
  wing: string;
  /** The capability the plate computes with: the same tool runs in Claude Code. */
  capability: string | null;
}

/**
 * One live plate per wing, in the wings' order. A wing's plate is the first of its live entries
 * that computes with a capability (so the slide can say it also runs in Claude Code), else its
 * first live entry; a wing with nothing live has no slide.
 */
export function showcase(entries: SlideEntry[], wings: { key: string; title: string }[]): Slide[] {
  const slides: Slide[] = [];
  for (const w of wings) {
    const live = entries.filter((e) => e.status === 'live' && e.path[0] === w.key);
    const e = live.find((x) => x.capability) ?? live[0];
    if (e) slides.push({ id: e.id, title: e.title, summary: e.summary, wing: w.title, capability: e.capability });
  }
  return slides;
}

/** The index `d` steps from `i` among `n` slides, wrapping at both ends. */
export function wrap(i: number, d: number, n: number): number {
  if (n <= 0) return 0;
  return (((i + d) % n) + n) % n;
}

/** A slide's accessible name: "3 of 8". */
export function slideLabel(i: number, n: number): string {
  return `${i + 1} of ${n}`;
}

/** The slides to render ahead of the reader: the current one and its two neighbours. */
export function nearby(i: number, n: number): number[] {
  if (n <= 0) return [];
  return [...new Set([i, wrap(i, 1, n), wrap(i, -1, n)])];
}

type Timers = Pick<typeof globalThis, 'setInterval' | 'clearInterval'>;

/**
 * The carousel's clock: ticks every `ms` while playing. It never plays for a reader who asked
 * for reduced motion unless they press play themselves, and stops while the page is hidden or
 * the reader holds the pointer or focus on it (`hold`).
 */
export class Autoplay {
  private timer: ReturnType<typeof setInterval> | null = null;
  private held = false;
  playing: boolean;

  constructor(private tick: () => void, reducedMotion: boolean, private ms = SLIDE_MS,
    private timers: Timers = globalThis) {
    this.playing = !reducedMotion;
  }

  /** Start ticking if the carousel plays and nothing holds it. */
  resume(): void {
    this.stop();
    if (this.playing && !this.held) this.timer = this.timers.setInterval(() => this.tick(), this.ms);
  }

  stop(): void {
    if (this.timer !== null) this.timers.clearInterval(this.timer);
    this.timer = null;
  }

  /** The reader's play/pause button. */
  toggle(): boolean {
    this.playing = !this.playing;
    this.resume();
    return this.playing;
  }

  /** Pointer or focus on the carousel holds it; leaving releases it. */
  hold(on: boolean): void {
    this.held = on;
    this.resume();
  }

  get ticking(): boolean {
    return this.timer !== null;
  }
}
