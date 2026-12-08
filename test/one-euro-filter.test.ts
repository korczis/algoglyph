// one-euro-filter: the capability algoglyph.filter.one-euro as the browser runs it, and the plate
// that draws it. References come from outside the code under test: the native build's committed
// output, the closed forms of a first-order low-pass, and the lag's own equation solved here.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import type { Params, PlateContext, Stat, Theme } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { CONTRACT_VERSION, filter, respond, type FilterRequest } from '../src/plates/one-euro-filter/engine';
import plate from '../src/plates/one-euro-filter/plate';
import { jitter, lag, MOVES, RATE, record } from '../src/plates/one-euro-filter/recording';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

const FIX = 'crates/algoglyph-kernels/fixtures/one-euro';
const reference = JSON.parse(readFileSync(`${FIX}/reference.json`, 'utf8')) as FilterRequest;
const capability = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities
  .find((c: { id: string }) => c.id === 'algoglyph.filter.one-euro');

function smooth(rec: ReturnType<typeof record>, p: Partial<FilterRequest>): number[] {
  const env = filter({ contract_version: 1, min_cutoff: 1, beta: 0, d_cutoff: 1, t_ms: rec.t, channels: [rec.raw], ...p });
  if (!env.ok) throw new Error(env.error.message);
  return env.result.channels[0];
}

function mount(params: Params = {}, theme: Theme = 'dark', thumbnail = false) {
  let rows: Stat[] = [];
  const ctx: PlateContext = {
    width: 800, height: 500, params: { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), ...params },
    seed: 4242, rnd: mulberry32(4242), theme, ...GROUNDS[theme], thumbnail,
    palette: () => lookupPalette('ember'), stats: (r) => { rows = r; }, chart() {},
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return { sim, read: (label: string) => rows.find((r) => r.label === label)?.value };
}

describe('one-euro-filter: the wasm kernel is the native one', () => {
  it('reproduces the native output of the reference recording byte for byte', () => {
    expect(respond(JSON.stringify(reference))).toBe(readFileSync(`${FIX}/reference.result.json`, 'utf8').trim());
    expect(CONTRACT_VERSION).toBe(capability.contract_version);
    expect(Object.keys(capability.output_schema.properties)).toEqual(expect.arrayContaining(['samples', 'channels']));
  });

  it('refuses invalid input with the codes every native client gives', () => {
    const refusal = (text: string) => {
      const env = JSON.parse(respond(text));
      return `${env.error.code}/${env.error.reason}`;
    };
    expect(refusal('not json')).toBe('invalid_input/malformed_request');
    expect(refusal(JSON.stringify({ ...reference, min_cutoff: 0 }))).toBe('invalid_input/invalid_parameter');
    // both once answered null with ok: true, from inf/inf
    expect(refusal('{"min_cutoff":5e-324,"t_ms":[-1.7e308,1.7e308,1.75e308],"channels":[[1,2,3]]}')).toBe('invalid_input/invalid_parameter');
    expect(refusal('{"d_cutoff":1e-310,"t_ms":[-1e308,1e308],"channels":[[1,2]]}')).toBe('invalid_input/invalid_parameter');
    expect(refusal(JSON.stringify({ ...reference, contract_version: 2 }))).toBe('unsupported_version/unsupported_version');
    expect(refusal(' '.repeat(capability.limits.max_request_bytes + 1))).toBe('limit_exceeded/request_too_large');
  });
});

