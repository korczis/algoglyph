// pathfinding-compare: the experiment and the capability algoglyph.pathfinding.compare as the
// browser runs them. References come from outside the code under test: the native build's
// committed outputs (crates/algoglyph-kernels/fixtures/pathfinding), a breadth-first search
// written here, and the collection's existing TypeScript search (pathfinding-terrain), which the
// Rust kernel replaces for this experiment and is compared with on generated maps.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import { PACING } from '../../../src/core/pace';
import type { Outcome, Params, PlateCode, PlateContext, Stat } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { compare, CONTRACT_VERSION, respond, type CompareResult } from '../plate/engine';
import { outcome, QUESTIONS } from '../plate/explain';
import plate, { contrast, headerScale, legible, STACK_BELOW } from '../plate/plate';
import { FRONTIER, PROCESSED, Replay } from '../plate/replay';
import { HEIGHT, request, START, WIDTH, type Cell, type CompareRequest } from '../plate/scenario';
import { Search } from '../../pathfinding-terrain/plate/search';
// @ts-expect-error -- plain ESM shared with the node tooling
import { CAPABILITIES_SCHEMA, checkCapabilities, loadCatalogue, readCapabilities } from '../../../scripts/lib/catalogue.mjs';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

const FIX = 'crates/algoglyph-kernels/fixtures/pathfinding';
const reference = JSON.parse(readFileSync(`${FIX}/reference.json`, 'utf8')) as CompareRequest;
const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));

function ok(env: ReturnType<typeof compare>): CompareResult {
  if (!env.ok) throw new Error(`refused: ${env.error.code} ${env.error.message}`);
  return env.result;
}

/** BFS distance without a priority queue: the optimum when every move costs 1. */
function bfs(req: CompareRequest): number | null {
  const { width: w, height: h } = req.grid;
  const wall = new Set(req.grid.walls.map(([x, y]) => y * w + x));
  const d = new Array<number>(w * h).fill(-1);
  const s = req.start[1] * w + req.start[0];
  d[s] = 0;
  const q = [s];
  for (let k = 0; k < q.length; k++) {
    const i = q[k];
    const x = i % w;
    const y = Math.floor(i / w);
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || wall.has(ny * w + nx) || d[ny * w + nx] >= 0) continue;
      d[ny * w + nx] = d[i] + 1;
      q.push(ny * w + nx);
    }
  }
  const g = d[req.goal[1] * w + req.goal[0]];
  return g < 0 ? null : g;
}

function generated(seed: number): CompareRequest {
  const rnd = mulberry32(seed);
  const w = 2 + Math.floor(rnd() * 20);
  const h = 2 + Math.floor(rnd() * 20);
  const start: Cell = [Math.floor(rnd() * w), Math.floor(rnd() * h)];
  const goal: Cell = [Math.floor(rnd() * w), Math.floor(rnd() * h)];
  const density = rnd() * 0.4;
  const walls: Cell[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rnd() < density && !(x === start[0] && y === start[1]) && !(x === goal[0] && y === goal[1])) walls.push([x, y]);
  }
  return { contract_version: 1, grid: { width: w, height: h, walls }, start, goal, heuristic: 'manhattan', detail: 'summary' };
}

function defaults(p: PlateCode): Params {
  return Object.fromEntries(p.params.map((d) => [d.key, d.value]));
}

interface Harness { sim: ReturnType<PlateCode['create']>; rows: () => Stat[]; told: (Outcome | null)[] }

