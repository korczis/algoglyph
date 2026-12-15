// FM reception, measured: a broadcast station synthesised, received and measured by the Rust
// kernel of the capability algoglyph.dsp.fm-receive (through ./engine, in the capability worker).
// The reader sets the noise, the two tones, stereo and RDS; the plate draws the multiplex the
// station sends (from the controls: the standard's layout, not a measurement) above what the
// receiver measured, and every answered run adds its SINAD and separation to the chart, so
// raising the noise traces the receiver's threshold one run at a time.
import { mix, paletteParam, ramp, type RGB } from '../../../src/core/palette';
import { bool, num, type Chart, type Params, type PlateCode, type Stat } from '../../../src/core/plate';
import { TOOL, WorkerCall, type Reception, type StationRequest } from './engine';

/** The readouts, by label. */
export const R = {
  station: 'Station',
  left: 'SINAD, left tone',
  right: 'SINAD, right tone',
  separation: 'Stereo separation',
  snr: "Audio SNR, the receiver's estimate",
  pilot: 'Pilot',
  share: 'Stereo share',
  level: 'S-meter',
  rds: 'RDS',
  receiver: 'Receiver',
} as const;

/** What the station sends besides the controls (the kernel's own defaults where it has them). */
export const STATION = {
  seconds: 2, rate_hz: 400_000, deviation_hz: 40_000, level_dbfs: -10, tau_us: 50 as const,
  rds: { pi: 0xc0de, pty: 10, ps: 'GLYPH FM', rt: '' },
};
/** The multiplex's frequencies, in kHz: the pilot, the L−R subcarrier and RDS's subcarrier. */
const PILOT = 19;
const SUB = 38;
const RDS = 57;
/** The dB scale the measured bars share. */
const BAR_MAX = 90;

