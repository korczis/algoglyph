// The package that decodes a pair of position reports against published values, the plate's own
// encoder and decoder (src/kernels/signal/_adsb.ts), the Mode S receiver in Rust, the reference cases
// proved in Lean, planted mutations the independent oracle must name, and results that lie.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
import { describe, expect, it } from 'vitest';
import { CHANGES, HEIGHTS, nearestZones, remainderOf, reportOf, roundsOf, zonesAt, type CprInput, type CprRound } from '../../../src/contract/adsb-cpr.mjs';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { view } from '../../../src/contract/views/two-rounds-of-zones';
import { altitude, cprDecode, cprEncode, crc24, fields, fromHex, hex, NL, positionFrame, syndrome } from '../../../src/kernels/signal/_adsb';
import { testClient } from '../../../test/support/lab';
import { checks, runChecked } from '../../../test/support/package';

const EVEN = '8D40621D58C382D690C8AC2863A7';
const ODD = '8D40621D58C386435CC412692AD6';

/** A frame with some of its first 88 bits changed and a parity that holds again. */
function changed(frame: string, change: (f: Uint8Array) => void): string {
  const f = fromHex(frame);
  change(f);
  const crc = crc24(f);
  f.set([crc >> 16, (crc >> 8) & 255, crc & 255], 11);
  return hex(f);
}