function mount(params: Params = {}, width = 1200): Harness {
  let last: Stat[] = [];
  const told: (Outcome | null)[] = [];
  const all = { ...defaults(plate), ...params };
  const ground = GROUNDS.dark;
  const ctx: PlateContext = {
    width, height: Math.round(width / (plate.aspectAt?.(width) ?? plate.aspect)), params: all, seed: 4242,
    rnd: mulberry32(4242), theme: 'dark', bg: ground.bg, fg: ground.fg, thumbnail: false,
    palette: () => lookupPalette('ember'), stats: (r) => { last = r; }, chart() {},
    outcome: (o) => { told.push(o); },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return { sim, rows: () => last, told };
}

const readout = (rows: Stat[], label: string) => rows.find((r) => r.label === label)?.value;

function finish(h: Harness): void {
  for (let f = 0; f < 20000 && !h.sim.pace!().done; f++) h.sim.draw();
  h.sim.draw();
}

describe('pathfinding-compare: the wasm kernel is the native one', () => {
  it('reproduces the native outputs of the reference scenario byte for byte', () => {
    for (const detail of ['summary', 'trace'] as const) {
      const want = readFileSync(`${FIX}/reference.${detail}.json`, 'utf8').trim();
      expect(respond(JSON.stringify({ ...reference, detail }))).toBe(want);
    }
    expect(CONTRACT_VERSION).toBe(manifest.capabilities[0].contract_version);
  });

  it('refuses invalid input with the same codes as every native client', () => {
    const refusal = (text: string) => {
      const env = JSON.parse(respond(text));
      expect(env.ok).toBe(false);
      return `${env.error.code}/${env.error.reason}`;
    };
    expect(refusal('not json')).toBe('invalid_input/malformed_request');
    expect(refusal(JSON.stringify({ ...reference, grid: { ...reference.grid, width: 65 } }))).toBe('limit_exceeded/grid_too_large');
    expect(refusal(JSON.stringify({ ...reference, start: [10, 0] }))).toBe('invalid_input/start_on_wall');
    expect(refusal(JSON.stringify({ ...reference, contract_version: 2 }))).toBe('unsupported_version/unsupported_version');
    // past the request cap the module gives no buffer and refuses the length, as natives do
    expect(refusal(' '.repeat(manifest.capabilities[0].limits.max_request_bytes + 1))).toBe('limit_exceeded/request_too_large');
    // a request of another version carrying a field this one lacks is unsupported, not malformed
    expect(refusal(JSON.stringify({ ...reference, contract_version: 2, diagonal: true }))).toBe('unsupported_version/unsupported_version');
  });

  it('every field the page reads is in the output schema the runtime derives', () => {
    const schema = manifest.capabilities[0].output_schema;
    expect(schema.required).toEqual(expect.arrayContaining(['dijkstra', 'astar', 'findings', 'heuristic', 'detail']));
    const run = schema.$defs.Run;
    expect(run.required).toEqual(expect.arrayContaining(['status', 'cost', 'path', 'processed', 'stale_skipped', 'pushed']));
    expect(Object.keys(run.properties)).toContain('trace');
    expect(Object.keys(schema.$defs.Findings.properties)).toEqual(
      expect.arrayContaining(['both_found', 'same_cost', 'fewer_processed', 'processed_difference']));
  });
});

describe('pathfinding-compare: optimal against BFS and against the collection\'s TypeScript search', () => {
  it('both searches return the BFS optimum on generated maps, and no path where BFS finds none', () => {
    let none = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const req = generated(seed);
      const want = bfs(req);
      for (const heuristic of ['manhattan', 'zero'] as const) {
        const r = ok(compare({ ...req, heuristic }));
        expect(r.dijkstra.cost, `seed ${seed} Dijkstra`).toBe(want);
        expect(r.astar.cost, `seed ${seed} A* ${heuristic}`).toBe(want);
        expect(r.astar.status).toBe(want === null ? 'no_path' : 'found');
      }
      if (want === null) none++;
    }
    expect(none, 'some generated maps have no path').toBeGreaterThan(10);
  });

  it('matches pathfinding-terrain\'s search on unit costs: the same cost, the processed count in its bound', () => {
    // the TypeScript step machine breaks ties by its heap's order, the kernel first in first out,
    // so their processed counts may differ among tied cells: both must lie in [#{f* < C*} + 1, #{f* <= C*}]
    for (let seed = 1; seed <= 200; seed++) {
      const req = generated(seed);
      const { width: w, height: h } = req.grid;
      const cost = new Float64Array(w * h).fill(1);
      for (const [x, y] of req.grid.walls) cost[y * w + x] = Infinity;
      for (const kind of ['dijkstra', 'astar'] as const) {
        const ts = new Search({ w, h, cost, minCost: 1 }, req.start[1] * w + req.start[0], req.goal[1] * w + req.goal[0], kind);
        ts.run();
        const r = ok(compare(req));
        const rust = kind === 'dijkstra' ? r.dijkstra : r.astar;
        expect(rust.cost, `seed ${seed} ${kind}`).toBe(ts.status === 'found' ? ts.path().length - 1 : null);
        if (ts.status !== 'found') expect(rust.processed, `seed ${seed} ${kind}: all reachable`).toBe(ts.expanded);
      }
    }
  });
});