const db = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v.toFixed(2)} dB`);

/** The request the controls make; mono sends the left tone alone, as the contract requires. */
export function request(params: Params, seed: number): StationRequest {
  const stereo = bool(params, 'stereo');
  return {
    contract_version: 1, seconds: STATION.seconds, rate_hz: STATION.rate_hz, stereo,
    left_hz: num(params, 'left_hz'), right_hz: stereo ? num(params, 'right_hz') : 0,
    deviation_hz: STATION.deviation_hz, level_dbfs: STATION.level_dbfs, noise_dbfs: num(params, 'noise_dbfs'),
    tau_us: STATION.tau_us, seed: (seed >>> 0) || 1, ...(bool(params, 'rds') ? { rds: STATION.rds } : {}),
  };
}

/** The station without its noise: runs of one station share a curve on the chart. */
const stationKey = (q: StationRequest) => JSON.stringify({ ...q, noise_dbfs: 0 });

/** The readouts of one answer. */
export function readouts(q: StationRequest, r: Reception): Stat[] {
  const rds = r.rds;
  return [
    { label: R.left, value: db(r.left.sinad_db) },
    { label: R.right, value: r.right ? db(r.right.sinad_db) : q.stereo ? 'no right tone sent' : 'mono: no right channel' },
    { label: R.separation, value: r.separation_db === null ? 'mono: none' : db(r.separation_db) },
    { label: R.snr, value: db(r.audio_snr_db) },
    { label: R.pilot, value: `${r.pilot_locked ? 'locked' : 'not locked'}, level ${r.pilot_level.toFixed(4)} of 75 kHz` },
    { label: R.share, value: `${(100 * r.stereo_share).toFixed(1)} % of L−R mixed in` },
    { label: R.level, value: `${r.level_dbfs.toFixed(2)} dBFS` },
    {
      label: R.rds,
      value: !q.rds ? 'not sent'
        : `${rds.synced ? 'synced' : 'no sync'}; PI ${rds.pi === null ? '—' : rds.pi.toString(16).toUpperCase()}, name ${rds.ps === null ? '—' : `"${rds.ps}"`}; ${rds.groups} groups, ${rds.block_errors} of ${rds.blocks} blocks failed`,
    },
  ];
}

export const fmQuadratureDemodulation: PlateCode = {
  id: 'fm-quadrature-demodulation',
  mode: '2d',
  aspect: 16 / 10,
  aspectAt: (width) => (width < 640 ? 4 / 5 : 16 / 10),
  thumbnailFrames: 2,
  params: [
    { kind: 'range', key: 'noise_dbfs', label: 'Noise over the IQ band (dBFS)', min: -90, max: -5, step: 1, value: -60,
      hint: 'The carrier sits at −10 dBFS; raise the noise towards it and watch the measures fall.' },
    { kind: 'range', key: 'left_hz', label: 'Left tone (Hz)', min: 100, max: 15000, step: 100, value: 1000 },
    { kind: 'range', key: 'right_hz', label: 'Right tone (Hz; 0 leaves the right channel silent)', min: 0, max: 15000, step: 100, value: 3000,
      hint: 'Sent in stereo only; at least 200 Hz from the left tone, or the kernel refuses the request.' },
    { kind: 'toggle', key: 'stereo', label: 'Stereo: the 19 kHz pilot and L−R on 38 kHz', value: true },
    { kind: 'toggle', key: 'rds', label: 'RDS: the name GLYPH FM on 57 kHz', value: true },
    paletteParam('abyss'),
  ],
  pace: { kind: 'still', why: 'one reception measured per setting: the kernel receives two seconds of the station in the worker and the plate draws what it measured; nothing in it moves' },
  create(p, ctx) {
    const params = ctx.params;
    const rx = new WorkerCall<StationRequest, Reception>(TOOL);
    /** Every answered run of the current station, by its noise. */
    let history = new Map<number, Reception>();
    let station = '';
    let charted = '';

    const sync = (q: StationRequest) => {
      const key = stationKey(q);
      if (key !== station) { station = key; history = new Map(); }
      // the gallery's thumbnail draws the multiplex only: no worker for a card
      if (!ctx.thumbnail) rx.ask(q);
    };

    const chart = () => {
      if (!rx.answered || rx.answered === charted || !rx.answer?.ok) return;
      charted = rx.answered;
      const q = JSON.parse(rx.answered) as StationRequest;
      if (stationKey(q) !== station) return;
      history.set(q.noise_dbfs, rx.answer.result);
      const runs = [...history.entries()].sort((a, b) => a[0] - b[0]);
      const series: Chart['series'] = [
        { name: 'SINAD, left', points: runs.map(([n, r]) => [n, r.left.sinad_db]) },
      ];
      if (runs.some(([, r]) => r.right)) series.push({ name: 'SINAD, right', points: runs.flatMap(([n, r]) => (r.right ? [[n, r.right.sinad_db] as [number, number]] : [])) });
      if (runs.some(([, r]) => r.separation_db !== null)) series.push({ name: 'separation', points: runs.flatMap(([n, r]) => (r.separation_db === null ? [] : [[n, r.separation_db] as [number, number]])) });
      ctx.chart({ title: 'Your runs of this station: the measures against the noise', x: { label: 'noise over the IQ band (dBFS)' }, y: { label: 'dB' }, series });
    };

    const stats = (q: StationRequest): Stat[] => {
      const rows: Stat[] = [{
        label: R.station,
        value: `${q.stereo ? 'stereo' : 'mono'}, left ${q.left_hz} Hz${q.right_hz ? `, right ${q.right_hz} Hz` : ''}${q.rds ? ', RDS' : ''}; noise ${q.noise_dbfs} dBFS against a carrier at ${q.level_dbfs} dBFS`,
      }];
      const now = rx.answered === JSON.stringify(q);
      if (rx.failed && !rx.answer) return [...rows, { label: R.receiver, value: `no answer: ${rx.failed}` }];
      if (!rx.answer) return [...rows, { label: R.receiver, value: `receiving ${q.seconds} s of the station in the capability worker` }];
      if (!rx.answer.ok) return [...rows, { label: R.receiver, value: `refused, ${rx.answer.error.reason}: ${rx.answer.error.message}` }];
      const shown = JSON.parse(rx.answered!) as StationRequest;
      return [
        ...rows,
        { label: R.receiver, value: now ? `${TOOL}: ${rx.answer.result.iq_samples} IQ samples in, ${rx.answer.result.audio_samples} audio samples per channel out` : 'receiving the new setting; the readouts are of the last run' },
        ...readouts(shown, rx.answer.result),
      ];
    };

    return {
      setup() {},
      draw() {
        const q = request(params, ctx.seed);
        sync(q);
        chart();
        const pal = ctx.palette();
        const W = ctx.width; const H = ctx.height;
        const size = Math.max(10, Math.min(14, W / 55));
        const dim: RGB = mix(ctx.bg, ctx.fg, 0.45);
        const ink: RGB = ctx.theme === 'dark' ? ramp(pal, 0.8) : ramp(pal, 0.25);
        const soft: RGB = mix(ctx.bg, ink, 0.55);
        p.background(...ctx.bg);

        // the multiplex the station sends, 0 to 60 kHz: drawn from the controls, not measured
        const x0 = size * 3; const x1 = W - size * 1.5;
        const top = size * 2.4; const base = H * 0.42;
        const fx = (khz: number) => x0 + ((x1 - x0) * khz) / 60;
        const hy = (a: number) => base - (base - top) * a;
        p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('Sent: the stereo multiplex (its layout, from the controls)', x0, top - size * 0.6);
        p.stroke(...dim); p.strokeWeight(1);
        p.line(x0, base, x1, base);
        p.noStroke(); p.fill(...dim); p.textAlign(p.CENTER, p.TOP); p.textSize(size * 0.85);
        for (const k of [0, 15, 19, 38, 57]) p.text(`${k}`, fx(k), base + size * 0.3);
        p.textAlign(p.RIGHT, p.TOP); p.text('kHz', x1, base + size * 1.4);
        const stem = (khz: number, a: number, c: RGB, w = 3) => { p.stroke(...c); p.strokeWeight(w); p.line(fx(khz), base, fx(khz), hy(a)); };
        const tones = [q.left_hz, q.right_hz].filter((t) => t > 0).map((t) => t / 1000);
        for (const t of tones) stem(t, 0.9, ink);
        if (q.stereo) {
          for (const t of tones) { stem(SUB - t, 0.45, soft); stem(SUB + t, 0.45, soft); }
          stem(PILOT, 0.12, ctx.fg, 2);
        }
        if (q.rds) { p.noStroke(); p.fill(...soft); p.rect(fx(RDS - 2.4), hy(0.06), fx(RDS + 2.4) - fx(RDS - 2.4), base - hy(0.06)); }
        p.noStroke(); p.fill(...dim); p.textAlign(p.CENTER, p.BOTTOM); p.textSize(size * 0.85);
        p.text(q.stereo ? 'L+R' : 'mono', fx(7.5), hy(0.5));
        if (q.stereo) { p.text('pilot', fx(PILOT), hy(0.12) - size * 0.2); p.text('L−R', fx(SUB), hy(0.45) - size * 1.2); }
        if (q.rds) p.text('RDS', fx(RDS), hy(0.06) - size * 0.2);

        // what the receiver measured, on one dB scale
        const y0 = H * 0.52;
        p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
        p.text('Received and measured by the kernel', x0, y0);
        const answer = rx.answer?.ok ? rx.answer.result : null;
        const stale = !!answer && rx.answered !== JSON.stringify(q);
        const bars: [string, number | null][] = answer
          ? [['SINAD left', answer.left.sinad_db], ['SINAD right', answer.right?.sinad_db ?? null], ['separation', answer.separation_db], ['audio SNR', answer.audio_snr_db]]
          : [];
        const label = size * 8;
        const bx = x0 + label; const bw = Math.max(10, x1 - bx - size * 5);
        const rowH = Math.max(size * 1.6, (H * 0.3) / 5);
        bars.forEach(([name, v], i) => {
          const y = y0 + size * 0.6 + i * rowH;
          p.noStroke(); p.fill(...ctx.fg); p.textAlign(p.LEFT, p.CENTER); p.text(name, x0, y + rowH * 0.35);
          p.fill(...mix(ctx.bg, ctx.fg, 0.1)); p.rect(bx, y, bw, rowH * 0.7);
          if (v === null) { p.fill(...dim); p.text('—', bx + size * 0.4, y + rowH * 0.35); return; }
          p.fill(...(stale ? soft : ink)); p.rect(bx, y, (bw * Math.min(BAR_MAX, Math.max(0, v))) / BAR_MAX, rowH * 0.7);
          p.fill(...ctx.fg); p.textAlign(p.RIGHT, p.CENTER); p.text(`${v.toFixed(1)} dB`, x1, y + rowH * 0.35);
        });
        const ly = y0 + size * 0.6 + 4 * rowH + size * 0.4;
        p.noStroke(); p.textAlign(p.LEFT, p.TOP); p.fill(...ctx.fg);
        if (answer) {
          p.fill(...(answer.pilot_locked ? ink : dim)); p.circle(x0 + size * 0.5, ly + size * 0.6, size);
          p.fill(...ctx.fg);
          p.text(`pilot ${answer.pilot_locked ? 'locked' : 'not locked'}`, x0 + size * 1.4, ly);
          p.text(q.rds ? `RDS name: ${answer.rds.ps === null ? '(not yet decoded)' : answer.rds.ps}` : 'RDS not sent', x0 + label, ly);
        } else {
          p.fill(...dim);
          p.text(rx.failed ? `no answer from the worker: ${rx.failed}` : rx.answer && !rx.answer.ok ? `refused: ${rx.answer.error.message}` : ctx.thumbnail ? 'open the plate to receive it' : 'receiving…', x0, ly);
        }
        if (stale || (rx.busy && !answer)) { p.fill(...dim); p.textAlign(p.RIGHT, p.TOP); p.text('receiving the new setting…', x1, ly); }
        ctx.stats(stats(q));
      },
    };
  },
};

export default fmQuadratureDemodulation;
