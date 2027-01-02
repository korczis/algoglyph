import { gaussian } from '../../../src/core/random';
import { mulberry32 } from '../../../src/engines/signal/input';
import type { SignalKernel, View, XYPanel } from '../../../src/engines/signal/trace';
import { cprDecode, cprEncode, demodulate, fields, hex, isPosition, modulate, NL, positionFrame, repair,
  syndrome } from '../../../src/kernels/signal/_adsb';

const LEAD = 24; // samples of noise before each frame
const R = 6371008.8;
/** Seconds of flight between two reports by default; the `gap` control moves it within the usual
 * 10 s pairing limit. */
export const GAP = 8;
/** A receiver pairs an even and an odd report only this many seconds apart. */
export const PAIRING = 10;

/** Great-circle distance in metres. */
export function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Received magnitude: the PPM pulses with complex Gaussian noise at the given SNR. */
function receive(f: Uint8Array, snrDb: number, rnd: () => number): Float64Array {
  const clean = modulate(f);
  const sigma = Math.sqrt(1 / 10 ** (snrDb / 10) / 2);
  return Float64Array.from({ length: LEAD + clean.length + 8 }, (_, i) => {
    const s = clean[i - LEAD] ?? 0;
    return Math.hypot(s + sigma * gaussian(rnd), sigma * gaussian(rnd));
  });
}