describe('pathfinding-compare: the reference scenario', () => {
  it('is the plate\'s default map', () => {
    const d = defaults(plate);
    expect(request('wall', Number(d.gap), Number(d.goal), 'manhattan')).toEqual(reference);
  });

  it('has a verified answer to both questions: the same cost, A* fewer, h = 0 equal', () => {
    const r = ok(compare(reference));
    expect([r.dijkstra.cost, r.astar.cost, bfs(reference)]).toEqual([24, 24, 24]);
    expect([r.dijkstra.processed, r.astar.processed]).toEqual([219, 125]);
    expect(outcome(r).answers).toEqual({ length: 'same', fewer: 'astar' });
    const z = ok(compare({ ...reference, heuristic: 'zero' }));
    expect(z.astar.processed).toBe(z.dijkstra.processed);
    expect(outcome(z).answers.fewer).toBe('equal');
  });

  it('the variants a reader is led to change the answers: closed, on the line, pocket', () => {
    const closed = ok(compare(request('closed', 0, 6, 'manhattan')));
    expect(closed.dijkstra.cost).toBeNull();
    expect([closed.dijkstra.processed, closed.astar.processed]).toEqual([130, 130]);
    expect(outcome(closed).answers).toEqual({ length: 'none', fewer: 'equal' });
    const line = ok(compare(request('wall', 6, 6, 'manhattan')));
    expect([line.dijkstra.processed, line.astar.processed, line.astar.cost]).toEqual([187, 17, 16]);
    const pocket = ok(compare(request('pocket', 0, 6, 'manhattan')));
    expect(pocket.astar.cost).toBe(bfs(request('pocket', 0, 6, 'manhattan')));
    expect(pocket.astar.processed).toBeLessThan(pocket.dijkstra.processed);
  });
});

describe('pathfinding-compare: the replay', () => {
  it('moves by at most one processed cell a step and ends in the run\'s own counts', () => {
    const r = ok(compare({ ...reference, detail: 'trace' }));
    const rp = new Replay(r.astar, WIDTH, HEIGHT);
    expect(rp.frontier).toBe(1);
    let steps = 0;
    for (let before = rp.processed; rp.step(); before = rp.processed) {
      expect(rp.processed - before).toBeLessThanOrEqual(1);
      steps++;
    }
    expect(steps).toBe(Replay.length(r.astar, WIDTH, HEIGHT));
    expect(rp.processed).toBe(r.astar.processed);
    expect(rp.step(), 'a finished replay stays finished').toBe(false);
    expect(rp.processed).toBe(r.astar.processed);
    const processed = rp.state.reduce((n, s) => n + (s === PROCESSED ? 1 : 0), 0);
    const queued = rp.state.reduce((n, s) => n + (s === FRONTIER ? 1 : 0), 0);
    expect([processed, queued]).toEqual([rp.processed, rp.frontier]);
  });

  it('counts a stale entry apart, never as processed', () => {
    // the kernel's stale-entry map (src/pathfinding/tests.rs): one cell is queued twice
    const req: CompareRequest = {
      contract_version: 1, grid: { width: 5, height: 3, walls: [[1, 0], [0, 1], [1, 1], [3, 1], [1, 2]] },
      start: [4, 1], goal: [0, 0], heuristic: 'manhattan', detail: 'trace',
    };
    const r = ok(compare(req));
    const rp = new Replay(r.astar, 5, 3);
    while (rp.step()) { /* to the end */ }
    expect([rp.processed, rp.skipped, r.astar.pushed]).toEqual([8, 1, 9]);
  });
});

