// A band as a receiver sees it, look after look: the lines of a switched supply, strangers as narrow and steady,
// a station that is wide and a remote that comes and goes. The lines are followed until they count as steady, and
// then the evenly spaced row among them is searched for. Beside it: how often random lines alone give a row.
import { fmtInt, FRAME, type Meter, type SignalKernel, type View, type XYPanel } from '../../../src/engines/signal/trace';
import { gaussian, mulberry32 } from '../../../src/core/random';

/** One look at a band: `bins` levels in dB around `freq`, `rate` wide, off a transform of `fft`. */
export interface Look { freq: number; rate: number; fft: number; db: ArrayLike<number>; floor: ArrayLike<number> }
/** A row: its lines, their spacing, a place, and every row that was the best on the way to it. */
export interface Row { spacing: number; start: number; at: number[] }

/** Looks before a line counts as steady. */
export const READINGS = 50;
const LEAST = 5;

const rest = (x: number, d: number): number => x - d * Math.floor(x / d);
/** How far x is from the nearest place. */
export const off = (start: number, d: number, x: number): number => Math.min(rest(x - start, d), d - rest(x - start, d));
/** The places a row has to take among n lines. */
const needed = (d: number, tol: number, n: number): number => {
  const crowd = Math.max(LEAST, 4 + Math.ceil(n / 6));
  return d >= 20 * tol ? crowd : Math.max(7, crowd + 1);
};
/** A line and the place it is on. */
interface Mark { k: number; x: number }
const full = (row: Mark[]): boolean => 5 * row.length >= 4 * (row[row.length - 1].k - row[0].k + 1);

/** The nearest line on every place that has one; from the end with the wider gap lines go until four of five places are taken. */
function near(start: number, d: number, tol: number, xs: number[]): Mark[] {
  const row: Mark[] = [];
  for (const x of xs) {
    if (off(start, d, x) > tol) continue;
    const k = Math.floor((x - start + tol) / d), last = row.at(-1);
    if (last?.k !== k) row.push({ k, x });
    else if (off(start, d, x) < off(start, d, last.x)) last.x = x;
  }
  while (row.length >= LEAST && !full(row)) {
    const n = row.length;
    if (row[1].x - row[0].x > row[n - 1].x - row[n - 2].x) row.shift();
    else row.pop();
  }
  return row;
}

const nearest = (a: number, b: number): number => Math.floor((2 * a + b) / (2 * b));
/**
 * The straight line through the lines' places, by least squares in whole hertz. Each line counts by how far it is from
 * the place `d` would give it, at most four tolerances, and not by where it stands: with up to 42 lines within 1e10 Hz
 * and a tolerance of up to 1e6 no number here passes 4e15, so all of them are exact. The products of the places
 * themselves would pass 2^53 and lose a hertz. Nor can a division round up to the next whole number: its divisor is
 * below 1.1e8 and its result below 1e7, and doubles there lie ten times closer than the nearest such fraction.
 */
function through(row: Mark[], d: number): { start: number; d: number } | null {
  const n = row.length;
  if (n < LEAST) return null;
  let [sk, se, skk, ske] = [0, 0, 0, 0];
  for (const m of row) {
    const k = m.k - row[0].k, e = m.x - row[0].x - k * d;
    sk += k; se += e; skk += k * k; ske += k * e;
  }
  const below = n * skk - sk * sk, above = n * ske - sk * se;
  return { start: row[0].x + nearest(se * below - above * sk, n * below), d: d + nearest(above, below) };
}

