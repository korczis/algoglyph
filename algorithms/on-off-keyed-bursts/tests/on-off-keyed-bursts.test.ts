// on-off-keyed-bursts: the capability algoglyph.dsp.ook-bursts as the plate calls it (the lab
// module's tools/call, which the page runs in its capability worker; here the same module on the
// test's thread), and the plate that draws it. The truth is what the transmitter was told to key,
// written in the request, and the native build's committed output; never the receiver's own answer.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Chart, Params, PlateContext, Stat, Theme } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { CapabilityHost } from '../../../src/core/capability-host';
import {
  burstAt, decode, envelope, errors, keyed, mean, standing, TOOL, WorkerCall, worst,
  type Band, type BandRequest, type ReadBurst,
} from '../plate/engine';
import plate, { BAND, R, readouts, request } from '../plate/plate';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

// the page's capability worker, as the lab module answering on this thread; `broken` stands for a
// context with no worker (the call throws, as `new Worker` does under Node)
const lab = vi.hoisted(() => ({ broken: false, calls: 0 }));
vi.mock('../../../src/webmcp/index', async () => {
  const { readFileSync: read } = await import('node:fs');
  const { CapabilityHost: Host } = await import('../../../src/core/capability-host');
  const { instance } = await WebAssembly.instantiate(read('src/wasm/algoglyph_lab.wasm'), {});
  const host = new Host(instance.exports);
  return {
    workerHost: () => ({
      tools: async () => host.tools(),
      call: (name: string, args: unknown) => {
        if (lab.broken) throw new ReferenceError('Worker is not defined');
        lab.calls++;
        return Promise.resolve(host.call(name, args));
      },
    }),
  };
});

const FIX = 'crates/algoglyph-kernels/fixtures/dsp-ook-bursts';
const capability = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities
  .find((c: { id: string }) => c.id === 'algoglyph.dsp.ook-bursts');
const direct = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const ask = (q: unknown) => envelope<Band>(direct.call(TOOL, q));
/** Let the pending tools/call answers settle. */
const settle = () => new Promise((r) => setTimeout(r, 0));
const defaults: Params = Object.fromEntries(plate.params.map((d) => [d.key, d.value]));

/** The band of the plate with some controls moved, received. */
function run(params: Params = {}, seed = 7): { q: BandRequest; r: Band; b: ReadBurst | null; e: number[] | null } {
  const q = request({ ...defaults, ...params }, seed);
  const a = ask(q);
  if (!a.ok) throw new Error(a.error.message);
  const b = burstAt(a.result.bursts, BAND.hz, 75_000);
  return { q, r: a.result, b, e: b && errors(q.transmitters[0].runs_us, b.runs_us) };
}

/** A p5 that keeps what was written on it. */
function writing(texts: string[]): never {
  const stub = p5Stub() as object;
  return new Proxy(stub, { get: (t, k) => (k === 'text' ? (s: string) => { texts.push(s); } : Reflect.get(t, k)) }) as never;
}

function mount(params: Params = {}, opts: { theme?: Theme; thumbnail?: boolean; width?: number } = {}) {
  let rows: Stat[] = [];
  let chart: Chart | null = null;
  let texts: string[] = [];
  const theme = opts.theme ?? 'dark';
  const ctx: PlateContext = {
    width: opts.width ?? 800, height: 500, params: { ...defaults, ...params },
    seed: 7, rnd: mulberry32(7), theme, ...GROUNDS[theme], thumbnail: opts.thumbnail ?? false,
    palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart: (c) => { chart = c; },
  };
  const sim = plate.create(writing(texts), ctx);
  sim.setup();
  return {
    sim, params: ctx.params,
    read: (label: string) => rows.find((r) => r.label === label)?.value,
    chart: () => chart,
    drawn: () => texts.join(' | '),
    async frame() { sim.draw(); await settle(); texts.length = 0; sim.draw(); },
  };
}

afterEach(() => { lab.broken = false; });