describe('pathfinding-compare: the plate', () => {
  it('starts with nothing processed, steps one processed cell per search, and tells its outcome once', () => {
    const h = mount();
    h.sim.draw();
    expect(readout(h.rows(), 'A*: processed cells')).toBe('0');
    expect(readout(h.rows(), 'A*: path cost')).toBe('searching…');
    h.sim.step!();
    h.sim.draw();
    expect(readout(h.rows(), 'Dijkstra: processed cells')).toBe('1');
    expect(readout(h.rows(), 'A*: processed cells')).toBe('1');
    // the draw after a step renders it without advancing again
    expect(h.told).toEqual([]);
    finish(h);
    expect(readout(h.rows(), 'Dijkstra: path cost')).toBe('24 moves');
    expect(readout(h.rows(), 'A*: path cost')).toBe('24 moves');
    expect(readout(h.rows(), 'Dijkstra: processed cells')).toBe('219');
    expect(readout(h.rows(), 'A*: processed cells')).toBe('125');
    h.sim.draw();
    expect(h.told).toHaveLength(1);
    expect(h.told[0]!.answers).toEqual({ length: 'same', fewer: 'astar' });
  });

  it('Step pressed during play moves each search by one cell, even with a frame already scheduled', () => {
    const h = mount({ pace: PACING.pace.max });
    h.sim.draw();
    h.sim.draw();
    const before = Number(readout(h.rows(), 'A*: processed cells'));
    // the stage: noLoop, sim.step(), redraw(); then the frame p5 had scheduled still draws
    h.sim.step!();
    h.sim.draw();
    h.sim.draw();
    expect(Number(readout(h.rows(), 'A*: processed cells'))).toBe(before + 1);
    expect(Number(readout(h.rows(), 'Dijkstra: processed cells'))).toBe(before + 1);
  });

  it('skipped to its end, a run shows and tells what its replay would have', () => {
    const played = mount();
    finish(played);
    const h = mount();
    h.sim.draw();
    h.sim.step!();
    h.sim.finish!();
    h.sim.draw();
    expect(h.told).toEqual(played.told);
    expect(readout(h.rows(), 'Dijkstra: processed cells')).toBe('219');
    expect(readout(h.rows(), 'A*: processed cells')).toBe('125');
    // nothing left to do: finishing again changes nothing and tells nothing
    h.sim.finish!();
    h.sim.draw();
    expect(h.told).toHaveLength(1);
  });

  it('keeps the mark of the queue at least 3:1 off its ground, whatever the palette gives', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    const paper: [number, number, number] = [246, 242, 233];
    const ink: [number, number, number] = [17, 17, 17];
    const pale: [number, number, number] = [252, 240, 178];
    expect(contrast(pale, paper)).toBeLessThan(1.5);
    expect(contrast(legible(pale, paper, ink), paper)).toBeGreaterThanOrEqual(3);
    // a colour that already stands out is left alone, and one that never can becomes the ink
    expect(legible(pale, ink, paper)).toEqual(pale);
    expect(legible([120, 120, 120], [120, 120, 120], [130, 130, 130])).toEqual([130, 130, 130]);
  });

  it('a search that finished keeps its final state while the other runs on', () => {
    const h = mount();
    for (let k = 0; k < 125; k++) h.sim.step!();
    h.sim.draw();
    expect(readout(h.rows(), 'A*: path cost')).toBe('24 moves');
    expect(readout(h.rows(), 'Dijkstra: path cost')).toBe('searching…');
    for (let k = 0; k < 10; k++) h.sim.step!();
    h.sim.draw();
    expect(readout(h.rows(), 'A*: processed cells')).toBe('125');
    expect(readout(h.rows(), 'Dijkstra: processed cells')).toBe('135');
  });

  it('shows no path as no path, never as a path of length 0', () => {
    const h = mount({ map: 'closed' });
    finish(h);
    expect(readout(h.rows(), 'A*: path cost')).toBe('no path');
    expect(readout(h.rows(), 'Dijkstra: path cost')).toBe('no path');
    expect(h.told[0]!.answers.length).toBe('none');
    expect(h.told[0]!.lines.join(' ')).toMatch(/rule out every cell/);
  });

  it('explains h = 0 by the priority and the shared tie rule, and never claims a general guarantee', () => {
    const h = mount({ heuristic: 'zero' });
    finish(h);
    const text = h.told[0]!.lines.join(' ');
    expect(text).toMatch(/g \+ h is just g/);
    expect(text).toMatch(/same order/);
    for (const params of [{}, { map: 'closed' }, { heuristic: 'zero' }, { gap: 6 }] as Params[]) {
      const m = mount(params);
      finish(m);
      const lines = m.told[0]!.lines.join(' ');
      expect(lines).toMatch(/This is one map/);
      expect(lines).not.toMatch(/always processes fewer|always faster/i);
    }
  });

  it('calls a run in which Dijkstra processed fewer a fault, since the proof rules it out', () => {
    const r = ok(compare(reference));
    const swapped = { ...r, dijkstra: r.astar, astar: r.dijkstra, findings: { ...r.findings, fewer_processed: 'dijkstra' as const } };
    expect(outcome(swapped).lines.join(' ')).toMatch(/Dijkstra processed 94 fewer cells here .* rules that out, so this result is a fault/);
    expect(outcome(r).lines.join(' ')).toMatch(/one move never lowers its estimate by more than/);
  });

  it('every question has the measured answer among its options', () => {
    for (const params of [{}, { map: 'closed' }, { heuristic: 'zero' }, { map: 'open' }, { map: 'pocket' }] as Params[]) {
      const m = mount(params);
      finish(m);
      for (const q of QUESTIONS) {
        expect(q.options.map((o) => o.value)).toContain(m.told[0]!.answers[q.id]);
      }
    }
  });

  it('stacks the grids on a narrow canvas and lasts within the pacing window at its defaults', () => {
    expect(plate.aspectAt!(STACK_BELOW - 1)).toBeLessThan(1);
    expect(plate.aspectAt!(STACK_BELOW)).toBeGreaterThan(1);
    const h = mount({}, 390);
    let frames = 0;
    while (!h.sim.pace!().done && frames < 100000) { h.sim.draw(); frames++; }
    const seconds = frames / PACING.fps;
    const [lo, hi] = PACING.kinds.replay.run_s;
    expect(seconds).toBeGreaterThanOrEqual(lo);
    expect(seconds).toBeLessThanOrEqual(hi);
  });

  it('shrinks a panel\'s title and counter together until they share the line', () => {
    expect(headerScale(100, 80, 20, 400)).toBe(1);
    const k = headerScale(200, 150, 20, 300);
    expect((200 + 150) * k + 20 * 0.5 * k).toBeLessThanOrEqual(300 + 1e-9);
    expect(headerScale(2000, 2000, 20, 100)).toBe(0.5);
  });

  it('starts from the fixed start cell for every map', () => {
    for (const kind of ['wall', 'open', 'closed', 'pocket'] as const) {
      expect(request(kind, 2, 6, 'manhattan').start).toEqual(START);
    }
  });
});