describe('one-euro-filter: lag and jitter against their closed forms', () => {
  it('trails a move by one time constant with beta = 0, at any speed', () => {
    for (const [f, v] of [[1, 600], [2, 600], [1, 50]]) {
      const rec = record(7, v, 0);
      expect(lag(rec, smooth(rec, { min_cutoff: f }), rec.t.length, v)).toBeCloseTo(1000 / (2 * Math.PI * f), -0.5);
    }
  });

  it('cuts that lag to the root of its own equation as beta rises', () => {
    const rec = record(7, 600, 0);
    let last = Infinity;
    for (const beta of [0.001, 0.007, 0.05]) {
      // L = 1/(2π(1 + βv(1 + L·rate))), solved by bisection
      let lo = 0; let hi = 1;
      for (let i = 0; i < 60; i++) {
        const L = (lo + hi) / 2;
        if (L * 2 * Math.PI * (1 + beta * 600 * (1 + L * RATE)) < 1) lo = L; else hi = L;
      }
      const got = lag(rec, smooth(rec, { beta }), rec.t.length, 600);
      expect(Math.abs(got - 1000 * lo)).toBeLessThan(1);
      expect(got).toBeLessThan(last);
      last = got;
    }
  });

  it('opens the cutoff on a slow move too, only less', () => {
    const rec = record(7, 50, 0);
    const slow = lag(rec, smooth(rec, { beta: 0.007 }), rec.t.length, 50);
    // 2π(1 + βv(1 + L·rate))·L = 1 at v = 50: 131.95 L² + 8.48 L − 1 = 0
    expect(slow).toBeCloseTo(60.7, 0);
    // the cutoff that lag stands for, 1/(2πL), is 2.6 Hz
    expect(1000 / (2 * Math.PI * slow)).toBeCloseTo(2.6, 1);
    expect(slow).toBeLessThan(lag(rec, smooth(rec, { beta: 0 }), rec.t.length, 50) / 2);
  });

  it('pays for beta at rest: noise reads as speed and keeps more jitter', () => {
    const kept = (beta: number) => {
      let sum = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const rec = record(seed, 600, 8);
        sum += (100 * jitter(rec, smooth(rec, { beta }), rec.t.length)) / jitter(rec, rec.raw, rec.t.length);
      }
      return sum / 200;
    };
    expect(kept(0)).toBeCloseTo(6.9, 0);
    expect(Math.abs(kept(0.007) - 10.2)).toBeLessThan(0.2);
  });

  it('states what the lag readout cannot resolve: a noisy slow move, and a line that never settles', () => {
    const spread = (v: number) => {
      const got = Array.from({ length: 200 }, (_, k) => {
        const rec = record(k + 1, v, 8);
        return lag(rec, smooth(rec, { beta: 0.007 }), rec.t.length, v);
      }).sort((a, b) => a - b);
      return (got[195] - got[4]) / 2;
    };
    expect(spread(600)).toBeLessThan(4);
    expect(spread(50)).toBeGreaterThan(25);
    const rec = record(7, 600, 0);
    const at = (f: number) => lag(rec, smooth(rec, { min_cutoff: f }), rec.t.length, 600) * ((2 * Math.PI * f) / 1000);
    expect(at(1)).toBeGreaterThan(0.99);
    expect(at(0.1)).toBeLessThan(0.4);
  });

  it('keeps α/√(2 − α) of white noise at rest, so a lower cutoff keeps less', () => {
    for (const f of [1, 2, 5]) {
      const alpha = 1 / (1 + RATE / (2 * Math.PI * f));
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const rec = record(seed, 50, 8);
        sum += jitter(rec, smooth(rec, { min_cutoff: f }), rec.t.length) / jitter(rec, rec.raw, rec.t.length);
      }
      const want = alpha / Math.sqrt(2 - alpha);
      expect(Math.abs(sum / 40 / want - 1)).toBeLessThan(0.05);
    }
  });
});

describe('one-euro-filter: the recording and the plate', () => {
  it('records a seeded truth that rests, moves at one speed and comes back', () => {
    const rec = record(3, 600, 0);
    expect(record(3, 600, 5)).toEqual(record(3, 600, 5));
    expect(rec.raw).toEqual(rec.truth);
    expect(rec.stretches.filter((s) => s.kind === 'move')).toHaveLength(MOVES);
    expect(Math.abs(rec.truth[rec.truth.length - 1])).toBeLessThan(1e-9);
    expect(rec.stretches[rec.stretches.length - 1].to).toBe(rec.t.length);
  });

  it('shows a readout only once a stretch it measures has ended, then the whole run', () => {
    for (const theme of ['dark', 'light'] as const) {
      const h = mount({}, theme);
      h.sim.draw();
      expect(h.read('Lag on moves')).toBe('—');
      expect(h.read('Jitter kept')).toBe('—');
      for (let f = 0; f < 20000 && !h.sim.pace!().done; f++) h.sim.draw();
      const rec = record(4242, 600, 8);
      const out = smooth(rec, { beta: 0.007 });
      expect(h.read('Lag on moves')).toBe(`${lag(rec, out, rec.t.length, 600).toFixed(1)} ms`);
      expect(h.read('Jitter at rest, filtered')).toBe(`${jitter(rec, out, rec.t.length).toFixed(2)} px`);
      expect(h.read('Samples')).toBe(`${rec.t.length} of ${rec.t.length}`);
    }
  });

  it('says why when the kernel refuses, and is square on a narrow canvas', () => {
    const h = mount({ min_cutoff: 0 }, 'dark', true);
    h.sim.draw();
    expect(h.read('Refused')).toMatch(/^invalid_input: /);
    expect(plate.aspectAt!(390)).toBe(1);
    expect(plate.aspectAt!(1200)).toBe(plate.aspect);
  });
});
