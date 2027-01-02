// The adsb-cpr entries of the contract registries (ADR 0032): the independent judge of
// algorithms/adsb-cpr/algorithm.rhai. It has none of the script's formulas: the parity is added up from one
// remainder a bit, the zones are found by trying every two, the count of longitude zones is read from the
// table of latitudes where it changes, the place is a whole number of parts of a turn, and a height is looked
// up among all there are. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The parts of a zone: a report holds 17 bits of each place. */
const PARTS = 131072;
const SIDES = ['even', 'odd'];
/** A thousandth of a millionth of a degree: 0.1 mm, far below a report's 5 m and far above the rounding of a double. */
const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 1e-9;

/** What a 1 in bit k of a frame, the first sent 0, adds to the remainder by the generator. */
const ROWS = (() => {
  const rows = [1];
  while (rows.length < 112) { const r = rows[0] * 2; rows.unshift(r >= 2 ** 24 ? r ^ 0x1fff409 : r); }
  return rows;
})();

export const remainderOf = (bits) => [...bits].reduce((s, c, k) => (c === '1' ? s ^ ROWS[k] : s), 0);

/** The latitudes, in degrees, at which 59 zones of longitude become 58, 58 become 57 and so on, as receivers carry them (dump1090's cprNLFunction). */
export const CHANGES = [
  10.47047130, 14.82817437, 18.18626357, 21.02939493, 23.54504487, 25.82924707, 27.93898710, 29.91135686, 31.77209708, 33.53993436,
  35.22899598, 36.85025108, 38.41241892, 39.92256684, 41.38651832, 42.80914012, 44.19454951, 45.54626723, 46.86733252, 48.16039128,
  49.42776439, 50.67150166, 51.89342469, 53.09516153, 54.27817472, 55.44378444, 56.59318756, 57.72747354, 58.84763776, 59.95459277,
  61.04917774, 62.13216659, 63.20427479, 64.26616523, 65.31845310, 66.36171008, 67.39646774, 68.42322022, 69.44242631, 70.45451075,
  71.45986473, 72.45884545, 73.45177442, 74.43893416, 75.42056257, 76.39684391, 77.36789461, 78.33374083, 79.29428225, 80.24923213,
  81.19801349, 82.13956981, 83.07199445, 83.99173563, 84.89166191, 85.75541621, 86.53536998, 87.00000000,
];
/** The count of longitude zones at a latitude; 87 degrees itself still has two. */
export const zonesAt = (lat) => 1 + CHANGES.filter((edge) => Math.abs(lat) < edge || (edge === 87 && Math.abs(lat) === 87)).length;

/** Every height a code of 12 bits can say, by the code: 25 ft steps with bit 4 set, else Gillham's steps of 100 ft. */
export const HEIGHTS = (() => {
  const codes = new Map(), put = (v, places) => places.reduce((c, p, i) => c | (((v >> (places.length - 1 - i)) & 1) << p), 0);
  for (let n = 0; n < 2048; n++) codes.set(((n >> 4) << 5) | 16 | (n & 15), 25 * n - 1000);
  // 500 ft in an eight-bit Gray code, and within it 1, 2, 3, 4 and 7 in Gray code, up and down by turns
  for (let k = 0; k < 1280; k++) {
    const fives = Math.floor(k / 5), one = [1, 2, 3, 4, 7][fives % 2 ? 4 - (k % 5) : k % 5];
    codes.set(put(fives ^ (fives >> 1), [2, 0, 10, 8, 6, 5, 3, 1]) | put(one ^ (one >> 1), [11, 9, 7]), 100 * k - 1200);
  }
  return codes;
})();

/** The fields of one report, or null for what is none. */
export function reportOf(hex) {
  if (typeof hex !== 'string' || !/^[0-9a-f]{28}$/i.test(hex)) return null;
  const bits = [...hex].map((d) => parseInt(d, 16).toString(2).padStart(4, '0')).join(''), at = (from, n) => parseInt(bits.slice(from, from + n), 2);
  const type = at(32, 5);
  return remainderOf(bits) || at(0, 5) !== 17 || type < 9 || type > 18 ? null
    : { address: hex.slice(2, 8).toUpperCase(), height: HEIGHTS.get(at(40, 12)) ?? null, odd: at(53, 1), lat: at(54, 17), lon: at(71, 17) };
}

/** The zones of an even part a among n and of an odd part b among one fewer whose places lie nearest: every two tried. */
export function nearestZones(n, a, b) {
  const fewer = n - 1, turn = n * fewer * PARTS;
  if (n === 1) return [0, 0];
  return Array.from({ length: n * fewer }, (_, k) => [Math.floor(k / fewer), k % fewer]).find(([i, j]) => {
    const apart = (((fewer * (PARTS * i + a) - n * (PARTS * j + b)) % turn) + turn) % turn;
    return apart < PARTS / 2 || apart >= turn - PARTS / 2;
  });
}

