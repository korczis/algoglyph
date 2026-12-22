// Days from a civil date and back, drawn on one era of 400 years. The left panel is the era as a
// strip of its 400 March years, each as long as its days, with the date's year of era and day of
// era marked; the right panel is the March year as its twelve months, the date's month and day
// marked. The steps walk the computation in order: shift the year, find the era, the year of era,
// the day of the March year, the day of the era, the day number; then back, piece by piece.
import { int, type Layer, type NumericKernel, type NumericRun, type XY } from '../../../src/engines/numeric/trace';

/** Rounded-down division, the era arithmetic the package corrects Rhai's truncation into. */
const floorDiv = (a: number, b: number): number => Math.floor(a / b);

export const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const monthLength = (y: number, m: number): number => (m === 2 && isLeap(y) ? 29 : LENGTHS[m - 1]);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The pieces of days_from_civil (Hinnant), each named as the package's trace names it. */
export interface Forward { shiftedYear: number; era: number; yoe: number; mp: number; doy: number; doe: number; days: number }
export function forward(y: number, m: number, d: number): Forward {
  const shiftedYear = m <= 2 ? y - 1 : y;
  const era = floorDiv(shiftedYear, 400);
  const yoe = shiftedYear - era * 400;
  const mp = m > 2 ? m - 3 : m + 9;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return { shiftedYear, era, yoe, mp, doy, doe, days: era * 146097 + doe - 719468 };
}

/** The pieces of civil_from_days, the way back. */
export interface Backward { era: number; doe: number; yoe: number; doy: number; mp: number; year: number; month: number; day: number }
export function backward(days: number): Backward {
  const z = days + 719468;
  const era = floorDiv(z, 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { era, doe, yoe, doy, mp, year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

/** The first day of each March year of an era, from the era's start: 365 a year, plus the leap
 * days before it (every 4th year, not every 100th, but every 400th: the era's last year has one). */
export const yearStarts = (): number[] => Array.from({ length: 401 }, (_, k) => 365 * k + Math.floor(k / 4) - Math.floor(k / 100) + Math.floor(k / 400));

/** The first day of each March month (Mar … Feb) in the March year: ⌊(153·mp + 2) / 5⌋. */
export const monthStarts = (): number[] => Array.from({ length: 13 }, (_, mp) => Math.floor((153 * mp + 2) / 5));

/** The date the plate shows: the parameters, the day clamped to its month. */
export function dateOf(params: Record<string, unknown>): { y: number; m: number; d: number } {
  const y = Math.round(Number(params.year ?? 2000));
  const m = Math.min(12, Math.max(1, Math.round(Number(params.month ?? 2))));
  const d = Math.min(monthLength(y, m), Math.max(1, Math.round(Number(params.day ?? 29))));
  return { y, m, d };
}

export const kernel: NumericKernel = {
  params: [
    { kind: 'range', key: 'year', label: 'Year', min: -2000, max: 2400, step: 1, value: 2000, rebuild: true },
    { kind: 'range', key: 'month', label: 'Month', min: 1, max: 12, step: 1, value: 2, rebuild: true },
    { kind: 'range', key: 'day', label: 'Day (clamped to its month)', min: 1, max: 31, step: 1, value: 29, rebuild: true },
  ],
  aspect: 16 / 9,
  run({ params }): NumericRun {
    const { y, m, d } = dateOf(params);
    const f = forward(y, m, d);
    const b = backward(f.days);
    const starts = yearStarts();
    const months = monthStarts();
    // the era: one bar per March year, as tall as its days, leap years taller
    const years: [number, number, number, number, number][] = starts.slice(0, 400).map((s, k) => [k, 0, 1, starts[k + 1] - s - 364, isLeap(k + 1) ? 0.7 : 0.25]);
    // the March year: one bar per month, as long as its days
    const bars: [number, number, number, number, number][] = months.slice(0, 12).map((s, k) => [s, 0, months[k + 1] - s, 1, (k % 2) * 0.2 + 0.3]);
    const era = (upto: number): Layer[] => [
      { kind: 'rects', rects: years, alpha: 0.5 },
      ...(upto >= 2 ? [{ kind: 'rects' as const, rects: [[f.yoe, 0, 1, 2.2, 0.9]] as [number, number, number, number, number][] }] : []),
      ...(upto >= 4 ? [{ kind: 'text' as const, x: f.yoe, y: 2.4, text: `year ${f.yoe} of era ${f.era}`, align: (f.yoe > 300 ? 'right' : 'left') as 'right' | 'left' }] : []),
    ];
    const march = (upto: number): Layer[] => [
      { kind: 'rects', panel: 1, rects: bars, alpha: 0.55 },
      ...months.slice(0, 12).map((s, k) => ({ kind: 'text' as const, panel: 1, x: s + 15, y: 1.15, text: MONTHS[(k + 2) % 12], align: 'center' as const })),
      ...(upto >= 3 ? [{ kind: 'rects' as const, panel: 1, rects: [[f.doy, -0.1, 1, 1.2, 0.95]] as [number, number, number, number, number][] }] : []),
    ];
    const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const pieces: { label: string; value: string }[] = [
      { label: 'Shifted year', value: `${int(f.shiftedYear)}: the year begins on 1 March${m <= 2 ? `, so ${MONTHS[m - 1]} belongs to the year before` : ''}` },
      { label: 'Era', value: `${int(f.era)} = ⌊${int(f.shiftedYear)} / 400⌋` },
      { label: 'Year of era', value: `${f.yoe} = ${int(f.shiftedYear)} − 400 · ${int(f.era)}` },
      { label: 'Day of the March year', value: `${f.doy} = ⌊(153 · ${f.mp} + 2) / 5⌋ + ${d} − 1` },
      { label: 'Day of era', value: `${int(f.doe)} = 365 · ${f.yoe} + ⌊${f.yoe} / 4⌋ − ⌊${f.yoe} / 100⌋ + ${f.doy}` },
      { label: 'Days since 1970-01-01', value: `${int(f.days)} = 146097 · ${int(f.era)} + ${int(f.doe)} − 719468` },
      { label: 'Back: year of era', value: `${b.yoe}, from day ${int(b.doe)} of era ${int(b.era)}` },
      { label: 'Back: date', value: `${b.year}-${String(b.month).padStart(2, '0')}-${String(b.day).padStart(2, '0')}, the same date` },
    ];
    const steps = pieces.map((_, k) => ({
      layers: [...era(k), ...march(k)],
      stats: [{ label: 'Date', value: date }, ...pieces.slice(0, k + 1)],
    }));
    // what the leap rule adds up to: the days at the start of each March year against 365.2425 a year
    const drift: XY[] = starts.map((s, k) => [k, s - 365.2425 * k]);
    return {
      panels: [
        { title: 'One era: 400 March years, 146097 days (leap years taller)', x: [0, 400], y: [0, 3] },
        { title: 'The March year: months from March, February last', x: [0, 366], y: [-0.2, 1.4] },
      ],
      steps,
      chart: {
        title: 'The leap rule against the mean year', x: { label: 'year of era' },
        y: { label: 'days ahead of 365.2425 per year' }, series: [{ name: 'start of each March year', points: drift, step: true }],
      },
    };
  },
};
