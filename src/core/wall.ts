// The running wall: a facet's cards each run their plate live (#/<facet>?view=running). A card
// mounts its own stage when it comes near the viewport and is destroyed when it leaves, so the
// WebGL contexts and the main thread hold only what is on screen, never more than MAX_RUNNING
// (a browser keeps about sixteen WebGL contexts and drops the oldest past that). The stage
// pauses a card scrolled just out of view; the wall frees it once it is well away.
import { defaults, type Plate, type Stat, type Theme } from './plate';
import { Stage } from './stage';

/** Cards running at once; the next card waits for one to leave. */
export const MAX_RUNNING = 12;

export interface WallDeps {
  load(id: string): Promise<Plate | null>;
  seed(id: string): number;
  theme(): Theme;
  /** Mounted paused (reduced motion): each card shows its first frame. */
  paused: boolean;
  /** The first readout of a running card, as "label: value"; null when it stops. */
  onStat(id: string, text: string | null): void;
}

interface Card { host: HTMLElement; stage: Stage | null; token: number }

export class Wall {
  private readonly cards = new Map<string, Card>();
  /** Cards near the viewport, in the order they arrived: the first ones run. */
  private near: string[] = [];
  private readonly observer: IntersectionObserver;
  private token = 0;

  constructor(private readonly deps: WallDeps) {
    this.observer = new IntersectionObserver((seen) => {
      for (const s of seen) {
        const id = (s.target as HTMLElement).dataset.live;
        if (!id) continue;
        this.near = this.near.filter((x) => x !== id);
        if (s.isIntersecting) this.near.push(id);
      }
      this.sync();
    }, { rootMargin: '300px' });
  }

  /** The ids running now (read by the browser gate). */
  get running(): string[] {
    return [...this.cards].filter(([, c]) => c.stage).map(([id]) => id);
  }

  /** Watch the cards on the page now; cards gone from it stop. */
  observe(hosts: HTMLElement[]): void {
    this.observer.disconnect();
    const byId = new Map(hosts.map((h) => [h.dataset.live ?? '', h]));
    for (const [id, c] of this.cards) if (byId.get(id) !== c.host) this.stop(id);
    this.near = this.near.filter((id) => byId.has(id));
    for (const [id, host] of byId) {
      if (!id) continue;
      if (!this.cards.has(id)) this.cards.set(id, { host, stage: null, token: 0 });
      this.observer.observe(host);
    }
    this.sync();
  }

  /** Remount every running card (a theme change). */
  restart(): void {
    for (const id of [...this.cards.keys()]) this.stop(id, true);
    this.sync();
  }

  close(): void {
    this.observer.disconnect();
    for (const id of [...this.cards.keys()]) this.stop(id);
    this.cards.clear();
    this.near = [];
    this.token++;
  }

  /** The first cards near the viewport run; any other stops, one whose plate is still loading too. */
  private sync(): void {
    const want = new Set(this.near.slice(0, MAX_RUNNING));
    for (const [id, c] of this.cards) if ((c.stage || c.token) && !want.has(id)) this.stop(id, true);
    for (const id of want) void this.start(id);
  }

  private async start(id: string): Promise<void> {
    const c = this.cards.get(id);
    if (!c || c.stage || c.token) return;
    const token = ++this.token;
    c.token = token;
    const plate = await this.deps.load(id);
    if (c.token !== token || !plate || !c.host.isConnected) { if (c.token === token) c.token = 0; return; }
    const stage = new Stage(c.host, () => { this.stop(id, true); this.sync(); });
    c.stage = stage;
    c.token = 0;
    stage.mount(plate, {
      params: defaults(plate), seed: this.deps.seed(id), theme: this.deps.theme(), paused: this.deps.paused,
      fit: true, density: 1, interactive: false,
      onStats: (rows: Stat[]) => this.deps.onStat(id, rows[0] ? `${rows[0].label}: ${rows[0].value}` : null),
      onLoopChange: () => {},
    });
  }

  /** Destroy a card's stage; `keep` leaves the card watched so it can start again. */
  private stop(id: string, keep = false): void {
    const c = this.cards.get(id);
    if (!c) return;
    c.token = 0;
    c.stage?.destroy();
    c.stage = null;
    this.deps.onStat(id, null);
    if (!keep) this.cards.delete(id);
  }
}
