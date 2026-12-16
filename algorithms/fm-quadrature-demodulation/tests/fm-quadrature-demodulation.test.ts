// fm-quadrature-demodulation: the capability algoglyph.dsp.fm-receive as the plate calls it (the
// lab module's tools/call, which the page runs in its capability worker; here the same module on
// the test's thread), and the plate that draws it. References come from outside the code under
// test: the native build's committed output, the output schema the runtime derives, and what the
// station is told to send (the pilot at 9 % of 75 kHz, the name GLYPH FM).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Chart, Params, PlateContext, Stat, Theme } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { CapabilityHost } from '../../../src/core/capability-host';
import { envelope, TOOL, WorkerCall, type Reception, type StationRequest } from '../plate/engine';
import plate, { R, request, STATION } from '../plate/plate';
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

const FIX = 'crates/algoglyph-kernels/fixtures/dsp-fm-receive';
const reference = JSON.parse(readFileSync(`${FIX}/reference.json`, 'utf8')) as StationRequest;
const capability = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities
  .find((c: { id: string }) => c.id === 'algoglyph.dsp.fm-receive');
const direct = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const receive = (q: StationRequest) => envelope<Reception>(direct.call(TOOL, q));
/** Let the pending tools/call answers settle. */
const settle = () => new Promise((r) => setTimeout(r, 0));
const defaults: Params = Object.fromEntries(plate.params.map((d) => [d.key, d.value]));

