// The civil-days entries of the contract registries (ADR 0032): the independent judge of
// algorithms/civil-days/algorithm.rhai. The day number is counted over BigInt by whole years from
// year 0 and a table of month lengths, never by eras or a year that starts in March; the date back
// is found by search over that count; the weekday is Zeller's congruence on the date. The two trace
// rows are replayed with floored BigInt division. Nothing here calls the package's check().
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bound of the package's year (meta().params). */
export const MAX_YEAR = 1_000_000;
/** Days from 0000-01-01 to 1970-01-01: 1970 years of 365 days and 478 leap days. */
export const EPOCH_FROM_YEAR_ZERO = 719_528n;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
/** Floored division over BigInt (BigInt's own `/` truncates toward zero). */
export const floorDiv = (a, b) => { const q = a / b; return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q; };

/** The Gregorian rule, over a year as a number or a BigInt. */
export function isLeap(year) {
  const y = BigInt(year);
  return (y % 4n === 0n && y % 100n !== 0n) || y % 400n === 0n;
}

const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** Days in a month of a year; 0 for a month that does not exist. */
export function monthLength(year, month) {
  if (!isInt(month) || month < 1 || month > 12) return 0;
  return month === 2 && isLeap(year) ? 29 : LENGTHS[month - 1];
}

/** The leap years in [0, y), negative for y < 0: those divisible by 4, less by 100, plus by 400. */
export const leapsBefore = (y) => floorDiv(y + 3n, 4n) - floorDiv(y + 99n, 100n) + floorDiv(y + 399n, 400n);

/** The day of the civil year, from 1: the whole months before it and the day. */
export function dayOfYear(year, month, day) {
  let n = day;
  for (let k = 1; k < month; k++) n += monthLength(year, k);
  return n;
}

/** Days since 1970-01-01, counted by whole years from year 0 and whole months: a BigInt. */
export function daysCounted(year, month, day) {
  const y = BigInt(year);
  return 365n * y + leapsBefore(y) + BigInt(dayOfYear(year, month, day)) - 1n - EPOCH_FROM_YEAR_ZERO;
}

/** The date of a day number, by search over the year count and a walk through the months. */
export function dateOfDays(days) {
  const n = BigInt(days);
  const startOf = (y) => 365n * y + leapsBefore(y) - EPOCH_FROM_YEAR_ZERO;
  let y = floorDiv((n + EPOCH_FROM_YEAR_ZERO) * 400n, 146_097n);
  while (startOf(y) > n) y -= 1n;
  while (startOf(y + 1n) <= n) y += 1n;
  let rest = Number(n - startOf(y));
  let month = 1;
  while (rest >= monthLength(y, month)) { rest -= monthLength(y, month); month += 1; }
  return { year: Number(y), month, day: rest + 1 };
}

/** ISO weekday, Monday 1, by Zeller's congruence for the Gregorian calendar (no day count). */
export function zellerWeekday(year, month, day) {
  let y = BigInt(year);
  let m = BigInt(month);
  if (m < 3n) { m += 12n; y -= 1n; }
  const k = ((y % 100n) + 100n) % 100n;
  const j = floorDiv(y, 100n);
  const h = (((BigInt(day) + floorDiv(13n * (m + 1n), 5n) + k + floorDiv(k, 4n) + floorDiv(j, 4n) + 5n * j) % 7n) + 7n) % 7n;
  return Number(((h + 5n) % 7n) + 1n); // h: 0 Saturday, 1 Sunday, 2 Monday ...
}

/** The declared types of the two trace rows (the informative schema of the trace). */
export const EVENTS = {
  'to-days': { phase: ['to-days'], year: 'integer', month: 'integer', day: 'integer', shifted_year: 'integer', era: 'integer', yoe: 'integer', mp: 'integer', doy: 'integer', doe: 'integer', days: 'integer' },
  'to-date': { phase: ['to-date'], days: 'integer', shifted_days: 'integer', era: 'integer', doe: 'integer', yoe: 'integer', doy: 'integer', mp: 'integer', year: 'integer', month: 'integer', day: 'integer' },
};