describe('on-off-keyed-bursts: the worker answers as the native kernel', () => {
  it('reproduces the native output of the reference band', () => {
    const read = (f: string) => JSON.parse(readFileSync(`${FIX}/${f}.json`, 'utf8'));
    expect(ask(read('reference'))).toEqual(read('reference.result'));
    expect(capability.contract_version).toBe(1);
    expect(capability.catalogue).toEqual([plate.id]);
  }, 30000);

  it('reads only fields the derived schemas declare', () => {
    const s = capability.output_schema;
    expect(Object.keys(s.properties)).toEqual(expect.arrayContaining(['opened', 'bursts', 'watched']));
    expect(Object.keys(s.$defs.ReadBurst.properties)).toEqual(expect.arrayContaining(['at_s', 'hz', 'level_dbfs', 'snr_db', 'cut', 'runs_us']));
    expect(Object.keys(s.$defs.WatchedHz.properties)).toEqual(expect.arrayContaining(
      ['frame_us', 'level_dbfs', 'opens_dbfs', 'envelope_from_us', 'envelope_step_us', 'envelope_dbfs']));
    expect(Object.keys(capability.input_schema.properties)).toEqual(expect.arrayContaining(Object.keys(request(defaults, 1))));
  });

  it('turns a refusal into the error every native client gives', () => {
    const a = ask({ ...request(defaults, 7), opens_db: 5 });
    expect(a.ok).toBe(false);
    if (!a.ok) expect(`${a.error.code}/${a.error.reason}`).toBe('invalid_input/invalid_parameter');
  });
});

describe('on-off-keyed-bursts: what is keyed and what is read back', () => {
  it('keys a code as the notes say and reads it from lengths alone', () => {
    // 1 and 7 units to begin, 3:1 a one, 1:3 a zero, a last pulse: written out for 0b10000001
    expect(keyed(0x81, 100)).toEqual([100, 700, 300, 100, ...Array(6).fill([100, 300]).flat(), 300, 100, 100]);
    for (let c = 0; c < 256; c++) expect(decode(keyed(c, 350))).toBe(c);
    expect(decode([1, 2, 3])).toBeNull();
  });

  it('pairs runs only when their numbers agree, and measures them by hand', () => {
    expect(errors([100, 200], [100, 200, 100])).toBeNull();
    const e = errors([100, 200, 100], [104, 199, 94])!;
    expect(e).toEqual([4, -1, -6]);
    expect(worst(e)).toBe(6);
    expect(mean(e)).toBe(-1);
    expect(standing({ frame_us: 1, level_dbfs: [-10, -10, -40], opens_dbfs: [null, -20, -20], envelope_from_us: 0, envelope_step_us: 1, envelope_dbfs: [] })).toBe(1);
  });

  it('every setting of every slider is a request the kernel takes', () => {
    const ends = plate.params.flatMap((d) => (d.kind === 'range' ? [{ [d.key]: d.min }, { [d.key]: d.max }] : []));
    for (const p of [{}, ...ends]) expect(ask(request({ ...defaults, ...p }, 0)).ok, JSON.stringify(p)).toBe(true);
  }, 60000);
});

