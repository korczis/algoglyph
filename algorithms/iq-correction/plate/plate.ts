// A radio's mirror images and DC, found and taken out by the Rust kernel of the capability
// algoglyph.dsp.iq-correction (through ./engine, in the capability worker). The reader drags the
// station along the band and sets the radio's faults; the plate draws the band as the radio gives
// it and, below, corrected, with the station's mirror frequency marked in both.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { bool, num, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { TOOL, WorkerCall, type Corrected, type CorrectionRequest } from './engine';

/** The readouts, by label. */
export const R = {
  radio: 'The radio',
  before: 'Image beside its station, as received',
  after: 'Image, corrected',
  gain: 'Q against I, found',
  phase: 'Q off the right angle, found',
  dc: 'DC, received and corrected',
  pairs: 'Pairs of bins trusted',
  spread: 'How far they disagree',
  corrector: 'Corrector',
} as const;

/** The band, in Hz: what a cheap USB receiver gives. */
export const RATE_HZ = 2_400_000;
/** The level of the real station the toggle puts on the mirror frequency, in dBFS. */
export const NEIGHBOUR_DBFS = -40;
/** The plots' top and bottom, in dBFS. */
const TOP_DB = 0;
const FLOOR_DB = -100;

/** The request the controls make. */
export function request(params: Params, seed: number): CorrectionRequest {
  const offset_hz = num(params, 'offset_khz') * 1000;
  const stations = [{ offset_hz, level_dbfs: num(params, 'level_dbfs') }];
  if (bool(params, 'neighbour')) stations.push({ offset_hz: -offset_hz, level_dbfs: NEIGHBOUR_DBFS });
  return {
    contract_version: 1, rate_hz: RATE_HZ, stations, noise_dbfs: num(params, 'noise_dbfs'),
    gain_db: num(params, 'gain_db'), phase_deg: num(params, 'phase_deg'), dc_i: num(params, 'dc'), dc_q: 0,
    contrast_db: num(params, 'contrast_db'), seed: (seed >>> 0) || 1,
  };
}

/** The readouts of one answer. */
export function readouts(r: Corrected): Stat[] {
  const learnt = r.pairs > 0;
  return [
    { label: R.before, value: `${r.image_before_db.toFixed(1)} dB` },
    { label: R.after, value: `${r.image_after_db.toFixed(1)} dB` },
    { label: R.gain, value: learnt ? `${r.correction.gain_db.toFixed(3)} dB` : 'nothing to learn it from' },
    { label: R.phase, value: learnt ? `${r.correction.phase_deg.toFixed(2)}°` : 'nothing to learn it from' },
    { label: R.dc, value: `${r.dc_before_dbfs.toFixed(1)} and ${r.dc_after_dbfs.toFixed(1)} dBFS` },
    { label: R.pairs, value: String(r.pairs) },
    { label: R.spread, value: r.spread_db === null ? 'none to compare' : `${r.spread_db.toFixed(1)} dB beside a station` },
  ];
}

