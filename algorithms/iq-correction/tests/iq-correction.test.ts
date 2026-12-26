// iq-correction: the capability algoglyph.dsp.iq-correction as the plate calls it (the lab module's
// tools/call, which the page runs in its capability worker; here the same module on the test's
// thread), and the plate that draws it. References come from outside the code under test: the
// native build's committed output, and the image a mismatch makes, written out here from its
// textbook form |1 - g e^(-jp)| / |1 + g e^(-jp)|.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { CapabilityHost } from '../../../src/core/capability-host';
import { envelope, TOOL, WorkerCall, type Corrected, type CorrectionRequest } from '../plate/engine';
import plate, { NEIGHBOUR_DBFS, R, RATE_HZ, request } from '../plate/plate';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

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

const FIX = 'crates/algoglyph-kernels/fixtures/dsp-iq-correction';
const reference = JSON.parse(readFileSync(`${FIX}/reference.json`, 'utf8')) as CorrectionRequest;
const capability = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities
  .find((c: { id: string }) => c.id === 'algoglyph.dsp.iq-correction');
const direct = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const correct = (q: CorrectionRequest): Corrected => {
  const env = envelope<Corrected>(direct.call(TOOL, q));
  if (!env.ok) throw new Error(env.error.message);
  return env.result;
};
const settle = () => new Promise((r) => setTimeout(r, 0));
const defaults: Params = Object.fromEntries(plate.params.map((d) => [d.key, d.value]));
const asked = (params: Params) => request({ ...defaults, ...params }, 1);
const levelAt = (r: Corrected, v: number[], hz: number) => v[Math.round((hz - r.first_hz) / r.bin_hz)];

/** The image a mismatch makes, in dB beside its station. */
const imageDb = (gainDb: number, phaseDeg: number) => {
  const g = 10 ** (gainDb / 20); const p = (phaseDeg * Math.PI) / 180;
  return 20 * Math.log10(Math.hypot(1 - g * Math.cos(p), g * Math.sin(p)) / Math.hypot(1 + g * Math.cos(p), g * Math.sin(p)));
};

