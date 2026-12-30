// modulation-and-demodulation: the capabilities as the plate calls them (the lab module's tools/call,
// here on the test's thread), and the plate. What it offers is held to the kernel's own list, and what
// it says to the native build's committed outputs.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { Chart, Params, PlateContext, Stat, Theme } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { CapabilityHost } from '../../../src/core/capability-host';
import { begun, Calls, envelope, eye, FAMILIES, ROWS, SPECTRUM, spectrumOf, toolOf, type Pair, type SpectrumResult, type AudioResult, type EchoResult, type Request, type Row, type SymbolsResult } from '../plate/engine';
import plate, { ANALYSED, chosen, figure, R, readouts, request, SWEEP } from '../plate/plate';
import { putPanel } from '../../../src/core/chart-panels';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';
import { textRecorder } from '../../../test/support/text-recorder';

installBrowserStubs();

const lab = vi.hoisted(() => ({ broken: false, calls: [] as string[] }));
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
        lab.calls.push(name);
        return Promise.resolve(host.call(name, args));
      },
    }),
  };
});

const direct = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const defaults: Params = Object.fromEntries(plate.params.map((d) => [d.key, d.value]));
const settle = () => new Promise((r) => setTimeout(r, 0));

function mount(params: Params = {}, opts: { theme?: Theme; thumbnail?: boolean; width?: number; p?: never } = {}) {
  let rows: Stat[] = []; const charts: Chart[] = [];
  const theme = opts.theme ?? 'dark';
  const ctx: PlateContext = {
    width: opts.width ?? 900, height: opts.width && opts.width < 640 ? 520 : 560, params: { ...defaults, ...params },
    seed: 3, rnd: mulberry32(3), theme, ...GROUNDS[theme], thumbnail: opts.thumbnail ?? false,
    palette: () => lookupPalette('ember'), stats: (r) => { rows = r; }, chart: (c) => { charts.push(c); },
  };
  const sim = plate.create(opts.p ?? p5Stub(), ctx);
  sim.setup();
  return {
    params: ctx.params, charts, draw: () => sim.draw(),
    read: (label: string) => rows.find((r) => r.label === label)?.value,
    async frames(n = 2 + SWEEP.length) { for (let i = 0; i < n; i++) { sim.draw(); await settle(); } sim.draw(); },
  };
}
const pick = (row: Row): Params => ({ family: row.family, [row.family]: row.id });

beforeEach(() => { lab.broken = false; lab.calls = []; });
afterEach(() => { lab.broken = false; });

describe('modulation-and-demodulation: the choices are the kernel\'s', () => {
  it('offers every row the kernel lists, once, under its family', () => {
    const now = envelope<{ modulations: Row[] }>(direct.call('algoglyph_dsp_modulations', {}));
    expect(now.ok && now.result.modulations).toEqual(ROWS);
    expect(FAMILIES.flatMap((f) => f.rows)).toHaveLength(ROWS.length);
    for (const f of FAMILIES) {
      const select = plate.params.find((d) => d.key === f.id)!;
      expect(select.kind === 'select' && select.options.map((o) => o.value)).toEqual(f.rows.map((r) => r.id));
      expect(select.when).toEqual({ key: 'family', values: [f.id] });
    }
    for (const row of ROWS) expect(chosen({ ...defaults, ...pick(row) })).toBe(row);
    expect(chosen({ family: 'none' })).toBe(ROWS[0]);
  });

  it('makes for each row a request the kernel takes', () => {
    const tools = direct.tools().map((t) => t.name);
    for (const row of ROWS) {
      expect(tools).toContain(toolOf(row));
      const req = request({ ...defaults, ...pick(row), symbols: 200 }, 1);
      const e = envelope<{ modulation: string }>(direct.call(toolOf(row), req));
      expect(e.ok ? e.result.modulation : e.error, row.id).toBe(row.id);
    }
  });
});