// An aircraft flies a seeded track and squitters even and odd position reports in turn. Each frame is received in noise, sliced into bits, checked (and if one doubtful bit is damaged,
// repaired) by its CRC-24, and every fresh even/odd pair of one address is decoded into a global position.
export const kernel: SignalKernel = {
  // three rows, the pulses and the fields over the whole width: in quarters a phone cut the words
  aspect: 1,
  params: [
    { kind: 'range', key: 'snr', label: 'Receiver SNR (dB)', min: 4, max: 30, step: 1, value: 11 },
    { kind: 'range', key: 'gap', label: 'Seconds between even and odd', min: 1, max: 10, step: 1, value: GAP },
  ],
  *run(params, seed, meter): Generator<View | null> {
    const rnd = mulberry32(seed);
    const icao = Math.floor(rnd() * 0xffffff);
    let lat = 35 + rnd() * 25; let lon = -10 + rnd() * 40;
    const heading = rnd() * 2 * Math.PI;
    const alt = 25 * Math.round((20000 + rnd() * 18000) / 25);
    const speed = 240; // m/s
    const snr = Number(params.snr);
    const gap = Number(params.gap ?? GAP);
    const truthTrack: number[] = []; const decodedTrack: number[] = [];
    const errors: [number, number][] = [];
    // the last report of each parity: whose it is, its place, and when it came, in seconds of flight
    const last: ({ icao: number; cpr: [number, number]; at: number } | undefined)[] = [undefined, undefined];
    let ok = 0; let repaired = 0; let dropped = 0;
    const frames = 24;
    const lat0 = lat; const lon0 = lon;
    for (let k = 0; k < frames; k++) {
      // time-lapse: `gap` seconds of flight between reports, so the track shows against the zones
      const d = ((speed * gap) / R) * (180 / Math.PI);
      lat += d * Math.cos(heading); lon += (d * Math.sin(heading)) / Math.cos((lat * Math.PI) / 180);
      truthTrack.push(lon, lat);
      const odd = (k % 2) as 0 | 1;
      const sent = positionFrame(icao, alt, cprEncode(lat, lon, odd), odd, meter);
      const mag = receive(sent, snr, rnd);
      const { start, frame, sure } = demodulate(mag, LEAD + 8, meter);
      const wrong = Array.from(frame).reduce((s, b, i) => s + popcount(b ^ sent[i]), 0);
      const syn = syndrome(frame, meter);
      const fixed = repair(frame, meter, sure);
      const fl = fields(frame);
      // three or more wrong bits can pass for one, and the repair then makes up a frame
      const taken = fixed !== null && isPosition(fl);
      let decoded: { lat: number; lon: number } | null = null;
      let stale = NaN; // the age of the other report, when it is too old to pair
      let status: string;
      if (!taken) {
        dropped++;
        status = fixed === null ? `CRC failed (syndrome ${syn.toString(16).toUpperCase()}), frame dropped` : `DF ${fl.df}, TC ${fl.tc}: no position, frame dropped`;
      } else {
        if (fixed >= 0) repaired++;
        ok++;
        status = fixed >= 0 ? `syndrome ${syn.toString(16).toUpperCase()}: bit ${fixed} repaired` : 'CRC remainder 0';
        last[fl.odd] = { icao: fl.icao, cpr: fl.cpr, at: k * gap };
        const other = last[1 - fl.odd];
        // a dropped frame leaves the other report a gap older: past the pairing limit the two may
        // lie in different zones, so the pair is refused rather than decoded far off
        const age = k * gap - (other?.at ?? -Infinity);
        if (other && age > PAIRING) stale = age;
        else if (other && other.icao === fl.icao) decoded = cprDecode(last[0]!.cpr, last[1]!.cpr, fl.odd);
      }
      let err = NaN;
      if (decoded) {
        err = haversine(decoded, { lat, lon });
        decodedTrack.push(decoded.lon, decoded.lat);
        errors.push([k + 1, err]);
      }
      const nl = NL(lat);
      // the CPR zone boundaries near the aircraft: latitude zones of 6° (even) and 360/59° (odd),
      // longitude zones of 360/NL (even) and 360/(NL−1) (odd) at this latitude
      const box: [number, number, number, number] = [lon0 - 6, lon0 + 6, lat0 - 3.5, lat0 + 3.5];
      const lines: XYPanel['lines'] = [];
      for (const [dl, tone] of [[6, 0.25], [360 / 59, 0.8]] as [number, number][]) {
        for (let z = Math.floor(box[2] / dl); z * dl <= box[3]; z++) lines.push({ pts: [box[0], z * dl, box[1], z * dl], tone, weight: 1, alpha: 120 });
      }
      for (const [dl, tone] of [[360 / nl, 0.25], [360 / Math.max(1, nl - 1), 0.8]] as [number, number][]) {
        for (let z = Math.floor(box[0] / dl); z * dl <= box[1]; z++) lines.push({ pts: [z * dl, box[2], z * dl, box[3]], tone, weight: 1, alpha: 120 });
      }
      lines.push({ pts: truthTrack.slice(), tone: -1, weight: 1.5, alpha: 150 });
      const dots = [];
      for (let i = 0; i + 1 < decodedTrack.length; i += 2) dots.push({ x: decodedTrack[i], y: decodedTrack[i + 1], tone: 0.6, r: 3 });
      const zoom: [number, number, number, number] = [lon0 - 0.35, lon0 + 0.35, lat0 - 0.25, lat0 + 0.25];
      const meanErr = errors.length ? errors.reduce((s, e) => s + e[1], 0) / errors.length : NaN;
      yield {
        layout: [[0], [1], [2, 3]],
        panels: [
          { kind: 'wave', title: `Frame ${k + 1}: received pulses, preamble at sample ${start}`, range: [0, 1.6],
            series: [{ name: '|r|', y: mag, tone: 0.7 }], marks: [{ at: start, label: 'preamble' }, { at: start + 16, label: 'data' }] },
          { kind: 'text', title: 'Bits, fields and parity', lines: [
            { text: hex(frame), tone: 0.7 },
            { text: `DF ${fl.df}  CA ${fl.ca}  ICAO ${fl.icao.toString(16).toUpperCase().padStart(6, '0')}  TC ${fl.tc}` },
            { text: `ALT ${Number.isFinite(fl.alt) ? fl.alt : '?'} ft  ${fl.odd ? 'odd' : 'even'} report` },
            { text: `LAT-CPR ${fl.cpr[0]}  LON-CPR ${fl.cpr[1]}` },
            { text: `${wrong} bit${wrong === 1 ? '' : 's'} damaged in reception`, tone: taken ? 0.3 : 0.95 },
            { text: status, tone: !taken ? 0.95 : 0.3 },
            { text: Number.isFinite(stale) ? `no pair: the other report is ${stale} s old` : '' },
          ] },
          { kind: 'xy', title: 'Zone borders, even and odd', range: box, equal: false, lines, dots,
            xLabel: 'longitude (°)', yLabel: 'latitude (°)' },
          { kind: 'xy', title: 'Close up: track and fixes', range: zoom, lines: [{ pts: truthTrack.slice(), tone: -1, weight: 1.5, alpha: 150 }], dots,
            xLabel: 'longitude (°)', yLabel: 'latitude (°)' },
        ],
        stats: [
          { label: 'True position', value: `${lat.toFixed(5)}, ${lon.toFixed(5)}` },
          { label: 'Decoded position', value: decoded ? `${decoded.lat.toFixed(5)}, ${decoded.lon.toFixed(5)}`
            : Number.isFinite(stale) ? `no pair within ${PAIRING} s` : 'waiting for an even/odd pair' },
          { label: 'Decoding error', value: Number.isFinite(err) ? `${err.toFixed(2)} m` : '—' },
          { label: 'Mean error over decoded fixes', value: Number.isFinite(meanErr) ? `${meanErr.toFixed(2)} m` : '—' },
          { label: 'Frames: passed CRC, of them repaired, dropped', value: `${ok}, ${repaired}, ${dropped}` },
          { label: 'Longitude zones NL(lat)', value: String(nl) },
          { label: 'Altitude decoded vs sent', value: taken ? `${Number.isFinite(fl.alt) ? fl.alt : '?'} vs ${alt} ft` : 'frame dropped' },
        ],
        counts: meter.snapshot(),
        chart: { title: 'Decoding error per fix', x: { label: 'frame' }, y: { label: 'error (m)' }, series: [{ name: 'great-circle error', points: errors.slice() }] },
      };
    }
  },
};

function popcount(b: number): number {
  let c = 0;
  for (; b; b &= b - 1) c++;
  return c;
}