export const VALIDATORS = {
  'civil-date-in-range': {
    title: 'year, month and day are integers: the year within ±10^6, the month 1 to 12, the day 1 to 31',
    check(input) {
      if (!isInt(input?.year) || Math.abs(input.year) > MAX_YEAR) return `year must be an integer from -${MAX_YEAR} to ${MAX_YEAR}`;
      if (!isInt(input?.month) || input.month < 1 || input.month > 12) return 'month must be an integer from 1 to 12';
      if (!isInt(input?.day) || input.day < 1 || input.day > 31) return 'day must be an integer from 1 to 31';
      return null;
    },
  },
  'civil-date-exists': {
    title: 'the day exists in its month: 30 days in April, June, September and November, 28 or 29 in February',
    check(input) {
      const n = monthLength(input?.year, input?.month);
      return isInt(input?.day) && input.day <= n ? null : `${input?.year}-${input?.month} has ${n} days, not ${input?.day}`;
    },
  },
};

/** Replay the to-days row with floored division: null when it holds, else why not. */
function toDaysError(input, s) {
  const bad = eventError(EVENTS, 'to-days', s, 'the to-days row');
  if (bad) return bad;
  if (s.year !== input.year || s.month !== input.month || s.day !== input.day) return `the to-days row starts from ${s.year}-${s.month}-${s.day}, the input is ${input.year}-${input.month}-${input.day}`;
  const yp = BigInt(input.year) - (input.month <= 2 ? 1n : 0n);
  const era = floorDiv(yp, 400n);
  const yoe = yp - era * 400n;
  const mp = BigInt(input.month > 2 ? input.month - 3 : input.month + 9);
  const doy = (153n * mp + 2n) / 5n + BigInt(input.day) - 1n;
  const doe = yoe * 365n + yoe / 4n - yoe / 100n + doy;
  const want = { shifted_year: yp, era, yoe, mp, doy, doe, days: era * 146_097n + doe - 719_468n };
  for (const [k, v] of Object.entries(want)) if (BigInt(s[k]) !== v) return `the to-days row has ${k} = ${s[k]}, the replay ${v}`;
  return null;
}

/** Replay the to-date row with floored division: null when it holds, else why not. */
function toDateError(days, s) {
  const bad = eventError(EVENTS, 'to-date', s, 'the to-date row');
  if (bad) return bad;
  if (s.days !== days) return `the to-date row starts from day ${s.days}, the result is day ${days}`;
  const z = BigInt(days) + 719_468n;
  const era = floorDiv(z, 146_097n);
  const doe = z - era * 146_097n;
  const yoe = (doe - doe / 1460n + doe / 36_524n - doe / 146_096n) / 365n;
  const doy = doe - (365n * yoe + yoe / 4n - yoe / 100n);
  const mp = (5n * doy + 2n) / 153n;
  const day = doy - (153n * mp + 2n) / 5n + 1n;
  const month = mp < 10n ? mp + 3n : mp - 9n;
  const want = { shifted_days: z, era, doe, yoe, doy, mp, year: yoe + era * 400n + (month <= 2n ? 1n : 0n), month, day };
  for (const [k, v] of Object.entries(want)) if (BigInt(s[k]) !== v) return `the to-date row has ${k} = ${s[k]}, the replay ${v}`;
  return null;
}

