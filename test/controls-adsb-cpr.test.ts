// The adsb-cpr plate: the seconds of flight between two reports is a control whose default is
// the constant it replaced (8 s), and within the 10 s pairing limit the decoded position's error
// is the newest frame's own 17-bit quantisation, whatever the gap.
import { describe, expect, it } from 'vitest';
import { defaults, type RangeParam } from '../src/core/plate';
import { parse, serialise } from '../src/core/share';
import { Meter, recordAll, type View } from '../src/engines/signal/trace';
import { fields, flip, fromHex, hex, isPosition, NL, repair } from '../src/kernels/signal/_adsb';
import { haversine, kernel } from '../algorithms/adsb-cpr/plate/signal';
import { loadPlate } from '../src/registry';
import { read, type Claim } from './support/claims';
import { installBrowserStubs } from './support/p5-stub';

installBrowserStubs();

const PLATE = 'adsb-cpr';
const SPEED = 240; // m/s, the plate's aircraft
const M_PER_DEG = (6371008.8 * Math.PI) / 180;
const probe = (readout: string, params: Record<string, number>, expect: Claim['expect']): Claim =>
  ({ id: 'probe', statement: '', readout, expect, setup: { params } });

/**
 * The largest error a correctly zoned fix can have at latitude `lat`: half a 17-bit step of the
 * odd frame's latitude zone (360/59°, the wider) and of its longitude zone (360/(NL − 1)°),
 * in metres.
 */