describe('pathfinding-compare: the catalogue and the manifest name each other', () => {
  type E = { id: string; file: string; capability: string | null; also_calls?: string[] };
  const entry: E = { id: 'pathfinding-compare', file: 'algorithms/pathfinding-compare/README.md', capability: 'algoglyph.pathfinding.compare' };
  const listing = (catalogue: string[]) => new Map([['algoglyph.pathfinding.compare', { id: 'algoglyph.pathfinding.compare', contract_version: 1, catalogue }]]);
  const check = (entries: E[], caps: Map<string, unknown>) => { const errors: string[] = []; checkCapabilities(entries, caps, errors); return errors; };

  it('the real catalogue and manifest pass, and the model carries the capability', () => {
    const { errors, model } = loadCatalogue(process.cwd()) as { errors: string[]; model: { capabilities: { id: string }[]; entries: E[] } };
    expect(errors).toEqual([]);
    expect(model.capabilities.map((c) => c.id)).toContain('algoglyph.pathfinding.compare');
    expect(model.entries.find((e) => e.id === 'pathfinding-compare')?.capability).toBe('algoglyph.pathfinding.compare');
  });

  it('refuses each side alone', () => {
    expect(check([entry], listing(['pathfinding-compare']))).toEqual([]);
    expect(check([entry], new Map())).toEqual([expect.stringMatching(/is not in public\/capabilities.json/)]);
    expect(check([entry], listing([]))).toEqual([expect.stringMatching(/does not list pathfinding-compare/)]);
    expect(check([{ ...entry, capability: null }], listing(['pathfinding-compare'])))
      .toEqual([expect.stringMatching(/whose entry does not name it/)]);
  });

  it('holds the other capabilities a plate calls to the same rule', () => {
    const both = (second: string[]) => new Map([...listing(['pathfinding-compare']), ['algoglyph.second', { id: 'algoglyph.second', contract_version: 1, catalogue: second }]]);
    const calls = { ...entry, also_calls: ['algoglyph.second'] };
    expect(check([calls], both(['pathfinding-compare']))).toEqual([]);
    expect(check([calls], both([]))).toEqual([expect.stringMatching(/does not list pathfinding-compare under algoglyph.second/)]);
    expect(check([entry], both(['pathfinding-compare']))).toEqual([expect.stringMatching(/algoglyph.second lists pathfinding-compare/)]);
    expect(check([{ ...calls, capability: null }], both(['pathfinding-compare']))[0]).toMatch(/needs a capability to stand beside/);
  });

  it('refuses a missing, malformed or foreign manifest by name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'algoglyph-caps-'));
    const file = join(dir, 'capabilities.json');
    const read = (text: string | null, needed = true) => {
      const errors: string[] = [];
      if (text !== null) writeFileSync(file, text); else rmSync(file, { force: true });
      return { map: readCapabilities(file, errors, needed), errors };
    };
    try {
      expect(read(null).errors).toEqual([expect.stringMatching(/missing; run `just capabilities`/)]);
      expect(read(null, false).errors).toEqual([]);
      expect(read('{').errors).toEqual([expect.stringMatching(/not JSON/)]);
      expect(read('{"schema":"other/v0"}').errors).toEqual([expect.stringMatching(/schema other\/v0 is not/)]);
      expect(read(JSON.stringify({ schema: CAPABILITIES_SCHEMA, capabilities: [{ id: 'x' }] })).errors)
        .toEqual([expect.stringMatching(/without an id and an integer contract_version/)]);
      const ok = read(JSON.stringify({ schema: CAPABILITIES_SCHEMA, capabilities: [{ id: 'x', contract_version: 1 }] }));
      expect([ok.errors, [...ok.map.keys()]]).toEqual([[], ['x']]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