export const PROPERTIES = {
  'days-by-year-counting': {
    title: 'the day number is the count by whole years from year 0 and whole months, less the 719528 days before 1970',
    check(input, out) {
      const want = daysCounted(input.year, input.month, input.day);
      return isInt(out.days) && BigInt(out.days) === want ? null : `days is ${out.days}, counting by years and months gives ${want}`;
    },
  },
  'date-back-by-search': {
    title: 'the date the trace turns the day number back into is the input, and a search over the year count finds the same date',
    check(input, out) {
      const back = Array.isArray(out.steps) ? out.steps[1] : null;
      if (!back) return 'the output has no to-date row';
      const found = isInt(out.days) ? dateOfDays(out.days) : null;
      if (!found || found.year !== input.year || found.month !== input.month || found.day !== input.day) return `day ${out.days} is ${found?.year}-${found?.month}-${found?.day} by search, not the input`;
      return back.year === input.year && back.month === input.month && back.day === input.day ? null : `the to-date row gives ${back.year}-${back.month}-${back.day}, the input is ${input.year}-${input.month}-${input.day}`;
    },
  },
  'weekday-by-zeller': {
    title: "the ISO weekday (Monday 1) is Zeller's congruence on the date",
    check(input, out) {
      const want = zellerWeekday(input.year, input.month, input.day);
      return out.weekday === want ? null : `weekday ${out.weekday}, Zeller's congruence says ${want}`;
    },
  },
  'calendar-facts': {
    title: 'leap follows the Gregorian rule and day_of_year is the months before plus the day',
    check(input, out) {
      if (out.leap !== isLeap(input.year)) return `leap is ${out.leap} for ${input.year}`;
      const want = dayOfYear(input.year, input.month, input.day);
      return out.day_of_year === want ? null : `day_of_year ${out.day_of_year}, the month table says ${want}`;
    },
  },
  'steps-replay': {
    title: 'the to-days and to-date rows replay with floored division, each value from the one before it',
    check(input, out) {
      const rows = out.steps;
      if (!Array.isArray(rows) || rows.length !== 2) return `the trace has ${Array.isArray(rows) ? rows.length : 'no'} rows, not 2`;
      return toDaysError(input, rows[0]) ?? (rows[0].days === out.days ? toDateError(out.days, rows[1]) : `the to-days row ends at ${rows[0].days}, the result is ${out.days}`);
    },
  },
};

export const ORACLES = {
  'civil-days-reference': {
    title: 'a day count by whole years and months over BigInt, a search back over it, and Zeller\'s weekday, all written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the year count, the search and Zeller, else why not. */
    caseError(c) {
      const i = c?.input ?? {};
      const refused = VALIDATORS['civil-date-in-range'].check(i) ?? VALIDATORS['civil-date-exists'].check(i);
      if (refused) return `the case is no valid date: ${refused}`;
      const days = daysCounted(i.year, i.month, i.day);
      if (BigInt(c.expect?.days ?? 0.5) !== days) return `expects day ${c.expect?.days}, counting by years and months gives ${days}`;
      if (c.expect.weekday !== undefined && c.expect.weekday !== zellerWeekday(i.year, i.month, i.day)) return `expects weekday ${c.expect.weekday}, Zeller's congruence says ${zellerWeekday(i.year, i.month, i.day)}`;
      const back = dateOfDays(days);
      if (back.year !== i.year || back.month !== i.month || back.day !== i.day) return `day ${days} searches back to ${back.year}-${back.month}-${back.day}`;
      return null;
    },
    matchesCase(c, out) {
      if (out.days !== c.expect.days) return `day ${out.days}, expected ${c.expect.days}`;
      if (c.expect.weekday !== undefined && out.weekday !== c.expect.weekday) return `weekday ${out.weekday}, expected ${c.expect.weekday}`;
      return null;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, days: c.expect.days + 1 } }; },
  },
};

export const ADAPTERS = {
  'civil-rows': {
    title: 'one direction per frame: the date decomposed into era, year of era and day of era, then the day number turned back into a date',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const kind = s?.phase;
        const bad = eventError(EVENTS, String(kind), s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return kind === 'to-days'
          ? { step: i + 1, direction: 'date to days', date: `${s.year}-${s.month}-${s.day}`, era: s.era, yoe: s.yoe, doy: s.doy, doe: s.doe, days: s.days }
          : { step: i + 1, direction: 'days to date', days: s.days, era: s.era, yoe: s.yoe, doy: s.doy, doe: s.doe, date: `${s.year}-${s.month}-${s.day}` };
      });
    },
  },
};
