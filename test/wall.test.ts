// The running wall (src/core/wall.ts): never more than MAX_RUNNING cards run, also when a card
// leaves the view while its plate is still loading. The stage and the observer are stand-ins; the
// browser gate runs the real ones (scripts/audit-ui.mjs, "cards ran at once").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Plate } from '../src/core/plate';

const stages: { live: boolean; mounted: number; lost: () => void }[] = [];
vi.mock('../src/core/stage', () => ({
  Stage: class {
    live = true;
    mounted = 0;
    constructor(_host: unknown, readonly lost: () => void) { stages.push(this); }
    mount(_plate: unknown, o: { onStats: (rows: unknown[]) => void; onLoopChange: () => void }): void {
      this.mounted++;
      o.onStats([{ label: 'step', value: 1 }]);
      o.onStats([]);
      o.onLoopChange();
    }
    destroy(): void { this.live = false; }
  },
}));
const { MAX_RUNNING, Wall } = await import('../src/core/wall');

type Seen = { target: unknown; isIntersecting: boolean }[];
let see: (seen: Seen) => void;
beforeEach(() => {
  stages.length = 0;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(f: (seen: Seen) => void) { see = f; }
    observe(): void {}
    disconnect(): void {}
  });
});
afterEach(() => vi.unstubAllGlobals());

const host = (id: string) => ({ dataset: { live: id }, isConnected: true }) as unknown as HTMLElement;
const settle = () => new Promise((r) => setTimeout(r, 0));

/** A wall of n cards whose plates load only when `arrive` is called. */
function wallOf(n: number) {
  const hosts = Array.from({ length: n }, (_, k) => host(`p${k}`));
  const waiting = new Map<string, ((p: Plate | null) => void)[]>();
  const stats: [string, string | null][] = [];
  const wall = new Wall({
    load: (id) => new Promise((r) => { waiting.set(id, [...(waiting.get(id) ?? []), r]); }),
    seed: () => 1, theme: () => 'dark' as never, paused: false, onStat: (id, text) => { stats.push([id, text]); },
  });
  wall.observe(hosts);
  const move = (ids: number[], isIntersecting: boolean) => see(ids.map((k) => ({ target: hosts[k], isIntersecting })));
  const arrive = async (ids: number[], plate: Plate | null = { params: [] } as unknown as Plate) => {
    for (const k of ids) { waiting.get(`p${k}`)?.forEach((r) => r(plate)); waiting.delete(`p${k}`); }
    await settle();
  };
  return { wall, hosts, stats, move, arrive, waiting };
}
const upTo = (n: number, from = 0) => Array.from({ length: n - from }, (_, k) => k + from);

describe('the running wall', () => {
  it('does not start a card that left while its plate was loading', async () => {
    const w = wallOf(MAX_RUNNING + 1);
    w.move(upTo(MAX_RUNNING + 1), true);
    await w.arrive(upTo(MAX_RUNNING, 1)); // the first card is still loading
    expect(w.wall.running).toHaveLength(MAX_RUNNING - 1);
    w.move([0], false); // it leaves, and the last card takes its place
    await w.arrive([MAX_RUNNING]);
    expect(w.wall.running).toHaveLength(MAX_RUNNING);
    await w.arrive([0]); // its plate comes too late
    expect(w.wall.running).toHaveLength(MAX_RUNNING);
    expect(w.wall.running).not.toContain('p0');
  });

  it('starts a card that left and came back once, whichever load ends first', async () => {
    const w = wallOf(1);
    w.move([0], true);
    w.move([0], false);
    w.move([0], true);
    await w.arrive([0]);
    expect(w.wall.running).toEqual(['p0']);
    expect(stages.filter((s) => s.live)).toHaveLength(1);
  });

  it('runs the first cards near the view and frees each that leaves', async () => {
    const w = wallOf(MAX_RUNNING + 3);
    see([{ target: { dataset: {} }, isIntersecting: true }]); // a card without an id is not one of its own
    w.move(upTo(MAX_RUNNING + 3), true);
    await w.arrive(upTo(MAX_RUNNING + 3));
    expect(w.wall.running).toEqual(upTo(MAX_RUNNING).map((k) => `p${k}`));
    w.move([0, 1], false);
    await w.arrive(upTo(MAX_RUNNING + 3));
    expect(w.wall.running).toHaveLength(MAX_RUNNING);
    expect(w.wall.running).not.toContain('p0');
    expect(w.stats).toContainEqual(['p5', 'step: 1']);
    expect(w.stats).toContainEqual(['p0', null]);
  });

  it('leaves a card without a plate still, and tries again after a restart', async () => {
    const w = wallOf(1);
    w.move([0], true);
    await w.arrive([0], null);
    expect(w.wall.running).toEqual([]);
    w.wall.restart();
    await w.arrive([0]);
    expect(w.wall.running).toEqual(['p0']);
  });

  it('starts a card again when its stage is lost, and stops every card on close', async () => {
    const w = wallOf(2);
    w.move([0, 1], true);
    await w.arrive([0, 1]);
    stages[0].lost();
    await w.arrive([0]);
    expect(w.wall.running).toHaveLength(2);
    w.wall.observe([w.hosts[1], host('')]); // the first card is gone from the page
    expect(w.wall.running).toEqual(['p1']);
    w.wall.close();
    expect(w.wall.running).toEqual([]);
    expect(stages.every((s) => !s.live)).toBe(true);
  });
});