/** One round: the zones of both reports and the degrees at which each then lies; what lies past `most` parts of 360 counts back from 0. */
function roundOf(name, n, a, b, most) {
  const found = nearestZones(n, a, b), parts = [a, b];
  const [at, other] = [n, Math.max(1, n - 1)].map((zones, k) => {
    const place = PARTS * found[k] + parts[k], turn = PARTS * zones;
    return ((place * 360 >= most * turn ? place - turn : place) * 360) / turn;
  });
  return { of: name, zones: n, even: a, odd: b, even_zone: found[0], odd_zone: found[1], even_at: at, odd_at: other };
}

/** Both rounds of a request worked out apart from the package, or the reason there is no position. */
export function roundsOf(even, odd) {
  const lat = roundOf('latitude', 60, even.lat, odd.lat, 270);
  if (Math.abs(lat.even_at) > 90 || Math.abs(lat.odd_at) > 90) return 'the two reports fit no latitude';
  const [n, m] = [zonesAt(lat.even_at), zonesAt(lat.odd_at)];
  return n === m ? [lat, roundOf('longitude', n, even.lon, odd.lon, 180)] : `the even report lies where there are ${n} zones of longitude, the odd one where there are ${m}`;
}

const reportsOf = (input) => SIDES.map((side) => reportOf(input?.[side]));

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = {
  round: {
    of: ['latitude', 'longitude'], zones: 'integer', even: 'integer', odd: 'integer', index: 'integer',
    even_zone: 'integer', odd_zone: 'integer', even_at: 'number', odd_at: 'number',
  },
};
const ANSWER = ['address', 'altitude_ft', 'latitude', 'latitude_zones', 'longitude', 'longitude_zones', 'steps', 'zones_of_longitude'];

export const VALIDATORS = {
  'two-whole-position-reports': {
    title: 'even and odd are each 28 hexadecimal digits: a frame of format 17, type 9 to 18, whose parity holds; its two places are any numbers of 17 bits',
    check(input) {
      const bad = reportsOf(input).findIndex((r) => r === null);
      return bad < 0 ? null : `${SIDES[bad]} must be 28 hexadecimal digits of an airborne position report (format 17, type 9 to 18) whose parity holds`;
    },
  },
  'one-aircraft-even-then-odd': {
    title: 'even holds an even report and odd an odd one, both of one aircraft',
    check(input) {
      const [even, odd] = reportsOf(input);
      return !even || !odd || (even.odd === 0 && odd.odd === 1 && even.address === odd.address) ? null : 'even must be an even report and odd an odd one of the same aircraft';
    },
  },
  'one-count-of-longitude-zones': {
    title: 'the two latitudes lie between the poles and have the same count of longitude zones; a pair past a pole or across a change of that count is refused',
    check(input) {
      const [even, odd] = reportsOf(input), rounds = even && odd ? roundsOf(even, odd) : null;
      return typeof rounds === 'string' ? `no position: ${rounds}` : null;
    },
  },
  'newest-odd-yes-or-no': {
    title: 'newest_odd is true or false',
    check: (input) => (typeof input?.newest_odd === 'boolean' ? null : 'newest_odd must be true or false'),
  },
};

