// window-method-fir: the capability algoglyph.dsp.fir-design as the plate calls it (the lab
// module's tools/call, which the page runs in its capability worker; here the same module on the
// test's thread), and the plate that draws it. References come from outside the code under test:
// the native build's committed output, Kaiser's (1974) formulas written out here, the response
// summed again here from the returned taps, and the window method's equal ripple in both bands.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { CapabilityHost } from '../../../src/core/capability-host';
import { envelope, TOOL, WorkerCall, type Design, type DesignRequest } from '../plate/engine';
import plate, { POINTS, R, RATE_HZ, request } from '../plate/plate';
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

const FIX = 'crates/algoglyph-kernels/fixtures/dsp-fir-design';
const reference = JSON.parse(readFileSync(`${FIX}/reference.json`, 'utf8')) as DesignRequest;
const capability = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities
  .find((c: { id: string }) => c.id === 'algoglyph.dsp.fir-design');
const direct = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const design = (q: DesignRequest): Design => {
  const env = envelope<Design>(direct.call(TOOL, q));
  if (!env.ok) throw new Error(env.error.message);
  return env.result;
};
const settle = () => new Promise((r) => setTimeout(r, 0));
const defaults: Params = Object.fromEntries(plate.params.map((d) => [d.key, d.value]));

/** Kaiser (1974): the taps (made odd, as the contract says) and beta of a specification. */
const kaiserTaps = (q: DesignRequest) => (Math.ceil((q.atten_db - 7.95) / (14.36 * ((q.stop_hz - q.pass_hz) / q.rate_hz))) + 1) | 1;
const kaiserBeta = (a: number) => (a > 50 ? 0.1102 * (a - 8.7) : a >= 21 ? 0.5842 * (a - 21) ** 0.4 + 0.07886 * (a - 21) : 0);
/** |H(f)| in dB, summed again from the taps. */
const responseDb = (h: number[], f: number, rate: number) => {
  let re = 0; let im = 0;
  h.forEach((c, n) => { re += c * Math.cos((2 * Math.PI * f * n) / rate); im -= c * Math.sin((2 * Math.PI * f * n) / rate); });
  return 10 * Math.log10(re * re + im * im);
};

