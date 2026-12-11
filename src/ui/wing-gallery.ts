// The landing's wing gallery (ADR 0029): every wing is a card, all of them on the page at once.
// A card's picture is the plate's gallery thumbnail (src/core/thumbs.ts); the plate runs its own
// code, live, on the one card the reader points at, focuses or presses Run on, and on no other:
// nothing moves on its own, and under reduced motion the plate shows its first frame until the
// reader presses Run or Space. One card runs at a time (one stage, within the main-thread budget
// of config/budgets.yaml); leaving the card, or the gallery, destroys the stage.
//
// Keys on a card's picture (its link to the plate): arrows, Home and End move between the cards,
// Space runs or pauses that card only, "." steps it one frame, Enter opens the plate. The markup
// is index.html's; this module owns behaviour only, through delegated events on the grid.
import { defaults, type Plate, type Stat, type Theme } from '../core/plate';
import type { Stage } from '../core/stage';
import { moveCard } from '../landing/wings';

export interface WingGalleryDeps {
  load(id: string): Promise<Plate | null>;
  seed(id: string): number;
  theme(): Theme;
  /** Reduced motion: a card mounts paused, its first frame, until the reader runs it. */
  reducedMotion: boolean;
}

const PEEK = '[data-wing-peek]';

/** The gallery whose card runs now: one stage on the whole page (the hero's and the wings'). */
let running: WingGallery | null = null;

/** The columns of a grid: the cards that share the first card's row. */
export function columnsOf(tops: number[]): number {
  return Math.max(1, tops.filter((t) => Math.abs(t - (tops[0] ?? 0)) < 2).length);
}

