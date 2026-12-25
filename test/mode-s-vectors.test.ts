import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NL, cprDecode, fields, fromHex, syndrome } from '../src/kernels/signal/_adsb';

// The published frames the Mode S receiver (crates/algoglyph-kernels/src/dsp/squitter.rs) is held
// to, read here by the plate's own implementation: both answer to one file.
const FILE = 'crates/algoglyph-kernels/fixtures/dsp-mode-s/vectors.txt';
const lines = readFileSync(FILE, 'utf8').split('\n').map((l) => l.trim().split(/\s+/));
const of = (kind: string): string[][] => lines.filter((l) => l[0] === kind).map((l) => l.slice(1));

describe('the published Mode S vectors, by the plate adsb-cpr', () => {
  it('reads the fields it knows of every long frame, whose parity holds', () => {
    const long = of('frame').filter(([hex]) => hex.length === 28);
    expect(long.length).toBeGreaterThan(5);
    for (const [hex, ...pairs] of long) {
      const want = Object.fromEntries(pairs.map((p) => p.split('=')));
      const frame = fromHex(hex);
      const got = fields(frame);
      expect(syndrome(frame), hex).toBe(0);
      expect([got.df, got.icao, got.tc], hex).toEqual([Number(want.df), parseInt(want.icao, 16), Number(want.tc)]);
      if (want.alt === undefined) continue;
      expect([got.alt, got.odd, ...got.cpr], hex).toEqual([want.alt, want.odd, want.latcpr, want.loncpr].map(Number));
    }
  });

  it('decodes the published pairs', () => {
    const pairs = of('pair').map((l) => l.map(Number));
    expect(pairs.length).toBe(2);
    for (const [evenLat, evenLon, oddLat, oddLon, newest, lat, lon] of pairs) {
      const at = cprDecode([evenLat, evenLon], [oddLat, oddLon], newest as 0 | 1)!;
      expect(at.lat).toBeCloseTo(lat, 5);
      expect(at.lon).toBeCloseTo(lon, 5);
    }
  });

  it('counts the longitude zones', () => {
    const zones = of('zones').map((l) => l.map(Number));
    expect(zones.length).toBeGreaterThan(5);
    for (const [lat, n] of zones) expect(NL(lat), `${lat}`).toBe(n);
  });
});