describe('modulation-and-demodulation: what it says', () => {
  const native = (dir: string, row: string) => readouts(ROWS.find((r) => r.id === row)!,
    JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${dir}/reference.result.json`, 'utf8')).result);
  const at = (rows: Stat[], label: string) => rows.find((r) => r.label === label)?.value;

  it('reads the native outputs as they are', () => {
    const symbols = native('dsp-modem-symbols', 'qam-16');
    expect(at(symbols, R.symbols)).toMatch(/^\d+ of 4000, /);
    expect(at(symbols, R.locked)).toBe('found and held');
    const audio = native('dsp-modem-audio', 'isb');
    expect(at(audio, R.sinad)).toMatch(/dB at 1000 Hz$/);
    expect(at(audio, R.below)).toMatch(/dB at 700 Hz$/);
    expect(at(native('dsp-modem-echo', 'fmcw'), R.seen)).toMatch(/^62\.\d+ m$/);
  });

  it('says what theory is, what was lost and what was not seen', () => {
    const base = { bits_per_symbol: 1, samples_per_symbol: 8, sent: [], received: [], signal: [], points: [], table: [], modulation: 'x',
      symbol_errors: { wrong: 0, of: 9, rate: 0, low: 0, high: 0.0001 }, bit_errors: { wrong: 0, of: 9, rate: 0, low: 0, high: 0.3 } };
    const say = (expected: SymbolsResult['expected'], locked: boolean | null) => readouts(ROWS.find((r) => r.id === 'bpsk')!, { ...base, expected, locked });
    expect(at(say({ kind: 'at-most', rate: 0.02, why: null }, false), R.theory)).toBe('at most 2.00 % of the symbols');
    expect(at(say({ kind: 'near', rate: 0.0001, why: null }, false), R.theory)).toBe('about 1.00e-4 of the symbols');
    expect(at(say({ kind: 'unknown', rate: null, why: 'no form' }, null), R.theory)).toBe('no form');
    expect(at(say({ kind: 'exact', rate: null, why: null }, null), R.theory)).toBe('none');
    expect(at(say({ kind: 'exact', rate: 0, why: null }, false), R.locked)).toContain('not held');
    const echo: EchoResult = { modulation: 'x', rate_hz: 1, seen: false, metres: null, speed: null, metres_apart: 1, farthest_m: 9, speed_apart: null, fastest: null, signal: [] };
    const chirp = ROWS.find((r) => r.id === 'chirp')!;
    expect(at(readouts(chirp, echo), R.seen)).toContain('not seen');
    expect(at(readouts(chirp, echo), R.speed)).toBe('this waveform tells none');
    expect(at(readouts(chirp, { ...echo, speed_apart: 2, fastest: 5 }), R.speed)).toBe('not seen');
    const am: AudioResult = { modulation: 'am', rate_hz: 1, heard: { tone_hz: 5, sinad_db: 9, audio: [] }, heard_below: null, signal: [] };
    expect(readouts(ROWS[0], am)).toHaveLength(1);
  });
});

describe('modulation-and-demodulation: the eye and the spectrum', () => {
  it('cuts an eye into pieces that begin a symbol apart, and drops the last that is not whole', () => {
    expect(eye([0, 1, 2, 3, 4, 5, 6], 2, 4)).toEqual([[0, 1, 2, 3, 4], [2, 3, 4, 5, 6]]);
    expect(eye([0, 1, 2, 3], 2, 4)).toEqual([]);
  });

  it('leaves out the silence before the sender starts, and no silence after it', () => {
    const signal: Pair[] = [[0, 0], [0.01, 0], [1, 0], [0, 0], [0, 1]];
    expect(begun(signal)).toEqual(signal.slice(2));
    expect(begun([[0, 0], [0, 0]])).toHaveLength(2);
    expect(begun([])).toEqual([]);
  });

  it('asks for whole blocks, a shorter one for a short signal, none for one under a block', () => {
    const signal = (n: number): Pair[] => Array.from({ length: n }, (_, i) => [i, -i]);
    expect(spectrumOf(signal(300), 8)).toMatchObject({ rate_hz: 8, fft_size: 256, bins: 256 });
    expect(spectrumOf(signal(200), 8)!.fft_size).toBe(128);
    expect(spectrumOf(signal(64), 8)!.iq.slice(0, 4)).toEqual([0, -0, 1, -1]);
    expect(spectrumOf(signal(63), 8)).toBeNull();
  });

  it('finds a shaped signal within its roll-off, and a tone where it turns', () => {
    const read = (signal: Pair[], rate: number) => {
      const e = envelope<SpectrumResult>(direct.call(SPECTRUM, spectrumOf(signal, rate)));
      if (!e.ok) throw new Error(e.error.message);
      return e.result.db.map((db, i) => ({ db, at: e.result.first_hz + i * e.result.bin_hz }));
    };
    const tone = read(Array.from({ length: 1024 }, (_, i) => [0.5 * Math.cos(Math.PI * i / 4), 0.5 * Math.sin(Math.PI * i / 4)]), 8);
    // the kernel names the middle of a bin: half of one, 8 / 256 wide, from the tone at most
    expect(Math.abs(tone.reduce((a, b) => (b.db > a.db ? b : a)).at - 1)).toBeLessThanOrEqual(4 / 256);
    const row = ROWS.find((r) => r.id === 'qpsk')!;
    const e = envelope<SymbolsResult>(direct.call(toolOf(row), request({ ...defaults, ...pick(row), noise_db: 60, figure: 'spectrum' }, 1)));
    if (!e.ok) throw new Error(e.error.message);
    expect(e.result.signal).toHaveLength(ANALYSED);
    const bins = read(e.result.signal, e.result.samples_per_symbol);
    const top = Math.max(...bins.map((b) => b.db));
    // a roll-off of at most 1 keeps the signal within one symbol rate either way
    expect(Math.max(...bins.filter((b) => Math.abs(b.at) > 1.1).map((b) => b.db))).toBeLessThan(top - 30);
  });

  it('draws both for a row of each kind of answer, and asks for a spectrum once a setting', async () => {
    for (const [id, want] of [['qpsk', 'symbols'], ['am', 'audio'], ['chirp', 'echo']] as const) {
      const row = ROWS.find((r) => r.id === id) ?? ROWS.find((r) => r.answers === want)!;
      const m = mount({ ...pick(row), symbols: 200, figure: 'spectrum', look: 'spectrum' });
      expect(figure(m.params)).toBe('spectrum');
      await m.frames();
      expect(lab.calls.filter((c) => c === SPECTRUM), row.id).toHaveLength(1);
      lab.calls = [];
    }
    const m = mount({ symbols: 1000, figure: 'eye' });
    await m.frames(2);
    expect(m.read(R.symbols)).toBeDefined();
    expect(lab.calls).not.toContain(SPECTRUM);
  });
});

describe('modulation-and-demodulation: the plate', () => {
  it('draws one row of each family in both themes and both widths', async () => {
    for (const [i, f] of FAMILIES.entries()) {
      const m = mount({ ...pick(f.rows[0]), symbols: 200 }, { theme: i % 2 ? 'light' : 'dark', width: i % 3 ? 900 : 360 });
      await m.frames(3);
      expect(m.read(R.scheme), f.id).toContain(f.rows[0].name);
      expect(m.read(R.receiver), f.id).toContain(toolOf(f.rows[0]));
    }
  });

  it('measures the curve around the noise that is set, and starts anew for another row', async () => {
    const m = mount({ noise_db: 14, symbols: 500 });
    await m.frames();
    const last = m.charts.at(-1)!;
    expect(last.y.log).toBe(true);
    const theory = last.series[1].points;
    // 23 dB is beyond what a run here can show
    expect(theory.map(([x]) => x)).toEqual([5, 8, 11, 14, 17, 20]);
    for (let i = 1; i < theory.length; i++) expect(theory[i][1]).toBeLessThan(theory[i - 1][1]);
    expect(lab.calls).toHaveLength(1 + SWEEP.length);
    expect(m.read(R.receiver)).not.toContain('curve');
    Object.assign(m.params, { family: 'analogue-amplitude', 'analogue-amplitude': 'isb' });
    await m.frames();
    expect(m.charts.at(-1)!.y.label).toBe('SINAD, dB');
    expect(m.charts.at(-1)!.series).toHaveLength(1);
    expect(m.read(R.below)).toBeDefined();
    // the page shows one chart, of the row that is chosen: the modulation is in its title only
    const panels: Chart[] = [];
    for (const c of m.charts) putPanel(panels, c);
    expect(new Set(m.charts.map((c) => c.title)).size).toBe(2);
    expect(panels).toEqual([m.charts.at(-1)]);
  });

  it('writes nothing past the edge of a phone\'s canvas, for a row of each kind of answer', async () => {
    for (const id of ['qam-16', 'am', 'chirp', 'fmcw', 'pulse-train']) {
      const { p, written } = textRecorder();
      const m = mount(pick(ROWS.find((r) => r.id === id)!), { width: 358, p });
      await m.frames(2);
      written.length = 0;
      m.draw();
      expect(written.length, id).toBeGreaterThan(1);
      for (const t of written) expect(t.right, `${id}: "${t.text}"`).toBeLessThanOrEqual(358);
      if (id === 'chirp') {
        const caption = written.slice(written.findIndex((t) => t.text.startsWith('Distance')));
        expect(caption.map((t) => t.text).join(' ')).toMatch(/^Distance, 0 to \d+ m: the target below the line, what the radar saw above it$/);
        expect(caption.length).toBeGreaterThan(1);
      }
    }
  });

  it('says a refusal, a missing worker and that a card sends nothing', async () => {
    const refused = mount({ family: 'frequency-shift', 'frequency-shift': 'msk', offset: 5 });
    await refused.frames(2);
    expect(refused.read(R.receiver)).toContain('not_followed');
    const card = mount({}, { thumbnail: true });
    lab.calls = [];
    card.draw(); await settle();
    expect(lab.calls).toEqual([]);
    expect(card.read(R.receiver)).toBe('open the plate to send it');
    lab.broken = true;
    const alone = mount({ noise_db: 1 });
    await alone.frames(2);
    expect(alone.read(R.receiver)).toContain('Worker is not defined');
  });

  it('drops what is no longer asked', async () => {
    const calls = new Calls(); const seen: Request[] = [];
    const req = (noise_db: number): Request => ({ modulation: 'bpsk', symbols: 10, noise_db, seed: 1, show: 1 });
    const row = ROWS.find((r) => r.id === 'bpsk')!;
    calls.ask(toolOf(row), req(1), [req(2), req(3)], (r) => seen.push(r));
    calls.ask(toolOf(row), req(5), [req(6)], (r) => seen.push(r));
    calls.ask(toolOf(row), req(5), [req(7)], (r) => seen.push(r));
    expect(calls.busy).toBe(true);
    for (let i = 0; i < 6; i++) await settle();
    expect(calls.busy).toBe(false);
    expect(calls.answered).toBe(toolOf(row) + JSON.stringify(req(5)));
    expect(seen).toEqual([req(6)]);
  });
});