describe('on-off-keyed-bursts: the notes are true of the kernel', () => {
  it('the frame, the learning and the steps are as long as the notes say', () => {
    const w = run().r.watched;
    expect(w.frame_us).toBe(256);
    expect(w.envelope_step_us).toBe(5);
    expect(w.opens_dbfs.findIndex((v) => v !== null)).toBe(16);
  });

  it('the cut at half height leaves every run its length, over twenty seeds', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { e, b } = run({ over_db: 30 }, seed);
      expect(worst(e!), `seed ${seed}`).toBeLessThan(5);
      expect(Math.abs(mean(e!))).toBeLessThan(1);
      expect(decode(b!.runs_us)).toBe(178);
    }
  }, 60000);

  it('an edge is rounded, and lies where the carrier was switched when it crosses half its height', () => {
    const { q, r } = run({ over_db: 40 });
    const w = r.watched;
    const at = (us: number) => 10 ** (w.envelope_dbfs[Math.round((us - w.envelope_from_us) / w.envelope_step_us)] / 20) / 0.1;
    const edge = BAND.start_s * 1e6;
    expect(at(edge - 25)).toBeLessThan(0.1);
    expect(at(edge)).toBeGreaterThan(0.3);
    expect(at(edge)).toBeLessThan(0.7);
    expect(at(edge + 30)).toBeGreaterThan(0.9);
    expect(q.transmitters[0].level_dbfs).toBe(-20);
  });

  it('an opening set too low gives every place to noise, and the burst is followed off its frequency and misread', () => {
    const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
    const heard = (params: Params) => seeds.map((seed) => {
      const { r, b } = run(params, seed);
      return { opened: r.opened, off: b ? Math.abs(b.hz - BAND.hz) : Infinity, right: b !== null && decode(b.runs_us) === 178 };
    });
    const low = heard({ opens_db: 6 });
    expect(low.every((h) => h.opened === 8)).toBe(true);
    expect(low.filter((h) => h.right).length).toBeLessThan(seeds.length / 2);
    expect(low.filter((h) => h.off > 10_000).length).toBeGreaterThan(seeds.length / 4);
    // the same bands at the default opening: one place, on the carrier, read right
    expect(heard({}).every((h) => h.opened === 1 && h.off < 1000 && h.right)).toBe(true);
  }, 60000);

  it('an opening set too high hears nothing, though the envelope still shows the pulses', () => {
    const { r } = run({ opens_db: 40 });
    expect(r.opened).toBe(0);
    expect(standing(r.watched)).toBe(0);
    expect(Math.max(...r.watched.envelope_dbfs)).toBeGreaterThan(-22);
  });

  it('the opening hardly changes the lengths of a burst heard at both settings', () => {
    const apart = (params: Params, seed: number) => {
      const [a, b] = [13, 33].map((opens_db) => run({ ...params, opens_db }, seed).b!.runs_us);
      expect(a.length).toBe(b.length);
      return worst(errors(a, b)!);
    };
    const all = Array.from({ length: 20 }, (_, i) => apart({}, i + 1));
    expect(all.filter((v) => v < 0.15).length).toBeGreaterThanOrEqual(18);
    expect(Math.max(...all)).toBeLessThan(10);
    // not exactly: the received lengths of this one differ in their last digit
    expect(apart({ unit_us: 100 }, 7)).toBeCloseTo(0.1, 5);
  }, 60000);

  it('noise may open a place beside the strip, and its burst is drawn with no frame over the line', () => {
    const { q, r, b } = run({ over_db: -15, opens_db: 10, unit_us: 60, code: 178 }, 3);
    expect(standing(r.watched)).toBe(0);
    expect(r.opened).toBe(1);
    expect(Math.abs(b!.hz - BAND.hz)).toBeGreaterThan(19_500);
    expect(errors(q.transmitters[0].runs_us, b!.runs_us)).toBeNull();
  });

  it('a pulse as strong as all the noise together is read, with larger errors than by default', () => {
    let read = 0; let larger = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { b, e } = run({ over_db: 0 }, seed);
      if (b && decode(b.runs_us) === 178) read++;
      if (e && worst(e) > worst(run({}, seed).e!)) larger++;
    }
    expect(read).toBeGreaterThanOrEqual(19);
    expect(larger).toBeGreaterThanOrEqual(19);
  }, 60000);

  it('far under the noise the burst is lost', () => {
    for (let seed = 1; seed <= 5; seed++) expect(run({ over_db: -15 }, seed).b).toBeNull();
  }, 60000);
});

