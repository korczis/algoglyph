// What the home page's cinerama (src/ui/cinerama.ts, index.html data-cinerama="landing") and each
// wing's header (data-cinerama="node") show, derived from the catalogue: one live plate per wing on
// the landing, every live plate of a node on its page; each screen carries its wing's live/total
// fraction from the catalogue model and the MCP tools that cover the plate (virtual:code-docs).
// Nothing is listed by hand and nothing is a stock picture: the centre screen runs the plate's own
// code, the side screens are its thumbnails (src/core/thumbs.ts).

/** How long a slide stays before the next one, while the landing's cinerama plays. */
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

/** What a slide needs from a taxonomy node: its key, title and counts (the catalogue model). */
export interface SlideWing {
  key: string;
  title: string;
  live: number;
  planned: number;
}

export interface Slide {
  id: string;
  title: string;
  summary: string;
  /** The wing's title, shown as the slide's badge. */
  wing: string;
  /** The wing's key: the badge links to #/c/<wingKey>. */
  wingKey: string;
  /** The wing's live entries and all its entries, from the catalogue model. */
  live: number;
  total: number;
  /** The capability the plate computes with: the same tool runs in Claude Code. */
  capability: string | null;
  /** The MCP tools that cover the plate (virtual:code-docs); empty when none does yet. */
  tools: string[];
}

const slide = (e: SlideEntry, w: SlideWing, tools: Record<string, string[]>): Slide => ({
  id: e.id, title: e.title, summary: e.summary, wing: w.title, wingKey: w.key,
  live: w.live, total: w.live + w.planned, capability: e.capability, tools: tools[e.id] ?? [],
});

/**
 * One live plate per wing, in the wings' order. A wing's plate is the first of its live entries
 * that computes with a capability (so the slide can say it also runs in Claude Code), else its
 * first live entry; a wing with nothing live has no slide.
 */
export function showcase(entries: SlideEntry[], wings: SlideWing[], tools: Record<string, string[]> = {}): Slide[] {
  const slides: Slide[] = [];
  for (const w of wings) {
    const live = entries.filter((e) => e.status === 'live' && e.path[0] === w.key);
    const e = live.find((x) => x.capability) ?? live[0];
    if (e) slides.push(slide(e, w, tools));
  }
  return slides;
}

/**
 * Every live plate under a node (a wing or a shelf), in catalogue order, each badged with the
 * node: a wing page's header strip. `entries` are the node's entries (catalogue `under`).
 */
export function nodeStrip(entries: SlideEntry[], node: SlideWing, tools: Record<string, string[]> = {}): Slide[] {
  return entries.filter((e) => e.status === 'live').map((e) => slide(e, node, tools));
}

/** A fraction's share in whole percent, for the progress bar: 0 for an empty wing. */
export function share(live: number, total: number): number {
  return total > 0 ? Math.round((100 * live) / total) : 0;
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
