// colour-matching's camera input (#70): a frame's mean colour into a target spectrum. The oracles
// share nothing with the code: the sRGB matrix derived again from the standard's primaries and
// white point, the transfer function's published values, means taken by hand, and the plate run on
// the derived table, whose target XYZ must be the frame's.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../../../src/core/catalogue';
import { optionValue, parseData } from '../../../src/core/data';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import { defaults, type Params, type PlateContext, type Stat } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { loadPlate } from '../../../src/registry';
import {
  band, BANDS, bandXYZ, DARK, decode, encode, frameTable, meanLinear, ROWS, rowNm, spectrumOf, SRGB_TO_XYZ, toXYZ, written,
} from '../plate/camera';
import { chromaticity, type XYZ } from '../plate/cmf';
import { insideTriangle } from '../plate/closed';
import { R } from '../plate/plate';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();

const ID = 'colour-matching';
const decl = () => ENTRIES.find((e) => e.id === ID)!.data[0];

/** IEC 61966-2-1's primaries and D65 white as chromaticities, and the matrix they imply. */
const PRIMARIES: [number, number][] = [[0.64, 0.33], [0.30, 0.60], [0.15, 0.06]];
const D65: [number, number] = [0.3127, 0.3290];
function derivedMatrix(): number[][] {
  const col = ([x, y]: [number, number]) => [x / y, 1, (1 - x - y) / y];
  const P = PRIMARIES.map(col); // columns: each primary at Y = 1
  const W = col(D65);
  // solve P s = W by Cramer's rule, then scale each column by s
  const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const M = [0, 1, 2].map((r) => P.map((c) => c[r]));
  const d = det(M);
  const s = [0, 1, 2].map((j) => det(M.map((row, r) => row.map((v, c) => (c === j ? W[r] : v)))) / d);
  return M.map((row) => row.map((v, c) => v * s[c]));
}

