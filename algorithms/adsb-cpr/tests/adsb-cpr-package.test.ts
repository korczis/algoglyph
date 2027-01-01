// The package that decodes a pair of position reports against published values, the plate's own
// encoder and decoder (src/kernels/signal/_adsb.ts), and results that lie.
import { describe, expect, it } from 'vitest';
import { cprDecode, cprEncode, crc24, fromHex, hex, positionFrame } from '../../../src/kernels/signal/_adsb';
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