describe('adsb-cpr (algorithm.rhai)', () => {
  it('gives the published height and position of the published pair', async () => {
    const even = await runChecked('adsb-cpr', { even: EVEN, odd: ODD, newest_odd: false });
    expect(even).toMatchObject({ address: '40621D', altitude_ft: 38000, latitude_zones: [8, 8], zones_of_longitude: 36 });
    expect(even.latitude).toBeCloseTo(52.2572, 5);
    expect(even.longitude).toBeCloseTo(3.91937, 5);
    const odd = await runChecked('adsb-cpr', { even: EVEN, odd: ODD, newest_odd: true });
    expect(odd.latitude).toBeCloseTo(52.26578, 5);
    expect(odd.longitude).toBeCloseTo(3.938913, 5);
  });

  it('reads a height in Gillham\'s code, south of the equator, and says none for a code no height has', async () => {
    const [even, odd] = ['8DABCDEF58A6215E89275F9316DC', '8DABCDEF58A625BF18505D78A744'];
    const out = await runChecked('adsb-cpr', { even, odd, newest_odd: true });
    expect(out).toMatchObject({ address: 'ABCDEF', altitude_ft: 3400 });
    expect(out.latitude).toBeCloseTo(-33.9461, 4);
    expect(out.longitude).toBeCloseTo(151.1772, 4);
    const none = changed(odd, (f) => { f[5] = 0; f[6] &= 0x0f; });
    expect((await runChecked('adsb-cpr', { even, odd: none, newest_odd: true })).altitude_ft).toBeNull();
  });

  it('agrees with the plate\'s decoder all over the Earth', async () => {
    let seen = 0;
    for (let k = 0; k < 60; k++) {
      const lat = 178 * ((k * 0.618034) % 1) - 89;
      const lon = 360 * ((k * 0.754878) % 1) - 180;
      const [e, o] = [cprEncode(lat, lon, 0), cprEncode(lat, lon, 1)];
      for (const newest of [0, 1] as const) {
        const want = cprDecode(e, o, newest);
        if (!want) continue;
        const request = { even: hex(positionFrame(0xabcdef, 30000, e, 0)), odd: hex(positionFrame(0xabcdef, 30000, o, 1)), newest_odd: newest === 1 };
        const got = await runChecked('adsb-cpr', request);
        expect(got.latitude).toBeCloseTo(want.lat, 9);
        expect(Math.abs((((got.longitude as number) - want.lon + 540) % 360) - 180)).toBeLessThan(1e-9);
        expect(got.altitude_ft).toBe(30000);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(110);
  });

  it('refuses what is no pair, each by its reason', async () => {
    const refused = async (even: string, odd: string, why: RegExp) =>
      expect(runChecked('adsb-cpr', { even, odd, newest_odd: false })).rejects.toThrow(why);
    await refused(EVEN.slice(1), ODD, /28 hexadecimal digits/);
    await refused(`G${EVEN.slice(1)}`, ODD, /28 hexadecimal digits/);
    await refused(EVEN.replace('58C3', '58C2'), ODD, /parity does not hold/);
    await refused('8D4840D6202CC371C32CE0576098', ODD, /no airborne position report/);
    await refused(ODD, EVEN, /first report is the even one/);
    await refused(EVEN, changed(ODD, (f) => { f[3] ^= 1; }), /different aircraft/);
    // parts whose zones lie past a pole, and two latitudes with other numbers of longitude zones
    const at = (frame: string, lat: number) => changed(frame, (f) => {
      f[6] = (f[6] & 0xfc) | (lat >> 15);
      f[7] = (lat >> 7) & 255;
      f[8] = ((lat & 127) << 1) | (f[8] & 1);
    });
    await refused(at(EVEN, 0), at(ODD, 65536), /fit no latitude/);
    await refused(at(EVEN, cprEncode(10.4704, 20, 0)[0]), at(ODD, cprEncode(10.4706, 20, 1)[0]), /change of longitude zones/);
  });

  it('its check refuses a result that lies about a zone or a place', async () => {
    const request = { even: EVEN, odd: ODD, newest_odd: false };
    const true_ = await runChecked('adsb-cpr', request);
    expect(await checks('adsb-cpr', request, true_)).toBe(true);
    for (const lie of [
      { latitude_zones: [9, 8] }, { latitude_zones: [9, 9] }, { latitude_zones: [68, 67] },
      { longitude_zones: [1, 0] }, { latitude: (true_.latitude as number) + 6 },
      { longitude: (true_.longitude as number) + 0.001 },
    ]) expect(await checks('adsb-cpr', request, { ...true_, ...lie }), JSON.stringify(lie)).toBe(false);
  });
});

const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
type Case = { id: string; input: CprInput; expect: Record<string, number | number[]> };
type Out = { address: string; altitude_ft: number | null; latitude: number; longitude: number; zones_of_longitude: number; steps: (CprRound & { index: number })[] };
const contract = JSON.parse(text('contract.json')) as Contract;
const { cases, refused } = JSON.parse(text('cases.json')) as { cases: Case[]; refused: { id: string; validator: string; input: CprInput }[] };
const ids = contract.declarations.contract.preconditions.map((p) => p.id);
const oracle = ORACLES['every-two-zones-tried'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: CprInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
/** What the Mode S receiver in Rust says of the newest report. */
const received = async ({ even, odd, newest_odd }: CprInput) => {
  const frames = (newest_odd ? [even, odd] : [odd, even]).map((h, k) => ({ hex: h, at_s: k }));
  const env = await lab.ask({ op: 'invoke', id: 'algoglyph.dsp.mode-s', input: { frames } });
  expect(env.ok, JSON.stringify(env)).toBe(true);
  return (env as { result: { output: { frames: { icao: string; altitude_ft?: number; lat?: number; lon?: number }[] } } }).result.output.frames.at(-1)!;
};
const pairAt = (lat: number, lon: number, lat2 = lat, lon2 = lon) => ({
  even: hex(positionFrame(0xabc123, 31000, cprEncode(lat, lon, 0), 0)), odd: hex(positionFrame(0xabc123, 31000, cprEncode(lat2, lon2, 1), 1)),
});
const HALF = cases.find((c) => c.id === 'half-a-turn-is-minus-180')!.input;
const EX: CprInput = { even: EVEN, odd: ODD, newest_odd: false };

describe('adsb-cpr: the output schema', () => {
  // the schema is inferred from the package's examples, and an MCP client refuses an answer outside it: this is the client's own validator
  const caps = JSON.parse(readFileSync(resolve(__dirname, '../../../public/capabilities.json'), 'utf8')) as { capabilities: { id: string; output_schema: object }[] };
  const schema = caps.capabilities.find((c) => c.id === 'algoglyph.adsb-cpr')!.output_schema;
  const fits = new AjvJsonSchemaValidator().getValidator(schema as Parameters<AjvJsonSchemaValidator['getValidator']>[0]);

  it('admits the answer to every request of the package, with a height and without', async () => {
    const { requests } = JSON.parse(text('tests/requests.json')) as { requests: { id: string; input: CprInput; refused?: string }[] };
    const heights = new Set<string>();
    for (const r of [...requests.filter((q) => !q.refused), ...cases]) {
      const out = await runChecked('adsb-cpr', r.input);
      expect(fits(out).errorMessage, r.id).toBeUndefined();
      heights.add(out.altitude_ft === null ? 'none' : 'some');
    }
    expect([...heights].sort()).toEqual(['none', 'some']);
    expect(fits({ ...(await runChecked('adsb-cpr', EX)), altitude_ft: 'high' }).valid).toBe(false);
  });
});

describe('adsb-cpr: the contract', () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/zones/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(2);
    });
  }

  it('gives every digit the book prints for its worked example', async () => {
    const [lat, lon] = ((await onDisk(EX)).output as Out).steps;
    expect([lat.index, lat.zones, lon.zones]).toEqual([8, 60, 36]);
    for (const [got, printed] of [[lat.even_at, 52.2572021484375], [lat.odd_at, 52.26578017412606], [lon.even_at, 3.91937255859375]]) expect(got).toBeCloseTo(printed, 12);
  });

  it('refuses each request by the precondition that names it, and the script refuses it too', async () => {
    for (const r of refused) {
      expect(preconditionFailures(ids, r.input).map((f) => f.validator), r.id).toEqual([r.validator]);
      if (r.validator !== 'newest-odd-yes-or-no') await expect(runChecked('adsb-cpr', r.input), r.id).rejects.toThrow();
    }
    expect(preconditionFailures(ids, null).map((f) => f.validator)).toEqual(['two-whole-position-reports', 'newest-odd-yes-or-no']);
  });

  it('beside all 58 latitudes where the zones change, the script, the table and the formula agree', async () => {
    const tally = { position: 0, none: 0 };
    for (const edge of CHANGES) {
      for (const off of [-3e-5, 0, 3e-5]) {
        const input = { ...pairAt(edge + off, 20), newest_odd: off > 0 };
        const none = cprDecode(fields(fromHex(input.even)).cpr, fields(fromHex(input.odd)).cpr, 0) === null;
        expect(preconditionFailures(ids, input).length, `${edge + off}`).toBe(none ? 1 : 0);
        if (none) await expect(runChecked('adsb-cpr', input)).rejects.toThrow(/change of longitude zones/);
        else await onDisk(input);
        tally[none ? 'none' : 'position']++;
      }
    }
    expect(tally.none).toBeGreaterThan(5);
    expect(tally.position).toBeGreaterThan(100);
  });

  it('the table is the formula at every latitude a report can name beside a change', () => {
    for (const zones of [60, 59]) {
      for (const edge of CHANGES) {
        const near = Math.round((edge * zones * 131072) / 360);
        for (let k = near - 20; k <= near + 20; k++) {
          const lat = (k * 360) / (zones * 131072);
          expect(zonesAt(lat), `${lat}`).toBe(NL(lat));
          expect(zonesAt(-lat), `${-lat}`).toBe(NL(lat));
        }
      }
    }
  });

  it('half a turn is -180 for the script, the oracle, the plate and the receiver, and its height is read by all', async () => {
    const [even, odd] = [HALF.even, HALF.odd].map((h) => fields(fromHex(h)));
    for (const newest_odd of [false, true]) {
      const out = (await onDisk({ ...HALF, newest_odd })).output as Out;
      expect([out.longitude, out.zones_of_longitude, out.altitude_ft]).toEqual([-180, 39, 3400]);
      expect(cprDecode(even.cpr, odd.cpr, newest_odd ? 1 : 0)!.lon).toBe(-180);
      expect((await received({ ...HALF, newest_odd })).lon).toBe(-180);
      for (const lon of [180, 179.99999999999997, -180.0000000001]) {
        const lie = { ...out, longitude: lon, steps: [out.steps[0], { ...out.steps[1], even_at: lon, odd_at: lon }] };
        expect(await checks('adsb-cpr', { ...HALF, newest_odd }, lie), `${lon}`).toBe(false);
      }
      const lie = { ...out, longitude: 180 };
      expect(oracle.judge(HALF, lie, ['place-of-the-newest-report']).violations[0]?.message).toMatch(/not from -180/);
    }
    for (let code = 0; code < 4096; code++) expect(altitude(code), `${code}`).toBe(HEIGHTS.get(code) ?? NaN);
  });

  it('refuses a pair either report of which lies past a pole, whichever is the newest, as the plate and the receiver do', async () => {
    // the even report past the north pole and the odd one not, the other way round, and the same in the south
    const pole = [[1, 97904], [0, 98305], [131071, 33168], [0, 32767]].map(([a, b]) => ({ even: [a, 0] as [number, number], odd: [b, 0] as [number, number] }));
    // at both poles themselves, there is a place
    pole.push({ even: [0, 0], odd: [98304, 0] }, { even: [0, 0], odd: [32768, 0] });
    let refusals = 0;
    for (const { even, odd } of pole) {
      for (const newest of [0, 1] as const) {
        const input: CprInput = { even: hex(positionFrame(0xabc123, 31000, even, 0)), odd: hex(positionFrame(0xabc123, 31000, odd, 1)), newest_odd: newest === 1 };
        const none = cprDecode(even, odd, newest) === null;
        expect((await received(input)).lat === undefined).toBe(none);
        expect(preconditionFailures(ids, input).length).toBe(none ? 1 : 0);
        if (none) await expect(runChecked('adsb-cpr', input)).rejects.toThrow(/fit no latitude/);
        else expect(Math.abs(((await onDisk(input)).output as Out).latitude)).toBe(90);
        refusals += Number(none);
      }
    }
    expect(refusals).toBe(8);
  });

  it('the Mode S receiver in Rust gives the same address, height and position', async () => {
    const two = (even: string, odd: string, newest_odd: boolean): CprInput => ({ even, odd, newest_odd });
    const inputs = [...cases.map((c) => c.input)];
    for (let k = 0; k < 40; k++) {
      const p = pairAt(172 * ((k * 0.618034) % 1) - 86, 360 * ((k * 0.754878) % 1) - 180);
      const input = two(p.even, p.odd, k % 2 === 1);
      if (preconditionFailures(ids, input).length === 0) inputs.push(input);
    }
    expect(inputs.length).toBeGreaterThan(40);
    for (const r of refused.filter((x) => x.validator === 'one-count-of-longitude-zones')) expect((await received(r.input)).lat, r.id).toBeUndefined();
    for (const input of inputs) {
      const last = await received(input);
      const out = (await onDisk(input)).output as Out;
      expect([last.icao.toUpperCase(), last.altitude_ft ?? null]).toEqual([out.address, out.altitude_ft]);
      // the receiver rounds to 1e-5 degrees
      expect(Math.abs(last.lat! - out.latitude)).toBeLessThan(6e-6);
      expect(Math.abs(((last.lon! - out.longitude + 540) % 360) - 180)).toBeLessThan(6e-6);
    }
  });

  it('a pair flown too far apart decodes hundreds of kilometres off, and every judge calls it right', async () => {
    const out = (await onDisk({ ...pairAt(50, 14, 50.06, 14), newest_odd: false })).output as Out;
    expect([out.latitude, out.longitude].map((v) => Math.round(v * 10) / 10)).toEqual([44, 12.4]);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const SOUTH = cases.find((c) => c.id === 'gillham-south-and-east')!.input;
    const planted: [string, string, string, CprInput][] = [
      ['- n * b + 65536, 131072)', '- n * b, 131072)', 'nearest-zones-of-both-reports', EX],
      ['* 25 - 1000;', '* 25;', 'address-and-height-of-the-reports', EX],
      ['ones = 6 - ones;', 'ones = ones;', 'address-and-height-of-the-reports', SOUTH],
      ['angle(fewer, columns[1]', 'angle(n, columns[1]', 'place-of-the-newest-report', SOUTH],
      ['latitude: if input.newest_odd { lat_odd } else { lat_even }', 'latitude: lat_even', 'place-of-the-newest-report', SOUTH],
      ['angle(fewer, columns[1], odd.lon, 2)', 'angle(fewer, columns[1], odd.lon, 4)', 'place-of-the-newest-report', cases.find((c) => c.id === 'across-the-date-line')!.input],
      ['if 4 * place >= from * turn {', 'if 4 * place > from * turn {', 'place-of-the-newest-report', HALF],
      ['    min(n, 59)', '    min(n, 58)', 'longitude-zones-of-the-latitude', cases.find((c) => c.id === 'where-the-zones-begin')!.input],
    ];
    for (const [find, replace, property, input] of planted) {
      expect((await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), input)).ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), input);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', async () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, newest_odd: 1 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, even_bytes: [1] } })).toMatch(/bytes/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, zones: 37 } })).toMatch(/every two zones/);
    const out = (await onDisk(EX)).output as Out;
    const says = (over: object, property: string) => oracle.judge(EX, { ...out, ...over }, [property]).violations[0]?.message;
    const round = (over: object) => ({ steps: [{ ...out.steps[0], ...over }, out.steps[1]] });
    expect(says({ more: 1 }, 'address-and-height-of-the-reports')).toMatch(/holds/);
    expect(says({ steps: [] }, 'nearest-zones-of-both-reports')).toMatch(/0 steps/);
    expect(says(round({ of: 'height' }), 'nearest-zones-of-both-reports')).toMatch(/step 0/);
    expect(says(round({ even: 1 }), 'nearest-zones-of-both-reports')).toMatch(/the reports say/);
    expect(says(round({ even_zone: 9 }), 'nearest-zones-of-both-reports')).toMatch(/the nearest are 8 and 8/);
    expect(says(round({ index: 7 }), 'nearest-zones-of-both-reports')).toMatch(/index 7/);
    expect(says(round({ zones: 59 }), 'longitude-zones-of-the-latitude')).toMatch(/36/);
    expect(says({ steps: [] }, 'place-of-the-newest-report')).toMatch(/undefined/);
  });

  it('its parts hold alone: the remainder, the heights, the zones', () => {
    const bits = (h: string) => [...h].map((d) => parseInt(d, 16).toString(2).padStart(4, '0')).join('');
    expect(remainderOf(bits(EVEN))).toBe(0);
    const hurt = EVEN.replace('58C3', '5AC3');
    expect(remainderOf(bits(hurt))).toBe(syndrome(fromHex(hurt)));
    expect(reportOf(EVEN)).toEqual({ address: '40621D', height: 38000, odd: 0, lat: 93000, lon: 51372 });
    expect([reportOf(7), reportOf(hurt)]).toEqual([null, null]);
    // 2048 codes of 25 ft and 1280 of 100 ft, none twice
    expect(HEIGHTS.size).toBe(2048 + 1280);
    expect(nearestZones(1, 5, 9)).toEqual([0, 0]);
    const turned = roundsOf(reportOf(changed(EVEN, (f) => { f[6] &= 0xfc; f[7] = 0; f[8] &= 1; }))!, { ...reportOf(ODD)!, lat: 65536 });
    expect(turned).toMatch(/fit no latitude/);
  });
});