/** Every row that was the best so far among `xs`, lowest first; the last is the answer. */
export function search(xs: number[], tol: number, rasters: number[]): Row[] {
  const found: Row[] = [], n = xs.length;
  let best: Row = { spacing: 0, start: 0, at: [] };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const inside = j - i + 1, span = xs[j] - xs[i], least = Math.max(needed(Infinity, tol, n), best.at.length);
      for (let m = least - 1; 4 * (m + 1) <= 5 * inside && span >= 9 * tol * m; m++) {
        const guess = nearest(span, m);
        let taken = 1, before = 0;
        for (let k = i + 1; k <= j; k++) {
          const place = Math.floor((xs[k] - xs[i] + 2 * tol) / guess);
          if (place !== before && off(xs[i], guess, xs[k]) <= 2 * tol) { taken++; before = place; }
        }
        if (taken < least || 5 * taken < 4 * (m + 1)) continue;
        const first = through(near(xs[i], guess, 2 * tol, xs), guess), last = first && through(near(first.start, first.d, tol, xs), first.d);
        if (!last) continue;
        const row = near(last.start, last.d, tol, xs), at = row.map((x) => x.x), more = at.length - best.at.length;
        if (more < 0 || (more === 0 && last.d <= best.spacing) || at.length < needed(last.d, tol, n) || !full(row)) continue;
        if (rasters.some((r) => at.every((x) => off(at[0], r, x) <= tol))) continue;
        best = { spacing: last.d, start: last.start + row[0].k * last.d, at };
        found.push(best);
      }
    }
  }
  return found;
}

/** The bins a bare line may fill: one more than the window's lobe, since it may stand between two. */
export const bareBins = (bins: number, fft: number): number => 1 + Math.ceil((5 * bins) / fft);

interface Track { bin: number; n: number; present: number; wide: number; scatter: number }

/** The lines of one tuning, look by look. */
export class Follower {
  tracks: Track[] = [];
  looks = 0;

  look(s: Look): void {
    const { db, floor } = s, bins = db.length;
    for (let b = 0; b < bins; b++) {
      // the radio's own spike is in the middle
      if (db[b] - floor[b] < 8 || Math.abs(b - bins / 2) <= 1 || this.tracks.some((t) => Math.abs(t.bin - b) <= 3)) continue;
      let top = true;
      for (let i = Math.max(0, b - 4); i <= Math.min(bins - 1, b + 4); i++) if (i < b ? db[i] >= db[b] : db[i] > db[b]) top = false;
      if (top) this.tracks.push({ bin: b, n: 0, present: 0, wide: 0, scatter: 0 });
    }
    for (const t of this.tracks) this.measure(t, s);
    // it came and went: no line
    this.tracks = this.tracks.filter((t) => t.n < READINGS || t.present >= 0.5);
    this.looks++;
  }

  private measure(t: Track, { db, floor, fft }: Look): void {
    const bins = db.length, c = Math.round(t.bin);
    let top = Math.max(0, c - 2);
    for (let i = top; i <= Math.min(bins - 1, c + 2); i++) if (db[i] > db[top]) top = i;
    const up = db[top] - floor[top], share = 1 / Math.min(++t.n, 100);
    t.present += ((up >= 6 ? 1 : 0) - t.present) * share;
    if (up < 6) return;
    // what stands beside a bare line falls to the noise at once; modulation does not
    const edge = db[top] - Math.max(6, Math.min(20, 0.6 * up));
    let wide = 1;
    for (let i = top - 1; i >= 0 && db[i] >= edge; i--) wide++;
    for (let i = top + 1; i < bins && db[i] >= edge; i++) wide++;
    t.wide += ((wide > bareBins(bins, fft) ? 1 : 0) - t.wide) * share;
    const d = top - t.bin;
    t.bin += d * share;
    t.scatter += (d * d - t.scatter) * share;
  }

  /** The steady lines, whole hertz, lowest first: of more than 64 the most lasting. */
  lines({ freq, rate, db }: Look, anyWidth = false): number[] {
    return this.tracks.filter((t) => t.n >= READINGS && t.present >= 0.95 && t.scatter <= 1 && (anyWidth || t.wide <= 0.1))
      .sort((a, b) => b.n - a.n).slice(0, 64)
      .map((t) => Math.round(freq - rate / 2 + (t.bin + 0.5) * (rate / db.length)))
      .sort((a, b) => a - b);
  }
}

/** How far a line may stand from its place on a display of this bin width: a bin and a quarter. */
export const toleranceOf = (bin: number): number => Math.round(1.25 * bin);