export const iqCorrection: PlateCode = {
  id: 'iq-correction',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 2,
  params: [
    { kind: 'range', key: 'offset_khz', label: 'Station (kHz from the centre)', min: -1150, max: 1150, step: 10, value: 400,
      hint: 'Drag it along either picture; its image follows on the other side.' },
    { kind: 'range', key: 'level_dbfs', label: 'Its level (dBFS)', min: -70, max: -5, step: 1, value: -10 },
    { kind: 'range', key: 'gain_db', label: 'Q stronger than I (dB)', min: -3, max: 3, step: 0.1, value: 0.6,
      hint: 'The radio’s own mismatch: half a dB is common.' },
    { kind: 'range', key: 'phase_deg', label: 'Q off the right angle (degrees)', min: -10, max: 10, step: 0.5, value: 2.5 },
    { kind: 'range', key: 'dc', label: 'The constant in I (of full scale)', min: 0, max: 0.1, step: 0.005, value: 0.02 },
    { kind: 'range', key: 'noise_dbfs', label: 'Noise over the band (dBFS)', min: -90, max: -20, step: 1, value: -50 },
    { kind: 'range', key: 'contrast_db', label: 'Contrast asked of a pair (dB)', min: 3, max: 60, step: 1, value: 20,
      hint: 'How far one side must stand above the other before the kernel believes it is a station and its image.' },
    { kind: 'toggle', key: 'neighbour', label: 'A real station on the mirror frequency', value: false },
    paletteParam('abyss'),
  ],
  pace: { kind: 'still', why: 'one band corrected per setting: the kernel makes, spoils and corrects it in the worker and the plate draws both spectra; nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    const call = new WorkerCall<CorrectionRequest, Corrected>(TOOL);
    let span = { x0: 0, x1: 1 };
    let held = false;

    const fx = (hz: number) => span.x0 + (span.x1 - span.x0) * (hz / RATE_HZ + 0.5);
    const move = (x: number) => {
      const d = iqCorrection.params[0];
      if (!held || d.kind !== 'range') return;
      const khz = (((x - span.x0) / (span.x1 - span.x0) - 0.5) * RATE_HZ) / 1000;
      params.offset_khz = Math.min(d.max, Math.max(d.min, Math.round(khz / d.step) * d.step));
    };

    const stats = (q: CorrectionRequest): Stat[] => {
      const rows: Stat[] = [{ label: R.radio, value: `Q ${q.gain_db.toFixed(1)} dB stronger and ${q.phase_deg.toFixed(1)}° off, ${q.dc_i} added to I` }];
      if (call.failed && !call.answer) return [...rows, { label: R.corrector, value: `no answer: ${call.failed}` }];
      if (!call.answer) return [...rows, { label: R.corrector, value: 'correcting in the capability worker' }];
      if (!call.answer.ok) return [...rows, { label: R.corrector, value: `refused, ${call.answer.error.reason}: ${call.answer.error.message}` }];
      const now = call.answered === JSON.stringify(q);
      return [...rows, { label: R.corrector, value: now ? TOOL : 'correcting the new setting; the readouts are of the last band' }, ...readouts(call.answer.result)];
    };

    return {
      setup() {},
      pressed(x) { held = x >= span.x0 && x <= span.x1; move(x); },
      dragged(x) { move(x); },
      draw() {
        const q = request(params, ctx.seed);
        // the gallery's thumbnail draws the frequencies only: no worker for a card
        if (!ctx.thumbnail) call.ask(q);
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = Math.max(10, Math.min(14, W / 55));
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const faint: RGB = mix(ctx.bg, ctx.fg, 0.15);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.8) : ramp(pal, 0.25);
        const r = call.answer?.ok ? call.answer.result : null;
        const stale = !!r && call.answered !== JSON.stringify(q);
        span = { x0: size * 3.6, x1: W - size * 1.5 };
        p.background(...ctx.bg);

        const picture = (y0: number, y1: number, title: string, levels: number[] | undefined) => {
          const fy = (v: number) => y0 + ((y1 - y0) * (TOP_DB - Math.max(FLOOR_DB, Math.min(TOP_DB, v)))) / (TOP_DB - FLOOR_DB);
          p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
          p.text(title, span.x0, y0 - size * 0.4);
          p.fill(...dim); p.textSize(size * 0.85); p.textAlign(p.RIGHT, p.CENTER);
          for (let v = TOP_DB; v >= FLOOR_DB; v -= 25) {
            p.noStroke(); p.text(String(v), span.x0 - size * 0.3, fy(v));
            p.stroke(...faint); p.strokeWeight(1); p.line(span.x0, fy(v), span.x1, fy(v));
          }
          // where the station stands and where its image would
          const [at, mirror] = [fx(q.stations[0].offset_hz), fx(-q.stations[0].offset_hz)];
          p.stroke(...dim); p.strokeWeight(1);
          for (let y = y0; y < y1; y += 10) { p.line(at, y, at, Math.min(y1, y + 7)); p.line(mirror, y, mirror, Math.min(y1, y + 2)); }
          p.noStroke(); p.fill(...dim); p.textAlign(p.CENTER, p.TOP);
          for (let k = -1000; k <= 1000; k += 500) p.text(String(k), fx(k * 1000), y1 + size * 0.3);
          if (!levels || !r) return;
          p.noFill(); p.stroke(...(stale ? dim : ink)); p.strokeWeight(2);
          p.beginShape();
          levels.forEach((v, i) => p.vertex(fx(r.first_hz + i * r.bin_hz), fy(v)));
          p.endShape();
        };
        const mid = H / 2;
        picture(size * 2.2, mid - size * 1.8, 'As the radio gives it (dBFS)', r?.before_db);
        picture(mid + size * 1.6, H - size * 2.4, r ? `Corrected: the image ${r.image_before_db.toFixed(1)} → ${r.image_after_db.toFixed(1)} dB` : 'Corrected', r?.after_db);
        p.noStroke(); p.fill(...dim); p.textAlign(p.RIGHT, p.BOTTOM); p.text('kHz from the centre', span.x1, H - size * 0.1);
        if (!r) {
          p.textAlign(p.CENTER, p.CENTER);
          p.text(call.failed ? `no answer from the worker: ${call.failed}` : ctx.thumbnail ? 'open the plate to correct it' : 'correcting…', W / 2, mid * 0.5);
        } else if (stale) {
          p.textAlign(p.RIGHT, p.BOTTOM); p.text('correcting the new setting…', span.x1, size * 1.8);
        }
        ctx.stats(stats(q));
      },
    };
  },
};

export default iqCorrection;