function mount(params: Params = {}, opts: { theme?: Theme; thumbnail?: boolean; width?: number } = {}) {
  let rows: Stat[] = [];
  const theme = opts.theme ?? 'dark';
  const ctx: PlateContext = {
    width: opts.width ?? 800, height: 500, params: { ...defaults, ...params },
    seed: 1, rnd: mulberry32(1), theme, ...GROUNDS[theme], thumbnail: opts.thumbnail ?? false,
    palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart() {},
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return {
    sim, params: ctx.params,
    read: (label: string) => rows.find((r) => r.label === label)?.value,
    async frame() { sim.draw(); await settle(); sim.draw(); },
  };
}

afterEach(() => { lab.broken = false; });

describe('iq-correction: the worker answers as the native kernel', () => {
  it('reproduces the native output of the reference radio', () => {
    const native = JSON.parse(readFileSync(`${FIX}/reference.result.json`, 'utf8'));
    expect(envelope<Corrected>(direct.call(TOOL, reference))).toEqual(native);
    expect(Object.keys(capability.output_schema.properties)).toEqual(expect.arrayContaining([
      'correction', 'pairs', 'spread_db', 'image_before_db', 'image_after_db', 'dc_before_dbfs', 'dc_after_dbfs',
      'first_hz', 'bin_hz', 'before_db', 'after_db',
    ]));
  });
});

describe('iq-correction: what the radio did is found and undone', () => {
  for (const [gain, phase] of [[0.6, 2.5], [-1, 0.5], [0.2, -4]]) {
    it(`Q ${gain} dB stronger and ${phase} degrees off`, () => {
      const r = correct(asked({ gain_db: gain, phase_deg: phase }));
      expect(Math.abs(r.image_before_db - imageDb(gain, phase))).toBeLessThan(0.06);
      expect(Math.abs(r.correction.gain_db - gain)).toBeLessThan(0.02);
      expect(Math.abs(r.correction.phase_deg - phase)).toBeLessThan(0.1);
      expect(r.image_after_db).toBeLessThan(r.image_before_db - 20);
      expect(r.dc_after_dbfs).toBeLessThan(r.dc_before_dbfs - 20);
      expect(levelAt(r, r.after_db, -400_000)).toBeLessThan(levelAt(r, r.before_db, -400_000) - 10);
      expect(Math.abs(levelAt(r, r.after_db, 400_000) - levelAt(r, r.before_db, 400_000))).toBeLessThan(0.5);
    });
  }

  it('keeps a real station on the mirror frequency', () => {
    const r = correct(asked({ neighbour: true, gain_db: 0, phase_deg: 0 }));
    expect(Math.abs(levelAt(r, r.after_db, -400_000) - levelAt(r, r.before_db, -400_000))).toBeLessThan(0.3);
    expect(levelAt(r, r.after_db, -400_000)).toBeGreaterThan(NEIGHBOUR_DBFS - 15);
  });

  it('leaves a radio alone that no pair speaks for, until the rule allows it', () => {
    expect(correct(asked({ offset_khz: 0 })).pairs).toBe(0);
    const poor = { gain_db: 2, phase_deg: 10 };
    expect(correct(asked(poor)).pairs).toBe(0);
    expect(correct(asked({ ...poor, contrast_db: 12 })).image_after_db).toBeLessThan(-40);
  });
});

describe('iq-correction: the plate', () => {
  it('draws the band and its readouts once the worker answers', async () => {
    const m = mount();
    m.sim.draw();
    expect(m.read(R.corrector)).toBe('correcting in the capability worker');
    await m.frame();
    const r = correct(asked({}));
    expect(m.read(R.corrector)).toBe(TOOL);
    expect(m.read(R.after)).toBe(`${r.image_after_db.toFixed(1)} dB`);
    expect(m.read(R.gain)).toBe(`${r.correction.gain_db.toFixed(3)} dB`);
    expect(m.read(R.pairs)).toBe(String(r.pairs));
  });

  it('moves the station when the reader drags it along the band', async () => {
    const m = mount();
    await m.frame();
    // the plots span x from 3.6 type sizes to the width less 1.5
    const size = Math.max(10, Math.min(14, 800 / 55));
    const x0 = size * 3.6; const x1 = 800 - size * 1.5;
    const fx = (khz: number) => x0 + (x1 - x0) * ((khz * 1000) / RATE_HZ + 0.5);
    m.sim.pressed!(fx(-300), 100);
    expect(m.params.offset_khz).toBe(-300);
    m.sim.dragged!(fx(700), 100);
    expect(m.params.offset_khz).toBe(700);
    // the control ends before the band does
    m.sim.dragged!(fx(1190), 100);
    expect(m.params.offset_khz).toBe(1150);
    // a press beside the plots takes nothing
    m.sim.pressed!(5, 100);
    m.sim.dragged!(fx(0), 100);
    expect(m.params.offset_khz).toBe(1150);
    m.sim.draw();
    expect(m.read(R.corrector)).toMatch(/the readouts are of the last band/);
  });

  it('says when there was nothing to learn from', async () => {
    const m = mount({ offset_khz: 0 });
    await m.frame();
    expect(m.read(R.gain)).toBe('nothing to learn it from');
    expect(m.read(R.spread)).toBe('none to compare');
  });

  it('draws in both themes and on a phone, and a thumbnail asks for nothing', async () => {
    const before = lab.calls;
    const t = mount({}, { thumbnail: true, theme: 'light', width: 390 });
    await t.frame();
    expect(lab.calls).toBe(before);
    expect(plate.aspectAt!(390)).toBeLessThan(1);
  });

  it('shows a refusal of the kernel', async () => {
    const m = mount({ gain_db: 9 });
    await m.frame();
    expect(m.read(R.corrector)).toMatch(/^refused, invalid_parameter: /);
  });

  it('says why when there is no worker', async () => {
    lab.broken = true;
    const m = mount({ noise_dbfs: -51 });
    await m.frame();
    expect(m.read(R.corrector)).toBe('no answer: Worker is not defined');
  });

  it('runs the first and the latest of a burst, never the ones between', async () => {
    const call = new WorkerCall<CorrectionRequest, Corrected>(TOOL);
    const before = lab.calls;
    for (const dc_i of [0.01, 0.01, 0.02, 0.03]) call.ask({ ...reference, dc_i });
    while (call.busy) await settle();
    expect(lab.calls - before).toBe(2);
    expect(JSON.parse(call.answered!).dc_i).toBe(0.03);
  });
});
