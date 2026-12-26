// A burst of on-off keying found and measured: the Rust kernel of algoglyph.dsp.ook-bursts puts a
// keyed carrier on the air in noise, receives the band without being told of it, and answers what
// it saw at the carrier (through ./engine, in the capability worker). On one time axis the plate
// draws the level against the opening threshold, the envelope with its cut, and the runs sent
// beside the runs received with the error of each in microseconds.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { num, str, type Chart, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import {
  BITS, burstAt, decode, errors, keyed, mean, standing, TOOL, WorkerCall, worst,
  type Band, type BandRequest, type ReadBurst,
} from './engine';

/** The readouts, by label. */
export const R = {
  sent: 'Sent',
  receiver: 'Receiver',
  frames: 'Frames over the opening level',
  opened: 'Places opened in the band',
  burst: 'Burst received',
  snr: 'Pulses over gaps, in the envelope',
  runs: 'Runs received',
  worst: 'Worst error of a run',
  mean: 'Mean error of the runs',
  code: 'Code read',
} as const;

/** The band besides the controls: the carrier on a bin's centre, the burst after the noise is learnt. */
export const BAND = { rate_hz: 1_000_000, hz: 125_000, level_dbfs: -20, start_s: 0.008, after_s: 0.004 };
/** A burst this near the carrier, in Hz, is the transmitter's: what the receiver takes for one. */
const NEAR_HZ = 75_000;

/** The request the controls make. */
export function request(params: Params, seed: number): BandRequest {
  const runs = keyed(num(params, 'code'), num(params, 'unit_us'));
  const seconds = BAND.start_s + runs.reduce((s, r) => s + r, 0) * 1e-6 + BAND.after_s;
  return {
    contract_version: 1,
    transmitters: [{ hz: BAND.hz, level_dbfs: BAND.level_dbfs, start_s: BAND.start_s, runs_us: runs }],
    rate_hz: BAND.rate_hz, seconds: Math.round(seconds * 1e6) / 1e6,
    noise_dbfs: BAND.level_dbfs - num(params, 'over_db'),
    seed: (seed >>> 0) || 1, opens_db: num(params, 'opens_db'), watch_hz: BAND.hz,
  };
}

const sentOf = (q: BandRequest) => q.transmitters[0].runs_us;
const overOf = (q: BandRequest) => BAND.level_dbfs - q.noise_dbfs;
const us = (v: number) => `${v.toFixed(1)} µs`;
const bits = (code: number) => code.toString(2).padStart(BITS, '0');
/** The band without its noise: runs that differ in it alone share a curve on the chart. */
const bandKey = (q: BandRequest) => JSON.stringify({ ...q, noise_dbfs: 0 });

/** The readouts of one answer. */
export function readouts(q: BandRequest, r: Band): Stat[] {
  const sent = sentOf(q);
  const b = burstAt(r.bursts, BAND.hz, NEAR_HZ);
  const rows: Stat[] = [
    { label: R.frames, value: `${standing(r.watched)} of ${r.watched.level_dbfs.length}` },
    { label: R.opened, value: `${r.opened}` },
  ];
  if (!b) return [...rows, { label: R.burst, value: 'none' }];
  const e = errors(sent, b.runs_us);
  const code = decode(b.runs_us);
  return [
    ...rows,
    { label: R.burst, value: `at ${(b.at_s * 1e3).toFixed(1)} ms, ${(b.hz / 1e3).toFixed(1)} kHz from the centre, ${b.level_dbfs} dBFS` },
    { label: R.snr, value: `${b.snr_db} dB` },
    { label: R.runs, value: `${b.runs_us.length} of ${sent.length}` },
    { label: R.worst, value: e ? us(worst(e)) : 'not paired: the numbers of runs differ' },
    { label: R.mean, value: e ? us(mean(e)) : 'not paired' },
    { label: R.code, value: code === null ? 'unreadable: a run is lost or split' : `${bits(code)}, ${code === decode(sent) ? 'as sent' : 'not as sent'}` },
  ];
}