export const PROPERTIES = {
  'address-and-height-of-the-reports': {
    title: 'the answer holds its eight fields and no other, the address both reports name and the height the newest one says, or none',
    check(input, out) {
      const [even, odd] = reportsOf(input), { address, height } = input.newest_odd ? odd : even;
      if (`${Object.keys(out).sort()}` !== `${ANSWER}`) return `the answer holds ${Object.keys(out).sort()}, not ${ANSWER}`;
      return out.address === address && out.altitude_ft === height ? null : `${out.address} at ${out.altitude_ft} ft, the report says ${address} at ${height} ft`;
    },
  },
  'nearest-zones-of-both-reports': {
    title: 'of all pairs of zones, those named lay the two places nearest to each other, in latitude and in longitude, and index is the rounded difference',
    check(input, out) {
      const want = roundsOf(...reportsOf(input));
      if (out.steps?.length !== 2) return `${out.steps?.length} steps, not one of latitude and one of longitude`;
      for (const [k, w] of want.entries()) {
        const s = out.steps[k], bad = eventError(EVENTS, 'round', s, `step ${k}`), named = out[`${w.of}_zones`];
        if (bad) return bad;
        if (s.of !== w.of || s.even !== w.even || s.odd !== w.odd) return `step ${k} is of ${s.of} ${s.even} and ${s.odd}, the reports say ${w.of} ${w.even} and ${w.odd}`;
        if (s.even_zone !== w.even_zone || s.odd_zone !== w.odd_zone || `${named}` !== `${[w.even_zone, w.odd_zone]}`) return `${w.of}: zones ${s.even_zone} and ${s.odd_zone}, answered as ${named}; the nearest are ${w.even_zone} and ${w.odd_zone}`;
        const left = (w.zones - 1) * w.even - w.zones * w.odd - PARTS * s.index;
        if (left < -PARTS / 2 || left >= PARTS / 2) return `${w.of}: index ${s.index} is not the difference rounded`;
      }
      return null;
    },
  },
  'longitude-zones-of-the-latitude': {
    title: 'zones_of_longitude is the count the table gives for the latitude, and the second step uses it',
    check(input, out) {
      const [lat, lon] = roundsOf(...reportsOf(input));
      return out.zones_of_longitude === lon.zones && out.steps?.[0]?.zones === 60 && out.steps[1]?.zones === lon.zones ? null
        : `${out.zones_of_longitude} zones of longitude, at ${lat.even_at} degrees there are ${lon.zones}`;
    },
  },
  'place-of-the-newest-report': {
    title: 'each report lies at its part of its zone, the longitude from -180 up to but not 180, and the answer is the place of the newest',
    check(input, out) {
      const turned = [out.longitude, out.steps?.[1]?.even_at, out.steps?.[1]?.odd_at].find((lon) => lon < -180 || lon >= 180);
      if (turned !== undefined) return `a longitude of ${turned} is not from -180 up to but not 180`;
      for (const [k, w] of roundsOf(...reportsOf(input)).entries()) {
        const s = out.steps?.[k] ?? {}, newest = input.newest_odd ? w.odd_at : w.even_at;
        if (!near(s.even_at, w.even_at) || !near(s.odd_at, w.odd_at) || !near(out[w.of], newest)) return `${w.of} ${out[w.of]} from ${s.even_at} and ${s.odd_at}, the reports lie at ${w.even_at} and ${w.odd_at}`;
      }
      return null;
    },
  },
};

/** A frame as its 14 bytes. */
const bytesOf = (hex) => hex.match(/../g).map((b) => parseInt(b, 16));
/** The place of the newest report as parts of a turn counted from 0: [parts, parts of a whole turn]. */
const turnOf = (w, odd) => { const zones = Math.max(1, w.zones - odd); return [PARTS * (odd ? w.odd_zone : w.even_zone) + (odd ? w.odd : w.even), PARTS * zones]; };

export const ORACLES = {
  'every-two-zones-tried': {
    title: 'every two zones tried, the longitude zones from the table of latitudes, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, reports = reportsOf(c.input), k = Number(c.input.newest_odd), rounds = roundsOf(...reports);
      if (`${e.even_bytes}` !== `${bytesOf(c.input.even)}` || `${e.odd_bytes}` !== `${bytesOf(c.input.odd)}`) return 'expect states other bytes than the input';
      const want = [parseInt(reports[k].address, 16), reports[k].height, rounds[1].zones, ...rounds.flatMap((w) => [w.even_zone, w.odd_zone, ...turnOf(w, k)])];
      const said = [e.aircraft, e.height, e.zones, ...[e.rows, e.latitude_turn, e.columns, e.longitude_turn].flat()];
      return e.newest === k && `${said}` === `${want}` ? null : `expects ${said}, every two zones tried give ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect, degrees = ([at, turn], most) => ((at * 360 >= most * turn ? at - turn : at) * 360) / turn;
      return parseInt(out.address, 16) === e.aircraft && out.altitude_ft === e.height && out.zones_of_longitude === e.zones && `${out.latitude_zones}` === `${e.rows}` && `${out.longitude_zones}` === `${e.columns}`
        && near(out.latitude, degrees(e.latitude_turn, 270)) && near(out.longitude, degrees(e.longitude_turn, 180)) ? null : `zones ${out.latitude_zones} and ${out.longitude_zones} of ${out.zones_of_longitude}, expected ${e.rows} and ${e.columns} of ${e.zones}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, rows: c.expect.rows.map((z) => z + 1) } }; },
  },
};

export const ADAPTERS = {
  'two-rounds-of-zones': {
    title: 'the round of latitude and the round of longitude: the zones, the two parts, the index and where each report lies',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'round', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return Object.fromEntries(Object.keys(EVENTS.round).map((f) => [f, s[f]]));
      });
    },
  },
};