export class WingGallery {
  private live: { stage: Stage; host: HTMLElement; peek: HTMLElement; paused: boolean } | null = null;
  private token = 0;
  private closed = false;
  private readonly onOver = (e: PointerEvent) => {
    const peek = (e.target as Element).closest<HTMLElement>(PEEK);
    if (peek && e.pointerType === 'mouse' && this.live?.peek !== peek) void this.start(peek, false);
  };
  private readonly onOut = (e: PointerEvent) => {
    const peek = (e.target as Element).closest<HTMLElement>(PEEK);
    if (peek && e.pointerType === 'mouse' && !peek.contains(e.relatedTarget as Node | null)
      && !peek.matches(':focus-within')) this.stop();
  };
  private readonly onFocusIn = (e: FocusEvent) => {
    const peek = (e.target as Element).closest<HTMLElement>(PEEK);
    if (peek && e.target === peek && this.live?.peek !== peek) void this.start(peek, false);
  };
  private readonly onFocusOut = (e: FocusEvent) => {
    const peek = (e.target as Element).closest<HTMLElement>(PEEK);
    if (peek && !peek.matches(':hover')) this.stop();
  };
  private readonly onClick = (e: MouseEvent) => {
    const run = (e.target as Element).closest<HTMLElement>('[data-wing-run]');
    const peek = run?.closest<HTMLElement>('[data-wing-card]')?.querySelector<HTMLElement>(PEEK);
    if (run && peek) this.toggle(peek);
  };
  private readonly onKey = (e: KeyboardEvent) => {
    const peek = (e.target as Element).closest<HTMLElement>(PEEK);
    if (!peek || e.target !== peek || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === ' ') { e.preventDefault(); this.toggle(peek); return; }
    if (e.key === '.') { e.preventDefault(); void this.step(peek); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const peeks = [...this.host.querySelectorAll<HTMLElement>(PEEK)];
    const cols = columnsOf(peeks.map((p) => p.closest<HTMLElement>('[data-wing-card]')?.offsetTop ?? 0));
    peeks[moveCard(peeks.indexOf(peek), e.key, cols, peeks.length)]?.focus();
  };

  constructor(private readonly host: HTMLElement, private readonly deps: WingGalleryDeps) {
    host.addEventListener('pointerover', this.onOver);
    host.addEventListener('pointerout', this.onOut);
    host.addEventListener('focusin', this.onFocusIn);
    host.addEventListener('focusout', this.onFocusOut);
    host.addEventListener('click', this.onClick);
    host.addEventListener('keydown', this.onKey);
  }

  /** The plate id running now, or '' (read by the browser gate through data-live). */
  get running(): string {
    return this.live?.peek.dataset.wingPeek ?? '';
  }

  /** Stop the running card, if any: the reader picked another plate for this gallery. */
  idle(): void {
    this.token++;
    this.stop();
  }

  /** The theme changed: the running card mounts again in it. */
  restart(): void {
    const l = this.live;
    if (l) void this.start(l.peek, !l.paused);
  }

  close(): void {
    this.closed = true;
    this.token++;
    this.stop();
    for (const [ev, fn] of [['pointerover', this.onOver], ['pointerout', this.onOut], ['focusin', this.onFocusIn],
      ['focusout', this.onFocusOut], ['click', this.onClick], ['keydown', this.onKey]] as const) {
      this.host.removeEventListener(ev, fn as EventListener);
    }
  }

  /** Run (or pause) the card's plate: the reader's own action, so it plays even under reduced motion. */
  private toggle(peek: HTMLElement): void {
    const l = this.live;
    if (l?.peek === peek) {
      l.paused = !l.paused;
      l.stage.setPaused(l.paused);
      this.paint(peek, l.paused ? 'paused' : 'running');
    } else void this.start(peek, true);
  }

  private async step(peek: HTMLElement): Promise<void> {
    if (this.live?.peek !== peek) await this.start(peek, false);
    const l = this.live;
    if (l?.peek !== peek) return;
    l.paused = true;
    l.stage.step();
    this.paint(peek, 'paused');
  }

  /** Mount the card's plate on its picture; `play` starts it moving (the reader pressed Run). */
  private async start(peek: HTMLElement, play: boolean): Promise<void> {
    const id = peek.dataset.wingPeek ?? '';
    const token = ++this.token;
    this.stop();
    if (running && running !== this) running.idle();
    running = this;
    const [plate, { Stage }] = await Promise.all([this.deps.load(id), import('../core/stage')]);
    const surface = peek.querySelector<HTMLElement>('[data-wing-surface]');
    if (token !== this.token || this.closed || !plate || !surface || !peek.isConnected) return;
    const host = document.createElement('div');
    host.className = 'absolute inset-0';
    host.dataset.wingLive = id;
    surface.append(host);
    const paused = !play && this.deps.reducedMotion;
    const stage = new Stage(host, () => { if (token === this.token) void this.start(peek, !this.live?.paused); });
    this.live = { stage, host, peek, paused };
    stage.mount(plate, {
      params: defaults(plate), seed: this.deps.seed(id), theme: this.deps.theme(), paused,
      fit: true, density: 1, interactive: false,
      onStats: (rows: Stat[]) => {
        const out = peek.closest('[data-wing-card]')?.querySelector('[data-wing-stat]');
        if (out && token === this.token) out.textContent = rows[0] ? `${rows[0].label}: ${rows[0].value}` : '';
      },
      onLoopChange: (running) => { if (token === this.token) this.paint(peek, running ? 'running' : 'paused'); },
    });
  }

  private stop(): void {
    const l = this.live;
    if (!l) return;
    this.live = null;
    if (running === this) running = null;
    l.stage.destroy();
    l.host.remove();
    this.paint(l.peek, '');
    const out = l.peek.closest('[data-wing-card]')?.querySelector('[data-wing-stat]');
    if (out) out.textContent = '';
  }

  /** The card's state, for its Run button and the browser gate: '' (a picture), 'running', 'paused'. */
  private paint(peek: HTMLElement, state: '' | 'running' | 'paused'): void {
    const card = peek.closest<HTMLElement>('[data-wing-card]');
    if (!card) return;
    card.dataset.live = state;
    const run = card.querySelector<HTMLElement>('[data-wing-run]');
    if (!run) return;
    const on = state === 'running';
    run.setAttribute('aria-pressed', String(on));
    const label = run.querySelector('[data-wing-run-label]');
    if (label) label.textContent = on ? 'Pause' : 'Run';
  }
}