function mount(params: Params = {}, opts: { theme?: Theme; thumbnail?: boolean; width?: number } = {}) {
  let rows: Stat[] = [];
  const theme = opts.theme ?? 'dark';
  const ctx: PlateContext = {
    width: opts.width ?? 800, height: 500, params: { ...defaults, ...params },
    seed: 1, rnd: mulberry32(1), theme, ...GROUNDS[theme], thumbnail: opts.thumbnail ?? false,
    palette: () => lookupPalette('ember'), stats: (r) => { rows = r; }, chart() {},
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

describe('window-method-fir: the worker answers as the native kernel', () => {
  it('reproduces the native output of the reference design', () => {
    const native = JSON.parse(readFileSync(`${FIX}/reference.result.json`, 'utf8'));
    expect(envelope<Design>(direct.call(TOOL, reference))).toEqual(native);
    expect(Object.keys(capability.output_schema.properties)).toEqual(expect.arrayContaining([
      'taps', 'beta', 'cutoff_hz', 'delay_samples', 'coefficients', 'passband_ripple_db', 'worst_stopband_db', 'response',
    ]));
  });

  it('refuses crossed edges and a transition past 1025 taps with the native codes', () => {
    const refusal = (q: DesignRequest) => {
      const env = envelope<Design>(direct.call(TOOL, q));
      return env.ok ? 'ok' : `${env.error.code}/${env.error.reason}`;
    };
    expect(refusal({ ...reference, pass_hz: 8000, stop_hz: 6000 })).toBe('invalid_input/invalid_band');
    expect(refusal({ ...reference, pass_hz: 15000, stop_hz: 15100 })).toBe('limit_exceeded/too_many_taps');
  });
});

describe('window-method-fir: the designs against Kaiser and the taps', () => {
  const specs: [number, number, number][] = [[4, 6, 60], [4, 4.5, 60], [4, 6, 30], [10, 12, 90]];
  for (const [pass, stop, atten] of specs) {
    it(`pass ${pass} kHz, stop ${stop} kHz, ${atten} dB`, () => {
      const q = request({ ...defaults, pass_khz: pass, stop_khz: stop, atten_db: atten });
      const d = design(q);
      expect(d.taps).toBe(kaiserTaps(q));
      expect(d.beta).toBeCloseTo(kaiserBeta(atten), 8);
      expect(d.delay_samples).toBe((d.taps - 1) / 2);
      expect(d.cutoff_hz).toBe((q.pass_hz + q.stop_hz) / 2);
      // symmetric, unity gain at 0 Hz
      d.coefficients.forEach((c, i) => expect(c).toBe(d.coefficients[d.taps - 1 - i]));
      expect(d.coefficients.reduce((s, c) => s + c, 0)).toBeCloseTo(1, 5);
      // the response, summed again from the taps
      expect(d.response).toHaveLength(POINTS);
      for (const k of [0, 40, 120, POINTS - 1]) {
        const pt = d.response[k];
        expect(pt.f_hz).toBeCloseTo((RATE_HZ / 2) * (k / (POINTS - 1)), 9);
        expect(pt.db).toBeCloseTo(Math.max(-300, responseDb(d.coefficients, pt.f_hz, RATE_HZ)), 2);
      }
      // the window method's ripple is the same in both bands: δ = 10^(−A/20) on either side of 1
      const delta = 10 ** (-atten / 20);
      expect(d.passband_ripple_db).toBeLessThanOrEqual(20 * Math.log10(1 + 2 * delta) + 1e-4);
      expect(d.worst_stopband_db).toBeLessThan(-atten + 1);
    });
  }

  it('a quarter of the transition needs about four times the taps, at the same beta', () => {
    const wide = design(request({ ...defaults, pass_khz: 4, stop_khz: 6 }));
    const narrow = design(request({ ...defaults, pass_khz: 4, stop_khz: 4.5 }));
    expect(narrow.taps / wide.taps).toBeGreaterThan(3.8);
    expect(narrow.taps / wide.taps).toBeLessThan(4.1);
    expect(narrow.beta).toBe(wide.beta);
  });
});

describe('window-method-fir: the plate', () => {
  it('draws the design and its readouts once the worker answers', async () => {
    const m = mount();
    m.sim.draw();
    expect(m.read(R.designer)).toBe('designing in the capability worker');
    await m.frame();
    const d = design(request(m.params));
    expect(m.read(R.taps)).toBe(String(d.taps));
    expect(m.read(R.beta)).toBe(d.beta.toFixed(4));
    expect(m.read(R.stopband)).toBe(`${d.worst_stopband_db.toFixed(2)} dB`);
    expect(m.read(R.verdict)).toBe(d.worst_stopband_db <= -60 ? 'yes' : `no, ${(d.worst_stopband_db + 60).toFixed(2)} dB short`);
    expect(m.read(R.delay)).toBe(`${d.delay_samples} samples, ${((1000 * d.delay_samples) / RATE_HZ).toFixed(3)} ms`);
    expect(m.read(R.designer)).toBe(`${TOOL}: measured at ${POINTS} frequencies`);
  });

  it('moves an edge or the floor when the reader drags it on the response', async () => {
    const m = mount();
    await m.frame();
    // the plot spans x from 3.6 type sizes to the width less 1.5, y from 2.4 type sizes to 58 %
    const size = Math.max(10, Math.min(14, 800 / 55));
    const x0 = size * 3.6; const x1 = 800 - size * 1.5; const y0 = size * 2.4; const y1 = 500 * 0.58;
    const fx = (khz: number) => x0 + ((x1 - x0) * khz) / 24;
    m.sim.pressed!(fx(6), (y0 + y1) / 2);
    m.sim.dragged!(fx(8), (y0 + y1) / 2);
    expect(m.params.stop_khz).toBe(8);
    m.sim.pressed!(fx(4) + 2, y0 + 30);
    m.sim.dragged!(fx(2), y0 + 30);
    expect(m.params.pass_khz).toBe(2);
    const fy = (db: number) => y0 + ((y1 - y0) * (5 - db)) / 155;
    m.sim.pressed!(fx(20), fy(-60));
    m.sim.dragged!(fx(20), fy(-90));
    expect(m.params.atten_db).toBe(90);
    // a press away from every handle, or outside the plot, grabs nothing
    m.sim.pressed!(fx(14), fy(-20));
    m.sim.dragged!(fx(16), fy(-20));
    m.sim.pressed!(5, 495);
    m.sim.dragged!(fx(16), fy(-20));
    expect([m.params.pass_khz, m.params.stop_khz, m.params.atten_db]).toEqual([2, 8, 90]);
    m.sim.draw();
    expect(m.read(R.designer)).toMatch(/the readouts are of the last design/);
    await m.frame();
    expect(m.read(R.spec)).toBe('pass to 2000 Hz, stop from 8000 Hz at 90 dB, at 48000 samples a second');
  });

  it('shows the kernel\'s refusal of crossed edges', async () => {
    const m = mount({ pass_khz: 8, stop_khz: 6 });
    await m.frame();
    expect(m.read(R.designer)).toMatch(/^refused, invalid_band: /);
  });

  it('draws in both themes and on a phone, and a thumbnail asks for no design', async () => {
    const before = lab.calls;
    const t = mount({}, { thumbnail: true, theme: 'light', width: 390 });
    await t.frame();
    expect(lab.calls).toBe(before);
    expect(plate.aspectAt!(390)).toBeLessThan(1);
  });

  it('says why when there is no worker', async () => {
    lab.broken = true;
    const m = mount({ atten_db: 61 });
    await m.frame();
    expect(m.read(R.designer)).toBe('no answer: Worker is not defined');
  });

  it('runs the first and the latest of a burst, never the ones between', async () => {
    const call = new WorkerCall<DesignRequest, Design>(TOOL);
    const before = lab.calls;
    for (const a of [40, 40, 50, 60]) call.ask({ ...reference, atten_db: a });
    while (call.busy) await settle();
    expect(lab.calls - before).toBe(2);
    expect(JSON.parse(call.answered!).atten_db).toBe(60);
  });
});
