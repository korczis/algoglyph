// Any modulation or waveform the kernel knows, sent, disturbed and received: the points a receiver
// decides on, the signal, what was sent beside what was read, and the error rate against theory over
// the noise. The families, their rows and the controls each needs come from the kernel's list
// (./engine), so a new row of the kernel is a new choice here with nothing written for it.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { LEADING, wrapLines } from '../../../src/core/wrap';
import { num, type ParamDef, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { begun, Calls, eye, FAMILIES, SPECTRUM, spectrumOf, toolOf, type SpectrumRequest, type SpectrumResult, type Answers, type AudioResult, type EchoResult, type Pair, type Request, type Row, type SymbolsResult } from './engine';

/** The readouts, by label. */
export const R = {
  scheme: 'Scheme',
  receiver: 'Receiver',
  symbols: 'Symbol errors',
  bits: 'Bit errors',
  theory: 'Theory',
  locked: 'Carrier and clock',
  sinad: 'SINAD',
  below: 'SINAD, lower sideband',
  seen: 'Target seen at',
  speed: 'Its speed',
  apart: 'Tells apart',
  reach: 'Farthest',
} as const;

/** Points, symbols and samples the plate draws. */
export const SHOWN = 1024;
/** Samples the kernel hands over for a spectrum: more blocks, a steadier average. */
export const ANALYSED = 4096;
/** How far under its top a spectrum is drawn, dB. */
const DEEP = 70;
/** Under this width the figures stand one under the other. */
const NARROW = 560;
/** Theory's rates below this are left out of the curve: no run here is long enough to show them. */
const RAREST = 1e-6;
/** Runs of the curve, dB from the noise that is set. */
export const SWEEP = [-9, -6, -3, 3, 6, 9];

const families = (answers: Answers) => FAMILIES.filter((f) => f.rows.some((r) => r.answers === answers)).map((f) => f.id);
const only = (...answers: Answers[]) => ({ key: 'family', values: answers.flatMap(families) });

/** What the large figure shows: the points or the signal, its eye, or its spectrum. */
export function figure(params: Params, row = chosen(params)): string {
  return String(row.answers === 'symbols' ? params.figure : params.look);
}

/** The row the controls name. */
export function chosen(params: Params): Row {
  const family = FAMILIES.find((f) => f.id === params.family) ?? FAMILIES[0];
  return family.rows.find((r) => r.id === params[family.id]) ?? family.rows[0];
}

/** The request the controls make. */
export function request(params: Params, seed: number, row = chosen(params)): Request {
  const common = { modulation: row.id, noise_db: num(params, 'noise_db'), seed: Math.abs(Math.trunc(seed)), show: figure(params, row) === 'spectrum' ? ANALYSED : SHOWN };
  if (row.answers === 'audio') return { ...common, tone_hz: num(params, 'tone_hz') };
  if (row.answers === 'echo') return { ...common, metres: num(params, 'metres'), speed: num(params, 'speed') };
  return { ...common, symbols: num(params, 'symbols'), offset_turns: num(params, 'offset') / 1000, clock_ppm: num(params, 'clock_ppm') };
}

const percent = (x: number) => (x === 0 ? '0' : x < 1e-3 ? x.toExponential(2) : `${(100 * x).toPrecision(3)} %`);
const count = (c: SymbolsResult['symbol_errors']) => `${c.wrong} of ${c.of}, ${percent(c.rate)} (95 %: ${percent(c.low)} to ${percent(c.high)})`;
const THEORY = { exact: '', near: 'about ', 'at-most': 'at most ', unknown: '' };

/** The readouts of an answer. */
export function readouts(row: Row, result: SymbolsResult | AudioResult | EchoResult): Stat[] {
  if (row.answers === 'audio') {
    const r = result as AudioResult;
    const one = (h: AudioResult['heard']) => `${h.sinad_db.toFixed(1)} dB at ${h.tone_hz} Hz`;
    return [{ label: R.sinad, value: one(r.heard) }, ...(r.heard_below ? [{ label: R.below, value: one(r.heard_below) }] : [])];
  }
  if (row.answers === 'echo') {
    const r = result as EchoResult;
    return [
      { label: R.seen, value: r.metres === null ? 'not seen in this noise' : `${r.metres.toFixed(2)} m` },
      { label: R.speed, value: r.speed !== null ? `${r.speed.toFixed(2)} m/s` : r.speed_apart === null ? 'this waveform tells none' : 'not seen' },
      { label: R.apart, value: `${r.metres_apart} m${r.speed_apart === null ? '' : `, ${r.speed_apart} m/s`}` },
      { label: R.reach, value: `${r.farthest_m} m${r.fastest === null ? '' : `, ${r.fastest} m/s`}; beyond it a target shows elsewhere` },
    ];
  }
  const r = result as SymbolsResult;
  return [
    { label: R.symbols, value: count(r.symbol_errors) },
    { label: R.bits, value: count(r.bit_errors) },
    { label: R.theory, value: r.expected.rate === null ? r.expected.why ?? 'none' : `${THEORY[r.expected.kind]}${percent(r.expected.rate)} of the symbols` },
    { label: R.locked, value: r.locked === null ? 'given to the receiver' : r.locked ? 'found and held' : 'not held to the end: what was read cannot be trusted' },
  ];
}

const selects: ParamDef[] = FAMILIES.map((f) => ({
  kind: 'select', key: f.id, label: f.rows[0].waveform ? 'Waveform' : 'Modulation', value: f.rows[0].id,
  options: f.rows.map((r) => ({ value: r.id, label: r.name })), when: { key: 'family', values: [f.id] },
}));

export const modulation: PlateCode = {
  id: 'modulation-and-demodulation',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < NARROW ? 3 / 4 : 16 / 10),
  thumbnailFrames: 2,
  params: [
    { kind: 'select', key: 'family', label: 'Family', value: 'quadrature', options: FAMILIES.map((f) => ({ value: f.id, label: f.name })),
      hint: 'What carries the message: amplitude, frequency, phase, or a waveform made of them.' },
    ...selects.map((s) => (s.key === 'quadrature' ? { ...s, value: 'qam-16' } as ParamDef : s)),
    { kind: 'select', key: 'figure', label: 'Figure', value: 'points', when: only('symbols'),
      options: [{ value: 'points', label: 'Decision points' }, { value: 'eye', label: 'Eye diagram' }, { value: 'spectrum', label: 'Spectrum' }],
      hint: 'The eye lays every two symbols over each other as they arrive, before the receiver filters them: noise closes it, a wrong clock smears it.' },
    { kind: 'select', key: 'look', label: 'Figure', value: 'signal', when: only('audio', 'echo'),
      options: [{ value: 'signal', label: 'Signal' }, { value: 'spectrum', label: 'Spectrum' }] },
    { kind: 'range', key: 'noise_db', label: 'Signal over noise (dB)', min: -20, max: 60, step: 1, value: 16,
      hint: 'For symbols the energy of one over the density of the noise, Es/N0; for audio and radar the powers in the whole band.' },
    { kind: 'range', key: 'symbols', label: 'Symbols', min: 200, max: 2000, step: 100, value: 2000, when: only('symbols'),
      hint: 'More symbols, a narrower interval around the measured rate.' },
    { kind: 'range', key: 'offset', label: 'Carrier off (thousandths of a turn a symbol)', min: -50, max: 50, step: 1, value: 0, when: only('symbols'),
      hint: 'Away from 0 the receiver must find the carrier itself. Those that cannot say so.' },
    { kind: 'range', key: 'clock_ppm', label: 'Clock off (parts in a million)', min: -200, max: 200, step: 10, value: 0, when: only('symbols'),
      hint: 'The receiver samples too slowly or too fast and must follow the symbols.' },
    { kind: 'range', key: 'tone_hz', label: 'Tone (Hz)', min: 400, max: 5000, step: 100, value: 1000, when: only('audio') },
    { kind: 'range', key: 'metres', label: 'Distance (m)', min: 0, max: 10_000, step: 1, value: 60, when: only('echo'),
      hint: 'Beyond what the waveform tells, the target shows nearer than it is.' },
    { kind: 'range', key: 'speed', label: 'Speed away (m/s)', min: -60, max: 60, step: 1, value: 14, when: only('echo') },
    paletteParam('ember'),
  ],
  pace: { kind: 'still', why: 'one transmission per setting: the kernel sends, disturbs and receives it in the worker and the plate draws what came of it; nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    const calls = new Calls();
    const analysis = new Calls<SpectrumRequest, SpectrumResult>();
    let curve: { row: Row; measured: Pair[]; theory: Pair[] } | null = null;

    const add = (row: Row, db: number, r: SymbolsResult | AudioResult) => {
      if (!curve || curve.row !== row) return;
      const put = (to: Pair[], y: number | null) => { if (y !== null && (row.answers === 'audio' || y >= RAREST)) { to.push([db, y]); to.sort((a, b) => a[0] - b[0]); } };
      if (row.answers === 'audio') { put(curve.measured, (r as AudioResult).heard.sinad_db); return; }
      put(curve.measured, (r as SymbolsResult).symbol_errors.rate);
      put(curve.theory, (r as SymbolsResult).expected.rate);
    };

    const ask = (row: Row, req: Request) => {
      const more = row.answers === 'echo' ? [] : SWEEP.map((d) => ({ ...req, noise_db: req.noise_db + d, show: 1 }));
      calls.ask(toolOf(row), req, more, (m, e) => { if (e.ok) add(row, m.noise_db, e.result as SymbolsResult); });
    };

    const publish = (row: Row) => {
      if (!curve || curve.measured.length + curve.theory.length === 0) return;
      const audio = row.answers === 'audio';
      ctx.chart({
        title: audio ? `${row.name}: SINAD over the noise` : `${row.name}: symbol error rate over the noise`,
        x: { label: audio ? 'signal over noise in the band, dB' : 'Es/N0, dB' },
        y: audio ? { label: 'SINAD, dB' } : { label: 'symbol error rate', log: true },
        series: [
          { name: 'measured', points: curve.measured, kind: 'scatter', size: 9 },
          ...(curve.theory.length ? [{ name: 'theory', points: curve.theory }] : []),
        ],
      });
    };

    let last = '';
    return {
      setup() {},
      draw() {
        const row = chosen(params);
        const req = request(params, ctx.seed, row);
        const key = toolOf(row) + JSON.stringify(req);
        if (!ctx.thumbnail) {
          if (key !== last) { last = key; curve = { row, measured: [], theory: [] }; }
          ask(row, req);
        }
        const fresh = calls.answered === key;
        const result = fresh && calls.answer?.ok ? calls.answer.result : null;
        if (result && curve && row.answers !== 'echo' && !curve.measured.some(([x]) => x === req.noise_db)) add(row, req.noise_db, result as SymbolsResult);

        const W = ctx.width; const H = ctx.height; const size = Math.max(11, Math.min(14, W / 55));
        const pal = ctx.palette();
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.6); const faint: RGB = mix(ctx.bg, ctx.fg, 0.16);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.8) : ramp(pal, 0.25);
        p.background(...ctx.bg);
        const pad = size * 1.2; const narrow = W < NARROW;
        const title = (text: string, x: number, y: number) => { p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.TOP);
          wrapLines(text, W - x - pad, (s) => p.textWidth(s)).forEach((line, i) => p.text(line, x, y + i * size * LEADING)); };
        const wave = (xs: number[], x0: number, y0: number, w: number, h: number, color: RGB) => {
          const most = Math.max(1e-9, ...xs.map(Math.abs));
          p.stroke(...faint); p.strokeWeight(1); p.line(x0, y0 + h / 2, x0 + w, y0 + h / 2);
          p.noFill(); p.stroke(...color); p.strokeWeight(1.5); p.beginShape();
          xs.forEach((v, i) => p.vertex(x0 + (w * i) / Math.max(1, xs.length - 1), y0 + h / 2 - (0.46 * h * v) / most));
          p.endShape();
        };
        const plane = (points: Pair[], table: Pair[], joined: boolean, x0: number, y0: number, side: number) => {
          const most = 1.4 * Math.max(1e-9, ...table.flat().map(Math.abs), ...(table.length ? [] : points.flat().map(Math.abs)));
          const at = ([i, q]: Pair): Pair => [x0 + side / 2 + (side / 2) * Math.max(-1, Math.min(1, i / most)), y0 + side / 2 - (side / 2) * Math.max(-1, Math.min(1, q / most))];
          p.noFill(); p.stroke(...faint); p.strokeWeight(1); p.rect(x0, y0, side, side);
          p.line(x0, y0 + side / 2, x0 + side, y0 + side / 2); p.line(x0 + side / 2, y0, x0 + side / 2, y0 + side);
          if (joined) {
            p.stroke(...ink); p.beginShape(); points.forEach((z) => p.vertex(...at(z))); p.endShape();
          } else {
            p.stroke(...ink); p.strokeWeight(points.length > 400 ? 2.5 : 4); points.forEach((z) => p.point(...at(z)));
            p.stroke(...ctx.fg); p.strokeWeight(1);
            const arm = Math.max(1.5, Math.min(4, side / 40 / Math.sqrt(Math.max(1, table.length / 16))));
            table.forEach((z) => { const [x, y] = at(z); p.line(x - arm, y, x + arm, y); p.line(x, y - arm, x, y + arm); });
          }
        };

        const eyes = (r: SymbolsResult, x0: number, y0: number, w: number, h: number) => {
          const step = r.samples_per_symbol; const each = h / 2; const signal = begun(r.signal);
          for (const k of [0, 1]) {
            const pieces = eye(signal.map((z) => z[k]), step, 2 * step); const y = y0 + k * each;
            const most = 1.05 * pieces.reduce((m, xs) => xs.reduce((a, v) => Math.max(a, Math.abs(v)), m), 1e-9);
            p.stroke(...faint); p.strokeWeight(1); p.noFill(); p.rect(x0, y, w, each - size * 0.6); p.line(x0 + w / 2, y, x0 + w / 2, y + each - size * 0.6);
            p.stroke(...ink, pieces.length > 40 ? 70 : 150);
            for (const xs of pieces) { p.beginShape(); xs.forEach((v, i) => p.vertex(x0 + (w * i) / (2 * step), y + ((each - size * 0.6) / 2) * (1 - v / most))); p.endShape(); }
            p.noStroke(); p.fill(...dim); p.textSize(size); p.textAlign(p.LEFT, p.TOP); p.text(k ? 'Q' : 'I', x0 + 4, y + 3);
          }
        };
        const spectrum = (signal: Pair[], rate: number, unit: string, x0: number, y0: number, w: number, h: number) => {
          const req = spectrumOf(signal, rate);
          p.noStroke(); p.fill(...dim); p.textSize(size); p.textAlign(p.LEFT, p.TOP);
          if (!req) { p.text('the signal is too short for a spectrum', x0, y0, w, h); return; }
          analysis.ask(SPECTRUM, req, [], () => undefined, key);
          const said = analysis.answered === key ? analysis.answer : null;
          if (!said?.ok) { p.text(analysis.failed ?? said?.error.message ?? 'the spectrum is being computed', x0, y0, w, h); return; }
          const { db, first_hz, bin_hz } = said.result; const top = Math.max(...db); const low = h - size * 1.6;
          const y = (v: number) => y0 + low * Math.min(1, (top + 3 - v) / DEEP);
          p.textAlign(p.LEFT, p.BOTTOM);
          for (let d = 0; d < DEEP; d += 20) { p.stroke(...faint); p.strokeWeight(1); p.line(x0, y(top - d), x0 + w, y(top - d)); p.noStroke(); p.text(`${d ? -d : 0} dB`, x0 + 3, y(top - d) + size * 1.3); }
          p.noFill(); p.stroke(...ink); p.strokeWeight(1.5); p.beginShape();
          db.forEach((v, i) => p.vertex(x0 + (w * i) / (db.length - 1), y(v))); p.endShape();
          p.noStroke(); p.fill(...dim); const edge = (hz: number) => Number(hz.toPrecision(3)).toString();
          p.textAlign(p.LEFT, p.BOTTOM); p.text(edge(first_hz), x0, y0 + h);
          p.textAlign(p.CENTER, p.BOTTOM); p.text(unit, x0 + w / 2, y0 + h);
          p.textAlign(p.RIGHT, p.BOTTOM); p.text(edge(first_hz + bin_hz * (db.length - 1)), x0 + w, y0 + h);
        };

        const rows: Stat[] = [{ label: R.scheme, value: `${row.name}, ${row.family_name.toLowerCase()}${row.order ? `, ${row.order} symbols` : ''}; ${row.source}` }];
        const waiting = calls.failed ? `no answer: ${calls.failed}` : fresh && calls.answer && !calls.answer.ok ? `refused, ${calls.answer.error.reason}: ${calls.answer.error.message}`
          : ctx.thumbnail ? 'open the plate to send it' : 'sending and receiving in the capability worker';
        if (!result) {
          title(row.name, pad, pad);
          p.fill(...dim); p.text(waiting, pad, pad + size * 1.8, W - 2 * pad, H);
          ctx.stats([...rows, { label: R.receiver, value: waiting }]);
          return;
        }
        ctx.stats([...rows, { label: R.receiver, value: `${toolOf(row)}${calls.busy ? '; the curve is being measured' : ''}` }, ...readouts(row, result)]);
        publish(row);

        const top = pad + size * 1.6;
        const side = narrow ? Math.min(W - 2 * pad, H * 0.5) : Math.min(H - top - pad, W * 0.46);
        const x1 = narrow ? pad : pad * 2 + side; const w1 = W - x1 - pad;
        let y1 = narrow ? top + side + size : pad;
        const left = H - y1 - pad;
        const shows = figure(params, row);
        if (row.answers === 'echo') {
          const r = result as EchoResult;
          title(shows === 'spectrum' ? 'The spectrum of what came back' : 'The first samples that came back, I', pad, pad);
          if (shows === 'spectrum') spectrum(r.signal, r.rate_hz, 'Hz from the carrier', pad, top, W - 2 * pad, H * 0.35);
          else wave(r.signal.map((z) => z[0]), pad, top, W - 2 * pad, H * 0.35, ink);
          const y = H * 0.68; const there = req.metres as number; const span = Math.max(r.farthest_m, there) * 1.05;
          const fx = (m: number) => pad + ((W - 2 * pad) * m) / span;
          title(`Distance, 0 to ${span.toFixed(0)} m: the target below the line, what the radar saw above it`, pad, y - size * 4.5);
          p.stroke(...dim); p.strokeWeight(1); p.line(pad, y, W - pad, y);
          p.stroke(...faint); p.line(fx(r.farthest_m), y - size * 2, fx(r.farthest_m), y + size * 2);
          p.noStroke(); p.fill(...dim); p.triangle(fx(there), y + 3, fx(there) - 6, y + 14, fx(there) + 6, y + 14);
          if (r.metres !== null) { p.fill(...ink); p.triangle(fx(r.metres), y - 3, fx(r.metres) - 6, y - 14, fx(r.metres) + 6, y - 14); }
          return;
        }
        if (row.answers === 'audio') {
          const r = result as AudioResult;
          title(shows === 'spectrum' ? 'The spectrum received' : 'The signal in the plane, I across, Q up', pad, pad);
          if (shows === 'spectrum') spectrum(r.signal, r.rate_hz, 'Hz from the carrier', pad, top, side, side);
          else plane(r.signal.slice(0, 480), [], true, pad, top, side);
          const heard = [r.heard, ...(r.heard_below ? [r.heard_below] : [])];
          const h = left / (heard.length + 1);
          title('The signal, I', x1, y1); wave(r.signal.slice(0, 480).map((z) => z[0]), x1, y1 + size * 1.4, w1, h - size * 2, dim); y1 += h;
          for (const one of heard) { title(`Heard: ${one.tone_hz} Hz`, x1, y1); wave(one.audio.slice(0, 480), x1, y1 + size * 1.4, w1, h - size * 2, ink); y1 += h; }
          return;
        }
        const r = result as SymbolsResult;
        const points = r.points.length > 0;
        if (shows === 'eye') {
          title('The eye: two symbols, laid over each other', pad, pad);
          eyes(r, pad, top, side, side);
        } else if (shows === 'spectrum') {
          title('The spectrum received', pad, pad);
          spectrum(r.signal, r.samples_per_symbol, 'symbol rates from the carrier', pad, top, side, side);
        } else {
          title(points ? 'What the receiver decides on, and the table' : 'The signal in the plane, I across, Q up', pad, pad);
          plane(points ? r.points : r.signal, r.table, !points, pad, top, side);
        }
        const h = left * 0.42;
        const shown = r.signal.slice(0, Math.max(64, Math.min(r.signal.length, 24 * r.samples_per_symbol)));
        title('The signal received, I', x1, y1); wave(shown.map((z) => z[0]), x1, y1 + size * 1.4, w1, h - size * 2, ink); y1 += h;
        // each symbol a cell; a wrong one stands out by its height as well as its colour
        const wrong = r.sent.map((s, i) => s !== r.received[i]);
        const cell = Math.max(5, Math.min(12, Math.sqrt((w1 * Math.max(1, H - y1 - pad - size * 1.8)) / r.sent.length)));
        const across = Math.max(1, Math.floor(w1 / cell)); const down = Math.max(1, Math.floor((H - y1 - pad - size * 1.8) / cell));
        const n = Math.min(r.sent.length, across * down);
        title(`The first ${n} symbols, the wrong ones full`, x1, y1); y1 += size * 1.8;
        p.noStroke();
        for (let i = 0; i < n; i++) {
          const x = x1 + (i % across) * cell; const y = y1 + Math.floor(i / across) * cell;
          p.fill(...(wrong[i] ? ctx.fg : faint));
          if (wrong[i]) p.rect(x, y, cell - 1, cell - 1); else p.rect(x + cell * 0.3, y + cell * 0.3, cell * 0.35, cell * 0.35);
        }
      },
    };
  },
};

export default modulation;