function quantisation(lat: number): number {
  const dLat = ((360 / 59) / 2 ** 18) * M_PER_DEG;
  const dLon = ((360 / Math.max(1, NL(lat) - 1)) / 2 ** 18) * M_PER_DEG * Math.cos((lat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

const pair = (s: string) => s.split(',').map(Number) as [number, number];

describe('adsb-cpr gap between reports', () => {
  it('is a range 1..10 s in steps of 1 whose default is the old constant 8', async () => {
    const plate = await loadPlate(PLATE);
    const d = plate!.params.find((p) => p.key === 'gap') as RangeParam | undefined;
    expect(d).toBeDefined();
    expect(d!.kind).toBe('range');
    expect(d!.label).toBe('Seconds between even and odd');
    expect([d!.min, d!.max, d!.step, d!.value]).toEqual([1, 10, 1, 8]);
  });

  it('round-trips through a shared link', async () => {
    const plate = await loadPlate(PLATE);
    for (const gap of [1, 10, 3]) {
      const want = { ...defaults(plate!), gap };
      const back = parse(plate!.params, serialise(plate!.params, want, 7));
      expect(back.seed).toBe(7);
      expect(back.params.gap).toBe(gap);
    }
  });

  it('flies gap · 240 m between reports, and each fix within its quantisation bound', () => {
    for (const gap of [1, 10]) {
      const views = recordAll(kernel.run({ snr: 11, gap }, 4242, new Meter()));
      const truth = views.map((v) => pair(v.stats.find((s) => s.label === 'True position')!.value));
      for (let k = 1; k < truth.length; k++) {
        const d = haversine({ lat: truth[k][0], lon: truth[k][1] }, { lat: truth[k - 1][0], lon: truth[k - 1][1] });
        // the step is laid off in degrees, so the great circle is a hair shorter or longer, and
        // the readout shows 5 decimals: ±0.5·10⁻⁵° is ±0.56 m in each coordinate of each end,
        // at most 2·0.56·√2 = 1.58 m on the distance
        expect(Math.abs(d - SPEED * gap), `gap ${gap} step ${k}`).toBeLessThan(1e-3 * SPEED * gap + 1.6);
      }
      let fixes = 0;
      for (const v of views) {
        const err = v.stats.find((s) => s.label === 'Decoding error')!.value;
        if (err === '—') continue;
        fixes++;
        const lat = pair(v.stats.find((s) => s.label === 'True position')!.value)[0];
        expect(Number.parseFloat(err), `gap ${gap}`).toBeLessThanOrEqual(quantisation(lat) + 0.01);
      }
      expect(fixes).toBeGreaterThan(20);
    }
  });

  // Budget, counted: the gap moves the aircraft further between reports, never the work; the
  // run sends, receives and checks the same 24 frames at every gap
  it('does the same work at every gap', () => {
    const counts = (gap: number) => {
      const views = recordAll(kernel.run({ snr: 4, gap }, 4242, new Meter()));
      return { views: views.length, counts: views[views.length - 1].counts };
    };
    const base = counts(8);
    expect(counts(1)).toEqual(base);
    expect(counts(10)).toEqual(base);
  });

  for (const gap of [1, 10]) {
    it(`keeps the mean error below 5 m at ${gap} s`, async () => {
      const r = await read(PLATE, probe('Mean error over decoded fixes', { gap }, { below: 5 }));
      expect(r.reason).toBeUndefined();
      expect(r.value).toBeLessThan(5);
    }, 120_000);
  }
});

describe('adsb-cpr takes a repaired frame only as what it then is', () => {
  const stat = (v: View, label: string) => v.stats.find((s) => s.label.startsWith(label))!.value;
  const line = (v: View, k: number) => (v.panels[1] as { lines: { text: string }[] }).lines[k].text;
  const errors = (v: View) => v.chart!.series[0].points.map((p) => p[1]);

  // seven damaged bits left the syndrome of bit 1, and the repair made CDE86F8A587833C1FEDCF5D67F8D, a
  // frame of format 25, which was then read as a position 5,244 km off
  it('drops the frame of seven damaged bits that looked like one', () => {
    const views = recordAll(kernel.run({ snr: 8, gap: 1 }, 1697118406, new Meter()));
    expect(line(views[14], 4)).toBe('7 bits damaged in reception');
    expect(stat(views[14], 'Decoded position')).toMatch(/waiting/);
    expect(stat(views[14], 'Altitude')).toBe('frame dropped');
    expect(Math.max(...errors(views[views.length - 1]))).toBeLessThan(3.77);
  });

  it('drops a mended frame that is then no position report, and says what it reads as', () => {
    const views = recordAll(kernel.run({ snr: 8, gap: 1 }, 105169, new Meter()));
    expect(line(views[15], 5)).toMatch(/^DF \d+, TC \d+: no position, frame dropped$/);
    expect(stat(views[15], 'Decoding error')).toBe('—');
    expect(stat(views[15], 'Altitude')).toBe('frame dropped');
  });

  it('turns back a bit only when no more than six were as doubtful', () => {
    const sent = fromHex('8D40621D58C382D690C8AC2863A7');
    const sure = new Float64Array(112).fill(1);
    for (const [doubtful, want] of [[6, 40], [7, null]] as const) {
      const f = sent.slice();
      flip(f, 40);
      sure.fill(0.1, 40, 40 + doubtful);
      expect(repair(f, undefined, sure)).toBe(want);
      expect(hex(f) === hex(sent)).toBe(want !== null);
    }
  });

  it('knows a position report by its format and its type', () => {
    const of = (h: string) => isPosition(fields(fromHex(h)));
    // the made-up frame, a callsign, a report from the ground's type, a satellite height's type
    expect(['CDE86F8A587833C1FEDCF5D67F8D', '8D4840D6202CC371C32CE0576098'].map(of)).toEqual([false, false]);
    const f = fields(fromHex('8D40621D58C382D690C8AC2863A7'));
    expect([8, 9, 18, 19].map((tc) => isPosition({ ...f, tc }))).toEqual([false, true, true, false]);
  });

  it('stays below the widest half step of its latitudes, where 2.73 m does not', () => {
    const half = (lat: number) => ((360 / (NL(lat) - 1)) / 2 ** 18) * M_PER_DEG * Math.cos((lat * Math.PI) / 180);
    let widest = 0;
    for (let lat = 34.4; lat <= 60.6; lat += 1e-4) widest = Math.max(widest, half(lat));
    expect(widest).toBeGreaterThan(2.73);
    expect(widest).toBeLessThan(2.731);
    // seed 95250 flies through the widest place
    const last = recordAll(kernel.run({ snr: 30, gap: 9 }, 95250, new Meter())).at(-1)!;
    expect(errors(last)[0]).toBeGreaterThan(3.73);
    expect(Math.max(...errors(last))).toBeLessThan(3.77);
  });
});

describe('adsb-cpr pairs only reports within 10 s', () => {
  it('drops a frame whose one damaged bit stood clear, as the README says', () => {
    const [first] = recordAll(kernel.run({ snr: 8, gap: 1 }, 1, new Meter()));
    const lines = (first.panels[1] as { lines: { text: string }[] }).lines.map((l) => l.text);
    expect(lines[4]).toBe('1 bit damaged in reception');
    expect(lines[5]).toMatch(/^CRC failed .*dropped$/);
  });

  // after dropped frames the two reports of a pair lie several gaps apart, 2400 m at the most, which
  // is inside the limits of the README: 3/59 degrees of latitude, 180/(NL(NL - 1)) of longitude
  it('keeps the two reports of every pair within the limits, at every gap', () => {
    let narrowest = Infinity;
    for (let lat = 34.4; lat <= 60.6; lat += 1e-3) narrowest = Math.min(narrowest, (180 / (NL(lat) * (NL(lat) - 1))) * M_PER_DEG * Math.cos((lat * Math.PI) / 180));
    expect([Math.round((3 / 59) * M_PER_DEG), Math.round(narrowest)]).toEqual([5654, 6951]);
    let widest = 0;
    for (let gap = 1; gap <= 10; gap++) {
      for (let seed = 1; seed <= 12; seed++) {
        const at: [number, number][] = [];
        const heard = [-1, -1];
        for (const [k, v] of recordAll(kernel.run({ snr: 10, gap }, seed, new Meter())).entries()) {
          at.push(pair(v.stats.find((s) => s.label === 'True position')!.value));
          if (v.stats.find((s) => s.label.startsWith('Altitude'))!.value === 'frame dropped') continue;
          heard[k % 2] = k;
          const err = v.stats.find((s) => s.label === 'Decoding error')!.value;
          if (err === '—') continue;
          expect(Number.parseFloat(err), `gap ${gap} seed ${seed} frame ${k + 1}`).toBeLessThan(3.78);
          const [a, b] = [at[k], at[heard[1 - (k % 2)]]].map(([lat, lon]) => ({ lat, lon }));
          widest = Math.max(widest, haversine(a, b));
        }
      }
    }
    expect(widest).toBeGreaterThan(2395);
    expect(widest).toBeLessThan(2405);
  });

  // A dropped frame leaves the other parity's last report one gap older: at the default 8 s an
  // even and an odd report 24 s (5760 m) apart can straddle a latitude zone edge (5654 m) and
  // decode hundreds of kilometres off. A receiver pairs reports at most 10 s apart; so does the
  // plate, and then every fix it decodes is within its own quantisation, on every seed.
  it('never decodes a fix beyond its quantisation, with frames dropped', () => {
    let dropped = 0;
    let fixes = 0;
    for (const gap of [8, 10]) {
      for (let seed = 1; seed <= 40; seed++) {
        const views = recordAll(kernel.run({ snr: 11, gap }, seed, new Meter()));
        const last = views[views.length - 1];
        dropped += Number(last.stats.find((s) => s.label.startsWith('Frames'))!.value.split(',')[2]);
        for (const v of views) {
          const err = v.stats.find((s) => s.label === 'Decoding error')!.value;
          if (err === '—') continue;
          fixes++;
          const lat = pair(v.stats.find((s) => s.label === 'True position')!.value)[0];
          expect(Number.parseFloat(err), `gap ${gap} seed ${seed}`).toBeLessThanOrEqual(quantisation(lat) + 0.01);
        }
      }
    }
    // the seeds do drop frames, and most frames still decode
    expect(dropped).toBeGreaterThan(20);
    expect(fixes).toBeGreaterThan(1500);
  });
});
