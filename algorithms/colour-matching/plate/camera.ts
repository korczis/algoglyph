// A camera frame as a target spectrum (korczis/algoglyph#70). A camera reports three numbers per
// pixel, not a spectrum, so the frame gives the plate a colour and the plate builds one spectrum of
// that colour, which is a metamer of every other spectrum of it, the plate's whole subject:
//   1. each pixel's sRGB values, decoded to linear light by the sRGB transfer function
//      (IEC 61966-2-1), averaged over the whole frame: light adds, so the mean is taken linear;
//   2. the mean to CIE XYZ by the standard's matrix (its primaries and the D65 white);
//   3. a spectrum with exactly those XYZ: three broad bands of light, at rows 5 nm apart, whose
//      weights a 3×3 solve finds against the plate's own observer, the bands taken as straight
//      lines between the rows, as the plate takes every table (cmf.ts fromRows).
// The bands' chromaticities enclose the sRGB triangle, so every frame's mean, a mixture of the
// sRGB primaries with weights from 0 to 1, needs only non-negative weights: the spectrum is light,
// never below zero. The result is the text of a table of nm and power, which the page validates
// with the shared parser like any file (src/core/data.ts). Pure: no DOM, no camera, no network;
// src/core/camera.ts takes the frame.
import { fromRows, observer, primaryMatrix, solve3, tristimulus, type XYZ } from './cmf';

/** The rows of the camera spectrum: 380 to 780 nm, 5 nm apart. */
export const ROW_LO = 380;
export const ROW_HI = 780;
export const ROW_STEP = 5;
export const ROWS = (ROW_HI - ROW_LO) / ROW_STEP + 1;
/** The three bands: centre and spread σ (nm). Chosen so their triangle holds sRGB's (tested). */
export const BANDS: readonly { centre: number; spread: number }[] = [
  { centre: 460, spread: 12 },
  { centre: 530, spread: 14 },
  { centre: 615, spread: 12 },
];
/** Significant digits a power is written with: the link carries the table (url_bytes). */
export const DIGITS = 4;
/** A mean luminance Y below this is a dark frame: no colour to match. */
export const DARK = 1e-3;

/** IEC 61966-2-1: linear sRGB (D65) to CIE XYZ, rows X, Y, Z, as the standard prints it. */
export const SRGB_TO_XYZ: readonly (readonly [number, number, number])[] = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505],
];

/** The sRGB transfer function, decoded: an 8-bit or [0, 1] value to linear light. */
export function decode(v: number): number {
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** The sRGB transfer function, encoded: linear light to [0, 1]. */
export function encode(v: number): number {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

const LINEAR = Float64Array.from({ length: 256 }, (_, i) => decode(i / 255));

/** The mean linear R, G, B of a frame of RGBA bytes, row by row; alpha is ignored. */
export function meanLinear(rgba: ArrayLike<number>, width: number, height: number): XYZ {
  const n = width * height;
  let r = 0; let g = 0; let b = 0;
  for (let i = 0; i < n; i++) { r += LINEAR[rgba[4 * i]]; g += LINEAR[rgba[4 * i + 1]]; b += LINEAR[rgba[4 * i + 2]]; }
  return [r / n, g / n, b / n];
}

/** Linear sRGB to XYZ. */
export function toXYZ(rgb: XYZ): XYZ {
  return SRGB_TO_XYZ.map((row) => row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]) as XYZ;
}

/** The wavelengths of the rows. */
export const rowNm = (): number[] => Array.from({ length: ROWS }, (_, i) => ROW_LO + i * ROW_STEP);

/** One band's power at the rows: a unit-area Gaussian sampled there. */
export function band(j: number): number[] {
  const { centre, spread } = BANDS[j];
  const k = 1 / (spread * Math.sqrt(2 * Math.PI));
  return rowNm().map((l) => { const t = (l - centre) / spread; return k * Math.exp(-0.5 * t * t); });
}

/** Each band's XYZ as the plate sees it: its rows through fromRows, then the observer. */
export function bandXYZ(): XYZ[] {
  const xs = rowNm();
  return [0, 1, 2].map((j) => tristimulus(fromRows(xs, band(j)), observer()));
}

/** A power written with DIGITS significant digits, as plain decimal text the parser accepts. */
export const written = (v: number): string => String(Number(v.toPrecision(DIGITS)));

export type Spectrum = { ok: true; weights: XYZ; power: number[] } | { ok: false; reason: string };

/** The bands' weights and the rows' power of a spectrum with tristimulus values `xyz`. */
export function spectrumOf(xyz: XYZ): Spectrum {
  if (!(xyz[1] >= DARK)) return { ok: false, reason: 'the frame is too dark to have a colour: point the camera at a lit surface' };
  const w = solve3(primaryMatrix(bandXYZ()), xyz)!;
  if (Math.min(...w) < 0) return { ok: false, reason: 'the colour lies outside the bands\' triangle: no spectrum of light has it' };
  const bands = [0, 1, 2].map(band);
  return { ok: true, weights: w, power: rowNm().map((_, i) => w[0] * bands[0][i] + w[1] * bands[1][i] + w[2] * bands[2][i]) };
}

/** Two hex digits of a [0, 1] value. */
const hex = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v))).toString(16).padStart(2, '0');

export type FrameTable = { ok: true; csv: string; summary: string; xyz: XYZ } | { ok: false; reason: string };

/** A frame of RGBA bytes into the text of the plate's spectrum table (nm, power). */
export function frameTable(rgba: ArrayLike<number>, width: number, height: number): FrameTable {
  if (!(width > 0 && height > 0) || rgba.length < 4 * width * height) return { ok: false, reason: 'the camera sent an empty frame' };
  const rgb = meanLinear(rgba, width, height);
  const xyz = toXYZ(rgb);
  const s = spectrumOf(xyz);
  if (!s.ok) return s;
  const nm = rowNm();
  const csv = ['nm,power', ...nm.map((l, i) => `${l},${written(s.power[i])}`)].join('\n');
  const mean = `#${rgb.map((v) => hex(encode(v))).join('')}`;
  return { ok: true, csv, xyz, summary: `a camera frame of ${width}×${height} pixels, mean colour ${mean}` };
}