export const onOffKeyedBursts: PlateCode = {
  id: 'on-off-keyed-bursts',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 2,
  params: [
    { kind: 'range', key: 'over_db', label: "Pulse over the whole band's noise (dB)", min: -15, max: 40, step: 1, value: 15,
      hint: 'The band is 1 MHz wide and the filter keeps a small part of its noise, so a pulse below 0 dB may still be read.' },
    { kind: 'range', key: 'unit_us', label: 'Pulse unit (µs)', min: 60, max: 600, step: 10, value: 350,
      hint: 'A one is a pulse of three units and a gap of one, a zero the other way round.' },
    { kind: 'range', key: 'opens_db', label: "Opening threshold over a bin's noise (dB)", min: 6, max: 40, step: 1, value: 13,
      hint: 'What stands this far out of its own noise is followed: too low follows noise, too high hears nothing.' },
    { kind: 'range', key: 'code', label: 'Code sent (8 bits)', min: 0, max: 255, step: 1, value: 178 },
    { kind: 'select', key: 'view', label: 'Time shown', value: 'whole', cosmetic: true,
      options: [{ value: 'whole', label: 'The whole record' }, { value: 'edges', label: 'The first bits, edge by edge' }] },
    paletteParam('abyss'),
  ],
  pace: { kind: 'still', why: 'one burst received per setting: the kernel answers what it saw and the plate draws it; nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    const rx = new WorkerCall<BandRequest, Band>(TOOL);
    /** The errors of every paired run of the current band, by the pulse's level over the noise. */
    let history = new Map<number, number[]>();
    let band = '';
    let charted = '';

    const sync = (q: BandRequest) => {
      const key = bandKey(q);
      if (key !== band) { band = key; history = new Map(); }
      // the gallery's thumbnail draws what is sent only: no worker for a card
      if (!ctx.thumbnail) rx.ask(q);
    };

    const chart = () => {
      if (!rx.answered || rx.answered === charted || !rx.answer?.ok) return;
      charted = rx.answered;
      const q = JSON.parse(rx.answered) as BandRequest;
      if (bandKey(q) !== band) return;
      const b = burstAt(rx.answer.result.bursts, BAND.hz, NEAR_HZ);
      const e = b && errors(sentOf(q), b.runs_us);
      if (!e) return;
      history.set(overOf(q), e);
      const runs = [...history.entries()].sort((x, y) => x[0] - y[0]);
      const series: Chart['series'] = [
        { name: 'worst error', points: runs.map(([n, v]) => [n, worst(v)]) },
        { name: 'mean error', points: runs.map(([n, v]) => [n, mean(v)]) },
      ];
      ctx.chart({ title: 'Your runs of this burst: the error against the noise', x: { label: "pulse over the whole band's noise (dB)" }, y: { label: 'µs' }, series });
    };

    const stats = (q: BandRequest): Stat[] => {
      const rows: Stat[] = [{
        label: R.sent,
        value: `${bits(num(params, 'code'))} in ${sentOf(q).length} runs of ${num(params, 'unit_us')} µs units, ${overOf(q)} dB over the band's noise`,
      }];
      if (rx.failed && !rx.answer) return [...rows, { label: R.receiver, value: `no answer: ${rx.failed}` }];
      if (!rx.answer) return [...rows, { label: R.receiver, value: 'receiving the band in the capability worker' }];
      if (!rx.answer.ok) return [...rows, { label: R.receiver, value: `refused, ${rx.answer.error.reason}: ${rx.answer.error.message}` }];
      const shown = JSON.parse(rx.answered!) as BandRequest;
      const now = rx.answered === JSON.stringify(q);
      return [
        ...rows,
        { label: R.receiver, value: now ? `${TOOL}: ${(q.seconds * 1e3).toFixed(1)} ms of the band` : 'receiving the new setting; the readouts are of the last run' },
        ...readouts(shown, rx.answer.result),
      ];
    };

    return {
      setup() {},
      draw() {
        const live = request(params, ctx.seed);
        sync(live);
        chart();
        const answer = rx.answer?.ok ? rx.answer.result : null;
        // everything drawn is of one request: the answered one once there is an answer
        const q = answer ? JSON.parse(rx.answered!) as BandRequest : live;
        const stale = !!answer && rx.answered !== JSON.stringify(live);
        const sent = sentOf(q);
        const got: ReadBurst | null = answer && burstAt(answer.bursts, BAND.hz, NEAR_HZ);

        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = Math.max(10, Math.min(14, W / 55));
        const small = Math.max(10, size * 0.85);
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.55);
        const grid: RGB = mix(ctx.bg, ctx.fg, 0.2);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.8) : ramp(pal, 0.25);
        const soft: RGB = mix(ctx.bg, ink, 0.55);
        const main = stale ? soft : ink;
        p.background(...ctx.bg);

        const x0 = size * 3.4; const x1 = W - size;
        const start = BAND.start_s * 1e6;
        const unit = sent[0];
        const [t0, t1] = str(params, 'view') === 'edges'
          ? [start - unit, start + 17 * unit] : [0, q.seconds * 1e6];
        const fx = (t: number) => x0 + ((x1 - x0) * (t - t0)) / (t1 - t0);
        const cx = (t: number) => Math.min(x1, Math.max(x0, fx(t)));
        const title = (text: string, y: number) => {
          p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM); p.text(text, x0, y);
        };
        const tick = (text: string, y: number) => {
          p.noStroke(); p.fill(...dim); p.textSize(small); p.textAlign(p.RIGHT, p.CENTER); p.text(text, x0 - size * 0.3, y);
        };
        const wait = (y: number) => {
          p.noStroke(); p.fill(...dim); p.textSize(size); p.textAlign(p.LEFT, p.TOP);
          p.text(rx.failed ? `no answer from the worker: ${rx.failed}` : rx.answer && !rx.answer.ok ? `refused: ${rx.answer.error.message}`
            : ctx.thumbnail ? 'open the plate to receive it' : 'receiving…', x0, y);
        };
        const w = answer?.watched;

        // the level at the carrier, frame by frame, against the level that opens a burst
        const aTop = size * 1.8; const aBase = H * 0.27;
        title('Level at the carrier and the level that opens (dBFS)', aTop - size * 0.3);
        if (w) {
          const known = w.opens_dbfs.filter((v): v is number => v !== null);
          const lo = Math.min(...w.level_dbfs, ...known) - 3; const hi = Math.max(...w.level_dbfs, ...known) + 3;
          const fy = (v: number) => aBase - ((aBase - aTop) * (v - lo)) / (hi - lo);
          for (let v = Math.ceil(lo / 20) * 20; v < hi; v += 20) {
            p.stroke(...grid); p.strokeWeight(1); p.line(x0, fy(v), x1, fy(v)); tick(`${v}`, fy(v));
          }
          w.level_dbfs.forEach((v, i) => {
            const a = i * w.frame_us; const b = a + w.frame_us;
            if (b < t0 || a > t1) return;
            const opens = w.opens_dbfs[i];
            p.noStroke(); p.fill(...(opens !== null && v > opens ? main : grid));
            p.rect(cx(a), fy(v), cx(b) - cx(a), aBase - fy(v));
            if (opens === null) return;
            p.stroke(...ctx.fg); p.strokeWeight(1.5);
            // dashed: the first half of each frame's width
            p.line(cx(a), fy(opens), cx(a + w.frame_us * 0.6), fy(opens));
          });
        } else wait(aTop + size);

        // the envelope, the keying under it, and the cut halfway between its levels
        const bTop = H * 0.27 + size * 2.4; const bBase = H * 0.59;
        title('Envelope, and the cut at half its height', bTop - size * 0.3);
        const full = 10 ** (BAND.level_dbfs / 20) * 1.35;
        const ey = (a: number) => bBase - (bBase - bTop) * Math.min(1, a / full);
        const on = 10 ** (BAND.level_dbfs / 20);
        p.noStroke(); p.fill(...grid);
        let t = start;
        sent.forEach((r, i) => {
          if (i % 2 === 0 && t + r > t0 && t < t1) p.rect(cx(t), ey(on), cx(t + r) - cx(t), bBase - ey(on));
          t += r;
        });
        if (w) {
          p.stroke(...main); p.strokeWeight(1.5);
          // per pixel column the lowest and the highest sample: no peak is dropped
          const from = Math.max(0, Math.floor((t0 - w.envelope_from_us) / w.envelope_step_us));
          const to = Math.min(w.envelope_dbfs.length, Math.ceil((t1 - w.envelope_from_us) / w.envelope_step_us));
          let col = -1; let lo = 0; let hi = 0; let last: [number, number] | null = null;
          const flush = () => {
            if (col < 0) return;
            if (last) p.line(last[0], last[1], col, ey(hi));
            p.line(col, ey(hi), col, ey(lo));
            last = [col, ey(lo)];
          };
          for (let i = from; i < to; i++) {
            const a = 10 ** (w.envelope_dbfs[i] / 20);
            const x = Math.round(cx(w.envelope_from_us + i * w.envelope_step_us));
            if (x !== col) { flush(); col = x; lo = a; hi = a; } else { lo = Math.min(lo, a); hi = Math.max(hi, a); }
          }
          flush();
        }
        if (got) {
          const high = 10 ** (got.level_dbfs / 20);
          const cut = (high + high / 10 ** (got.snr_db / 20)) / 2;
          p.stroke(...ctx.fg); p.strokeWeight(1);
          for (let x = x0; x < x1; x += 8) p.line(x, ey(cut), Math.min(x1, x + 4), ey(cut));
          tick('cut', ey(cut));
        }
        p.stroke(...dim); p.strokeWeight(1); p.line(x0, bBase, x1, bBase);

        // the runs, sent and received
        const cTop = H * 0.59 + size * 2.2; const row = Math.max(size * 1.1, H * 0.045);
        title(got ? 'Pulses and gaps, sent and received' : answer ? 'Sent; no burst was received' : 'Pulses and gaps sent', cTop - size * 0.3);
        const track = (runs: number[], from: number, y: number, c: RGB) => {
          let at = from;
          runs.forEach((r, i) => {
            if (i % 2 === 0 && at + r > t0 && at < t1) { p.noStroke(); p.fill(...c); p.rect(cx(at), y, cx(at + r) - cx(at), row); }
            at += r;
          });
          p.stroke(...grid); p.strokeWeight(1); p.line(x0, y + row, x1, y + row);
        };
        track(sent, start, cTop, dim); tick('sent', cTop + row / 2);
        const gotY = cTop + row * 1.35;
        if (got) track(got.runs_us, got.at_s * 1e6, gotY, main);
        tick('got', gotY + row / 2);

        // each received run's error, under the run
        const dTop = gotY + row + size * 2; const dBase = H - size * 2.2;
        const e = got && errors(sent, got.runs_us);
        title(e ? 'Error of each run (µs)' : got ? 'No error: the numbers of runs differ' : 'Error of each run (µs): nothing to compare', dTop - size * 0.3);
        const mid = (dTop + dBase) / 2;
        p.stroke(...dim); p.strokeWeight(1); p.line(x0, mid, x1, mid);
        if (e && got) {
          const span = Math.max(10, Math.ceil(worst(e) / 10) * 10);
          tick(`+${span}`, dTop + small / 2); tick('0', mid); tick(`−${span}`, dBase - small / 2);
          let at = got.at_s * 1e6;
          got.runs_us.forEach((r, i) => {
            const h = ((dBase - dTop) / 2) * (e[i] / span);
            const c = at + r / 2;
            if (c > t0 && c < t1) {
              p.noStroke(); p.fill(...(i % 2 === 0 ? main : dim));
              p.rect(fx(c) - 2, Math.min(mid, mid - h), 4, Math.max(1, Math.abs(h)));
            }
            at += r;
          });
        }

        // the time axis, in ms
        p.noStroke(); p.fill(...dim); p.textSize(small); p.textAlign(p.CENTER, p.TOP);
        const step = [0.5, 1, 2, 5, 10].find((s) => (t1 - t0) / 1e3 / s <= W / 70) ?? 20;
        for (let ms = Math.ceil(t0 / 1e3 / step) * step; ms * 1e3 < t1 - (t1 - t0) * 0.06; ms += step) p.text(`${ms}`, fx(ms * 1e3), H - size * 1.7);
        p.textAlign(p.RIGHT, p.TOP); p.text('ms', x1, H - size * 1.7);
        if (stale) { p.textAlign(p.RIGHT, p.TOP); p.text('receiving the new setting…', x1, bTop - size * 1.3); }
        ctx.stats(stats(live));
      },
    };
  },
};

export default onOffKeyedBursts;