describe('adsb-cpr: the trace', () => {
  const adapter = ADAPTERS['two-rounds-of-zones'];
  const rounds = (roundsOf(reportOf(EVEN)!, reportOf(ODD)!) as CprRound[]).map((w, k) => ({ ...w, index: [8, 0][k] }));
  it('is one frame for latitude and one for longitude, and anything else is refused', () => {
    expect(adapter.frames([{ ...rounds[0], more: 4 }])).toEqual([rounds[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...rounds[0], of: 'height' }])).toThrow(/trace step 0/);
  });

  it('draws the rounds shown, and says each in words', () => {
    expect(view.svg(EX, rounds, 1).match(/data-zone/g)).toHaveLength(2);
    expect(view.svg(EX, rounds, 9).match(/data-zone/g)).toHaveLength(4);
    expect(view.svg(EX, rounds, 9)).toContain('Longitude: even zone 0 of 36, odd zone 0 of 35');
    expect(view.svg(EX, [{ ...rounds[1], zones: 1 }], 1)).toContain('odd zone 0 of 1');
    expect(view.svg(EX, [{ ...rounds[0], of: '<b>' }], 1)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(rounds, 1, 'step')).toBe('Round 1 of 2, latitude: index 8, so the even report is in zone 8 at 52.25720° and the odd one in zone 8 at 52.26578°.');
    expect(view.caption([{ ...rounds[0], of: '<b>' }], 1, 'step')).not.toMatch(/<b>/);
    expect(view.caption([], 0, 'step')).toBe('No round made yet.');
    expect(view.caption(rounds, 0, 'run')).toBe('2 rounds in the trace the script emitted.');
  });
});