/** A frame of w×h pixels, each the colour `at(i)` returns. */
function frame(w: number, h: number, at: (i: number) => [number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(4 * w * h);
  for (let i = 0; i < w * h; i++) { const [r, g, b] = at(i); out.set([r, g, b, 255], 4 * i); }
  return out;
}

/** Run the plate on a table the camera derived; its readouts. */
async function runOn(csv: string): Promise<(label: string) => string> {
  const plate = (await loadPlate(ID))!;
  const parsed = parseData(decl(), csv, 'csv');
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  const params: Params = { ...defaults(plate), target: optionValue('spectrum') };
  let out: Stat[] = [];
  const ground = GROUNDS.dark;
  const ctx: PlateContext = {
    width: 800, height: 500, params, seed: 1, rnd: mulberry32(1), theme: 'dark', bg: ground.bg, fg: ground.fg, thumbnail: false,
    palette: () => lookupPalette('spectral'), stats(r) { out = r; }, chart() {}, data: (id) => (id === 'spectrum' ? parsed.table : null),
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup(); sim.draw();
  return (label) => out.find((r) => r.label === label)!.value;
}

describe('colour-matching camera: sRGB to XYZ', () => {
  it('the printed matrix is the one the standard\'s primaries and D65 white imply, to its four decimals', () => {
    const m = derivedMatrix();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) expect(Math.abs(SRGB_TO_XYZ[r][c] - m[r][c]), `${r},${c}`).toBeLessThan(1e-4);
    // white (1, 1, 1) is D65 at Y = 1
    expect(chromaticity(toXYZ([1, 1, 1]))[0]).toBeCloseTo(D65[0], 3);
    expect(chromaticity(toXYZ([1, 1, 1]))[1]).toBeCloseTo(D65[1], 3);
  });

  it('the transfer function meets its published values and inverts', () => {
    expect(decode(0)).toBe(0);
    expect(decode(1)).toBeCloseTo(1, 15);
    expect(decode(0.04045)).toBeCloseTo(0.04045 / 12.92, 15);
    expect(decode(0.5)).toBeCloseTo(0.214041, 6);
    expect(encode(0.002)).toBeCloseTo(12.92 * 0.002, 15);
    for (let v = 0; v <= 1; v += 0.01) expect(encode(decode(v))).toBeCloseTo(v, 12);
  });

  it('the mean is taken over linear light, not over the encoded bytes', () => {
    // half black, half white: linear mean 0.5, which encodes to 188 of 255, not 128
    const px = frame(4, 2, (i) => (i % 2 ? [255, 255, 255] : [0, 0, 0]));
    const m = meanLinear(px, 4, 2);
    for (const v of m) expect(v).toBeCloseTo(0.5, 12);
    expect(Math.round(255 * encode(m[0]))).toBe(188);
    // alpha is ignored
    const clear = frame(1, 1, () => [255, 0, 0]); clear[3] = 0;
    expect(meanLinear(clear, 1, 1)).toEqual([1, 0, 0]);
  });
});

describe('colour-matching camera: the spectrum of a colour', () => {
  it('the bands\' triangle holds sRGB\'s: each primary needs only non-negative weights', () => {
    const b = bandXYZ().map(chromaticity);
    for (const p of PRIMARIES) expect(insideTriangle(p, b[0], b[1], b[2]), `primary ${p}`).toBe(true);
    for (const rgb of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as XYZ[]) {
      const s = spectrumOf(toXYZ(rgb));
      expect(s.ok).toBe(true);
      if (s.ok) expect(Math.min(...s.weights), `rgb ${rgb}`).toBeGreaterThan(0);
    }
  });

  it('a colour outside the triangle and a dark frame are refused with a reason', () => {
    // a pure 500 nm cyan is outside every triangle of broad bands
    const out = spectrumOf([0.0049, 0.323, 0.272]);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.reason).toMatch(/outside/);
    const dark = spectrumOf([0, DARK / 2, 0]);
    expect(dark.ok).toBe(false);
    if (!dark.ok) expect(dark.reason).toMatch(/too dark/);
    const empty = frameTable(new Uint8ClampedArray(0), 0, 0);
    expect(empty.ok).toBe(false);
    const black = frameTable(frame(2, 2, () => [0, 0, 0]), 2, 2);
    expect(black.ok).toBe(false);
  });

  it('the rows are 380 to 780 nm, 5 nm apart, each band of unit area', () => {
    const nm = rowNm();
    expect(nm.length).toBe(ROWS);
    expect([nm[0], nm[nm.length - 1], nm[1] - nm[0]]).toEqual([380, 780, 5]);
    for (let j = 0; j < BANDS.length; j++) {
      const area = band(j).reduce((s, v) => s + v, 0) * 5;
      expect(area).toBeCloseTo(1, 6);
    }
    expect(written(0.000123456)).toBe('0.0001235');
    expect(written(0)).toBe('0');
  });

  it('a frame\'s table passes the shared parser, fits the link, and the plate\'s target XYZ is the frame\'s', async () => {
    const rnd = mulberry32(70);
    const colours: [number, number, number][] = [[255, 255, 255], [255, 0, 0], [0, 255, 0], [0, 0, 255], [128, 128, 128], [200, 120, 40]];
    for (let i = 0; i < 6; i++) colours.push([Math.floor(rnd() * 256), Math.floor(rnd() * 256), Math.floor(rnd() * 256)]);
    const m = derivedMatrix();
    for (const c of colours) {
      // two colours side by side: the frame's mean is theirs
      const px = frame(8, 6, (i) => (i % 3 ? c : [c[2], c[0], c[1]]));
      const t = frameTable(px, 8, 6);
      expect(t.ok, `colour ${c}`).toBe(true);
      if (!t.ok) continue;
      expect(t.summary).toMatch(/^a camera frame of 8×6 pixels, mean colour #[0-9a-f]{6}$/);
      expect(Buffer.from(t.csv).toString('base64url').length).toBeLessThanOrEqual(decl().url_bytes);
      // the frame's XYZ, independently: by hand, with the derived matrix
      const lin = [0, 1, 2].map((k) => (2 * decode(c[k] / 255) + decode(c[(k + 2) % 3] / 255)) / 3);
      const want = m.map((row) => row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]);
      const read = await runOn(t.csv);
      expect(read(R.input)).toMatch(/^your data, a spectrum through 81 points from 380 to 780 nm/);
      const got = read(R.targetXYZ).split(',').map(Number);
      for (let k = 0; k < 3; k++) expect(Math.abs(got[k] - want[k]), `colour ${c} component ${k}`).toBeLessThan(3e-4);
      // and the existing algorithm runs on it: three primaries matched, a metamer of the camera's spectrum
      expect(read(R.match)).toMatch(/e-1[4-9]$/);
      if (c.some((v) => v !== c[0])) expect(read(R.verdict)).toMatch(/^(yes|no pair of lights)/);
    }
  });
});