describe('on-off-keyed-bursts: the plate', () => {
  it('draws the received band and its readouts once the worker answers', async () => {
    const m = mount();
    m.sim.draw();
    expect(m.read(R.receiver)).toMatch(/receiving the band/);
    await m.frame();
    const { r, b, e } = run();
    expect(m.read(R.sent)).toBe("10110010 in 19 runs of 350 µs units, 15 dB over the band's noise");
    expect(m.read(R.opened)).toBe(`${r.opened}`);
    expect(m.read(R.runs)).toBe('19 of 19');
    expect(m.read(R.worst)).toBe(`${worst(e!).toFixed(1)} µs`);
    expect(m.read(R.mean)).toBe(`${mean(e!).toFixed(1)} µs`);
    expect(m.read(R.code)).toBe('10110010, as sent');
    expect(m.read(R.burst)).toBe(`at 8.0 ms, 125.0 kHz from the centre, ${b!.level_dbfs} dBFS`);
    expect(m.drawn()).toContain('Pulses and gaps, sent and received');
    expect(m.drawn()).toContain('Error of each run (µs)');
    expect(m.chart()!.series.map((s) => s.name)).toEqual(['worst error', 'mean error']);
  });

  it('adds a run to the chart as the noise rises, and a new unit starts a new curve', async () => {
    const m = mount({ over_db: 30 });
    await m.frame();
    m.params.over_db = 0;
    await m.frame();
    const [w] = m.chart()!.series;
    expect(w.points.map(([n]) => n)).toEqual([0, 30]);
    expect(w.points[0][1]).toBeGreaterThan(w.points[1][1]);
    m.params.unit_us = 500;
    await m.frame();
    expect(m.chart()!.series[0].points).toHaveLength(1);
  });

  it('says in words that nothing was received', async () => {
    const m = mount({ opens_db: 40 });
    await m.frame();
    expect(m.read(R.burst)).toBe('none');
    expect(m.read(R.worst)).toBeUndefined();
    expect(m.drawn()).toContain('no burst was received');
    expect(m.chart()).toBeNull();
  });

  it('gives no error when a run was lost, and says the code cannot be read', () => {
    const { q, r, b } = run();
    const lost = { ...b!, runs_us: b!.runs_us.slice(2) };
    const rows = readouts(q, { ...r, bursts: [lost] });
    const value = (l: string) => rows.find((x) => x.label === l)?.value;
    expect(value(R.worst)).toMatch(/^not paired/);
    expect(value(R.mean)).toBe('not paired');
    expect(value(R.code)).toMatch(/^unreadable/);
    const swapped = { ...b!, runs_us: keyed(1, 350) };
    expect(readouts(q, { ...r, bursts: [swapped] }).find((x) => x.label === R.code)!.value).toBe('00000001, not as sent');
  });

  it('shows the last run while a new setting is received', async () => {
    const m = mount();
    await m.frame();
    m.params.over_db = 20;
    m.sim.draw();
    expect(m.read(R.receiver)).toMatch(/the readouts are of the last run/);
    expect(m.drawn()).toContain('receiving the new setting');
    await m.frame();
    expect(m.read(R.receiver)).toContain(TOOL);
  });

  it('shows the kernel\'s refusal', async () => {
    const m = mount({ opens_db: 41 });
    await m.frame();
    expect(m.read(R.receiver)).toMatch(/^refused, invalid_parameter: /);
    expect(m.drawn()).toContain('refused: ');
  });

  it('draws edge by edge, in both themes and on a phone; a thumbnail asks for none', async () => {
    const edges = mount({ view: 'edges' }, { theme: 'light', width: 390 });
    await edges.frame();
    expect(edges.drawn()).toContain('Envelope');
    const before = lab.calls;
    const t = mount({}, { thumbnail: true, theme: 'light', width: 390 });
    await t.frame();
    expect(lab.calls).toBe(before);
    expect(t.drawn()).toContain('open the plate to receive it');
    expect(plate.aspectAt!(390)).toBeLessThan(1);
    expect(plate.aspectAt!(1280)).toBeGreaterThan(1);
  });

  it('says why when there is no worker', async () => {
    lab.broken = true;
    const m = mount({ over_db: 21 });
    await m.frame();
    expect(m.read(R.receiver)).toBe('no answer: Worker is not defined');
    expect(m.drawn()).toContain('no answer from the worker');
  });
});

describe('on-off-keyed-bursts: one request at a time', () => {
  it('runs the first and the latest of a burst of requests, never the ones between', async () => {
    const call = new WorkerCall<BandRequest, Band>(TOOL);
    const before = lab.calls;
    const q = (over_db: number) => request({ ...defaults, over_db }, 1);
    for (const n of [10, 10, 11, 12]) call.ask(q(n));
    expect(call.busy).toBe(true);
    while (call.busy) await settle();
    expect(lab.calls - before).toBe(2);
    expect(call.answered).toBe(JSON.stringify(q(12)));
  });
});