/** In how many of `sets` bands `n` bare lines at random have a row. */
export function* chance(n: number, sets: number, seed: number): Generator<null, number> {
  const rnd = mulberry32(seed);
  let rows = 0;
  for (let k = 0; k < sets; k++) {
    const xs = [...new Set(Array.from({ length: n }, () => Math.round(26e6 + 2e6 * rnd())))].sort((a, b) => a - b);
    if (search(xs, 2441, [10000, 12500, 25000, 100000]).length) rows++;
    if (k % 10 === 9) yield null;
  }
  return rows;
}

const FREQ = 151e6;
const RATE = 2.4e6;
const BINS = 1024;
const BIN = RATE / BINS;
const LOOKS = 60;
const SHOWN = 20;
const SETS = 400;
const TOL = toleranceOf(BIN);
const LOW = FREQ - RATE / 2;
const MHZ = 1e-6;
const khz = (hz: number): string => `${(hz / 1000).toFixed(2)} kHz`;

export const kernel: SignalKernel = {
  aspect: 16 / 10,
  params: [
    { kind: 'range', key: 'row', label: 'Lines of the supply', min: 0, max: 16, step: 1, value: 8 },
    { kind: 'range', key: 'spacing', label: 'Their spacing (kHz)', min: 30, max: 150, step: 0.1, value: 95.9 },
    { kind: 'range', key: 'off', label: 'Off their places, up to (kHz)', min: 0, max: 6, step: 0.5, value: 1 },
    { kind: 'range', key: 'strangers', label: 'Other steady lines', min: 0, max: 24, step: 1, value: 6 },
    { kind: 'range', key: 'raster', label: 'Channels not to mark, every (kHz)', min: 12.5, max: 100, step: 12.5, value: 25 },
  ],
  *run(params, seed, meter: Meter): Generator<View | null> {
    const rnd = mulberry32(seed), air = mulberry32(seed + 1), noise = (): number => gaussian(air);
    const d = 1000 * Number(params.spacing), inBand = (hz: number): boolean => hz > LOW + 4 * BIN && hz < LOW + RATE - 4 * BIN;
    const first = LOW + 6 * BIN + rnd() * 20 * BIN;
    const sent = Array.from({ length: Number(params.row) }, (_, k) => first + k * d + 1000 * Number(params.off) * (2 * rnd() - 1)).filter(inBand);
    const others = Array.from({ length: Number(params.strangers) }, () => LOW + 6 * BIN + rnd() * (RATE - 12 * BIN));
    const station = Math.round(BINS * (0.15 + 0.7 * rnd())), remote = Math.round(BINS * (0.15 + 0.7 * rnd()));
    const floor = new Float64Array(BINS).fill(-90), seen = new Follower();
    const look: Look = { freq: FREQ, rate: RATE, fft: 16 * BINS, db: floor, floor };
    const levels: Float64Array[] = [];
    for (let t = 0; t < LOOKS; t++) {
      const db = Float64Array.from({ length: BINS }, () => -90 + 1.2 * noise());
      const put = (bin: number, up: number): void => { db[bin] = Math.max(db[bin], -90 + up + 0.7 * noise()); };
      sent.forEach((hz) => put(Math.floor((hz - LOW) / BIN), 26));
      others.forEach((hz) => put(Math.floor((hz - LOW) / BIN), 20));
      // a station is as steady and wide, a remote as narrow and there one look in three
      for (let b = -4; b <= 4; b++) put(station + b, 30 - b * b / 4);
      if (t % 3 === 0) put(remote, 24);
      look.db = db;
      seen.look(look);
      levels.push(db);
      meter.add(FRAME);
      yield null;
    }
    const lines = seen.lines(look), rows = search(lines, TOL, [1000 * Number(params.raster)]);
    yield null;
    const random = yield* chance(Number(params.strangers), SETS, seed + 2);
    const mine = (at: number[]): number => at.filter((hz) => sent.some((s) => Math.abs(s - hz) <= BIN)).length;
    const band = (db: ArrayLike<number>, title: string, row: Row | undefined, steady: number[]): XYPanel => {
      const pts: number[] = [];
      for (let b = 0; b < BINS; b++) pts.push((LOW + (b + 0.5) * BIN) * MHZ, db[b]);
      const on = new Set(row?.at);
      return { kind: 'xy', title, range: [LOW * MHZ, (LOW + RATE) * MHZ, -96, -50], xLabel: 'MHz', yLabel: 'dB', lines: [{ pts, tone: -1, weight: 1, alpha: 170 }],
        dots: steady.map((hz) => ({ x: hz * MHZ, y: -56, tone: on.has(hz) ? 0.75 : 0.05, r: on.has(hz) ? 5 : 3 })) };
    };
    const reach = (row: Row | undefined): number => (row ? row.spacing / 2000 : 50);
    const distance = (row: Row | undefined, hz: number): number => (row ? (rest(hz - row.start + row.spacing / 2, row.spacing) - row.spacing / 2) / 1000 : 0);
    const beside = (row: Row | undefined, title: string): XYPanel => {
      const on = new Set(row?.at), [x0, x1] = [LOW * MHZ, (LOW + RATE) * MHZ];
      return { kind: 'xy', title, range: [x0, x1, -reach(row), reach(row)], xLabel: 'MHz', yLabel: 'kHz from its place', lines: [-TOL, TOL].map((y) => ({ pts: [x0, y / 1000, x1, y / 1000], tone: -1, weight: 1, alpha: 150 })),
        dots: row ? lines.map((hz) => ({ x: hz * MHZ, y: distance(row, hz), tone: on.has(hz) ? 0.75 : 0.05, r: on.has(hz) ? 5 : 3 })) : [] };
    };
    const final = rows.at(-1);
    const view = (top: XYPanel, below: XYPanel, row: Row | undefined): View => ({
      layout: [[0], [1]],
      panels: [top, below],
      stats: [
        { label: 'Lines of the supply in the band', value: fmtInt(sent.length) },
        { label: 'Steady, narrow lines', value: fmtInt(lines.length) },
        { label: 'Lines in the row', value: fmtInt(row?.at.length ?? 0) },
        { label: 'Of them the supply’s', value: fmtInt(mine(row?.at ?? [])) },
        { label: 'Spacing sent', value: khz(d) },
        { label: 'Spacing found', value: row ? khz(row.spacing) : 'no row' },
        { label: 'A line may be off by', value: khz(TOL) },
        { label: 'Random bands with a row', value: `${((100 * random) / SETS).toFixed(2)} %` },
      ],
      counts: meter.snapshot(),
      chart: { title: 'How far each steady line stands from its place', x: { label: 'MHz' }, y: { label: 'kHz' },
        series: [{ name: 'of the row', points: (final?.at ?? []).map((hz): [number, number] => [hz * MHZ, distance(final, hz)]) }, { name: 'others', points: final ? lines.filter((hz) => !final.at.includes(hz)).map((hz): [number, number] => [hz * MHZ, distance(final, hz)]) : [] }] },
    });
    for (let v = 1; v <= SHOWN; v++) {
      const t = Math.round((v * LOOKS) / SHOWN);
      yield view(band(levels[t - 1], `look ${t} of ${LOOKS}: a line counts as steady after ${READINGS}`, undefined, t >= READINGS ? lines : []), beside(undefined, 'no row yet'), undefined);
    }
    for (const [k, row] of rows.entries()) {
      yield view(band(look.db, `row ${k + 1} of ${rows.length}, the best so far: ${row.at.length} lines ${khz(row.spacing)} apart`, row, lines), beside(row, 'every steady line by its distance from the nearest place'), row);
    }
    yield view(band(look.db, final ? `${final.at.length} lines stand ${khz(final.spacing)} apart` : 'no row among the steady lines', final, lines),
      beside(final, final ? 'the row lies between the two lines, the strangers anywhere' : 'no row, so no places'), final);
  },
};