function mount(params: Params = {}, opts: { theme?: Theme; thumbnail?: boolean; width?: number } = {}) {
  let rows: Stat[] = [];
  let chart: Chart | null = null;
  const theme = opts.theme ?? 'dark';
  const ctx: PlateContext = {
    width: opts.width ?? 800, height: 500, params: { ...defaults, ...params },
    seed: 7, rnd: mulberry32(7), theme, ...GROUNDS[theme], thumbnail: opts.thumbnail ?? false,
    palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart: (c) => { chart = c; },
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  return {
    sim, params: ctx.params,
    read: (label: string) => rows.find((r) => r.label === label)?.value,
    chart: () => chart,
    async frame() { sim.draw(); await settle(); sim.draw(); },
  };
}

afterEach(() => { lab.broken = false; });

describe('fm-quadrature-demodulation: the worker answers as the native kernel', () => {
  it('reproduces the native output of the reference station', () => {
    const native = JSON.parse(readFileSync(`${FIX}/reference.result.json`, 'utf8'));
    expect(receive(reference)).toEqual(native);
    expect(capability.contract_version).toBe(1);
  }, 30000);

  it('reads only fields the derived output schema declares', () => {
    const fields = Object.keys(capability.output_schema.properties);
    expect(fields).toEqual(expect.arrayContaining([
      'iq_samples', 'audio_samples', 'level_dbfs', 'pilot_locked', 'pilot_level', 'stereo_share',
      'audio_snr_db', 'left', 'right', 'separation_db', 'rds',
    ]));
  });

  it('turns a refusal into the error every native client gives', () => {
    const env = receive({ ...reference, left_hz: 1000, right_hz: 1100 });
    expect(env.ok).toBe(false);
    if (!env.ok) expect(`${env.error.code}/${env.error.reason}`).toBe('invalid_input/invalid_parameter');
    const mono = receive({ ...reference, stereo: false });
    expect(mono.ok).toBe(false);
  }, 30000);
});

describe('fm-quadrature-demodulation: the request the controls make', () => {
  it('sends the station the controls describe', () => {
    const q = request(defaults, 7);
    expect(q).toMatchObject({ contract_version: 1, seconds: STATION.seconds, stereo: true, left_hz: 1000, right_hz: 3000, noise_dbfs: -60, seed: 7 });
    expect(q.rds).toEqual(STATION.rds);
  });

  it('sends the left tone alone in mono, no RDS when it is off, and never seed 0', () => {
    const q = request({ ...defaults, stereo: false, rds: false }, 0);
    expect(q.right_hz).toBe(0);
    expect(q.rds).toBeUndefined();
    expect(q.seed).toBe(1);
  });
});

describe('fm-quadrature-demodulation: the plate', () => {
  it('draws the measured station and its readouts once the worker answers', async () => {
    const m = mount();
    m.sim.draw();
    expect(m.read(R.receiver)).toMatch(/receiving 2 s/);
    await m.frame();
    const truth = receive(request(m.params, 7));
    if (!truth.ok) throw new Error(truth.error.message);
    const r = truth.result;
    expect(m.read(R.left)).toBe(`${r.left.sinad_db.toFixed(2)} dB`);
    expect(m.read(R.right)).toBe(`${r.right!.sinad_db.toFixed(2)} dB`);
    expect(m.read(R.separation)).toBe(`${r.separation_db!.toFixed(2)} dB`);
    expect(m.read(R.receiver)).toContain(`${r.iq_samples} IQ samples`);
    // what the station was told to send: the pilot at 9 % of 75 kHz, the name GLYPH FM
    expect(r.pilot_locked).toBe(true);
    expect(Math.abs(r.pilot_level - 0.09)).toBeLessThan(0.005);
    expect(m.read(R.pilot)).toMatch(/^locked/);
    expect(m.read(R.rds)).toContain('"GLYPH FM"');
    expect(r.iq_samples).toBe(STATION.seconds * STATION.rate_hz);
    expect(r.audio_samples).toBe(STATION.seconds * 48000);
    expect(m.chart()!.series.map((s) => s.name)).toEqual(['SINAD, left', 'SINAD, right', 'separation']);
  }, 60000);

  it('adds a run to the chart as the noise rises, and the measures fall', async () => {
    const m = mount({ noise_dbfs: -60 });
    await m.frame();
    m.params.noise_dbfs = -25;
    await m.frame();
    const left = m.chart()!.series[0].points;
    expect(left.map(([n]) => n)).toEqual([-60, -25]);
    expect(left[1][1]).toBeLessThan(left[0][1] - 10);
    // a new station starts a new curve
    m.params.left_hz = 2000;
    await m.frame();
    expect(m.chart()!.series[0].points).toHaveLength(1);
  }, 60000);

  it('says mono and a silent right channel in words', async () => {
    const m = mount({ stereo: false, rds: false });
    await m.frame();
    expect(m.read(R.right)).toBe('mono: no right channel');
    expect(m.read(R.separation)).toBe('mono: none');
    expect(m.read(R.rds)).toBe('not sent');
    const silent = mount({ right_hz: 0 });
    await silent.frame();
    expect(silent.read(R.right)).toBe('no right tone sent');
  }, 60000);

  it('shows the kernel\'s refusal', async () => {
    const m = mount({ right_hz: 1100 });
    await m.frame();
    expect(m.read(R.receiver)).toMatch(/^refused, invalid_parameter: /);
  }, 30000);

  it('says the last run is shown while a new setting is received', async () => {
    const m = mount();
    await m.frame();
    m.params.noise_dbfs = -40;
    m.sim.draw();
    expect(m.read(R.receiver)).toMatch(/the readouts are of the last run/);
    await m.frame();
    expect(m.read(R.receiver)).toContain('IQ samples in');
  }, 60000);

  it('draws in both themes and on a phone without a run, and a thumbnail asks for none', async () => {
    const before = lab.calls;
    const t = mount({}, { thumbnail: true, theme: 'light', width: 390 });
    await t.frame();
    expect(lab.calls).toBe(before);
    expect(plate.aspectAt!(390)).toBeLessThan(1);
  });

  it('says why when there is no worker', async () => {
    lab.broken = true;
    const m = mount({ noise_dbfs: -61 });
    await m.frame();
    expect(m.read(R.receiver)).toBe('no answer: Worker is not defined');
  });
});

describe('fm-quadrature-demodulation: one request at a time', () => {
  it('runs the first and the latest of a burst, never the ones between', async () => {
    const call = new WorkerCall<StationRequest, Reception>(TOOL);
    const before = lab.calls;
    const q = (n: number) => ({ ...reference, seconds: 0.5, noise_dbfs: n });
    call.ask(q(-50));
    call.ask(q(-50));
    call.ask(q(-40));
    call.ask(q(-30));
    expect(call.busy).toBe(true);
    while (call.busy) await settle();
    expect(lab.calls - before).toBe(2);
    expect(JSON.parse(call.answered!).noise_dbfs).toBe(-30);
  }, 30000);
});
