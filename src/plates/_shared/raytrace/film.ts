// The film of a progressive renderer: per pixel the sum of its samples' radiance (linear RGB),
// the sum of their squared luminance (for the per-pixel variance) and a sum of one more measured
// quantity (the cost a plate's heat map shows), with the samples counted. Passes go over the
// whole film, one sample a pixel; the first pass visits rows coarse to fine and lets each row
// stand in for the rows below it until they are rendered, so a picture appears at once.
// Painting maps the film through a tone curve (the ACES fit of Narkowicz 2015) and the sRGB
// transfer function, or through a palette for the heat map. Hot loops call nothing imported.
import type { Raster } from '../../../core/raster';

/** Rows in coarse-to-fine order with the span each stands in for: 0 (span h'), then halves, quarters. */
export function interlace(h: number): Int32Array {
  let top = 1;
  while (top * 2 < h) top *= 2;
  const out: number[] = [];
  const seen = new Uint8Array(h);
  for (let step = top; step >= 1; step >>= 1) {
    for (let r = 0; r < h; r += step) {
      if (seen[r]) continue;
      seen[r] = 1;
      out.push(r, step);
    }
  }
  return Int32Array.from(out);
}

/**
 * The offset inside a pixel of sample `k`: the centre first, then Roberts' R2 low-discrepancy
 * sequence (the plastic number's powers), so deterministic anti-aliasing needs no random numbers.
 */
export function subpixel(k: number): [number, number] {
  if (k === 0) return [0.5, 0.5];
  const a1 = 0.7548776662466927;
  const a2 = 0.5698402909980532;
  const x = 0.5 + a1 * k;
  const y = 0.5 + a2 * k;
  return [x - Math.floor(x), y - Math.floor(y)];
}

/** Linear-light luminance of linear sRGB (Rec. 709 primaries). */
export const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const SRGB_STEPS = 4096;

export class Film {
  readonly w: number;
  readonly h: number;
  readonly n: number;
  readonly rgb: Float64Array;
  readonly lum2: Float64Array;
  readonly aux: Float64Array;
  readonly count: Uint32Array;
  private readonly order: Int32Array;
  /** Position in the current pass's row order (in rows). */
  cursor = 0;
  /** Completed passes: every pixel has this many samples, some one more. */
  pass = 0;
  /** Rows painted so far this pass, and in all. */
  rowsThisPass = 0;
  private readonly srgb = new Uint8ClampedArray(SRGB_STEPS + 1);

  constructor(w: number, h: number) {
    this.w = Math.max(1, Math.floor(w));
    this.h = Math.max(1, Math.floor(h));
    this.n = this.w * this.h;
    this.rgb = new Float64Array(3 * this.n);
    this.lum2 = new Float64Array(this.n);
    this.aux = new Float64Array(this.n);
    this.count = new Uint32Array(this.n);
    this.order = interlace(this.h);
    for (let i = 0; i <= SRGB_STEPS; i++) {
      const x = i / SRGB_STEPS;
      const y = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
      this.srgb[i] = Math.round(255 * y);
    }
  }

  reset(): void {
    this.rgb.fill(0);
    this.lum2.fill(0);
    this.aux.fill(0);
    this.count.fill(0);
    this.cursor = 0;
    this.pass = 0;
    this.rowsThisPass = 0;
  }

  /** The next row to render and the rows it stands in for, or null at the end of a pass. */
  next(): [number, number] | null {
    if (this.cursor >= this.h) return null;
    const c = this.cursor++;
    this.rowsThisPass++;
    // later passes go top to bottom: the picture is already whole
    return this.pass === 0 ? [this.order[2 * c], this.order[2 * c + 1]] : [c, 1];
  }

  /** Close the pass once every row has been rendered. */
  endPass(): void {
    this.pass++;
    this.cursor = 0;
    this.rowsThisPass = 0;
  }

  get rowDone(): boolean { return this.cursor >= this.h; }

  add(i: number, r: number, g: number, b: number, aux: number): void {
    this.rgb[3 * i] += r;
    this.rgb[3 * i + 1] += g;
    this.rgb[3 * i + 2] += b;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    this.lum2[i] += y * y;
    this.aux[i] += aux;
    this.count[i]++;
  }

  /** Samples taken over the film. */
  samples(): number {
    let s = 0;
    for (let i = 0; i < this.n; i++) s += this.count[i];
    return s;
  }

  /**
   * Paint rows [row, row + span) of `raster` from row `row` of the film: tone-mapped radiance at
   * `exposure` stops, or (with `heat`) the mean aux through `heat` (256 RGB triples) on a log
   * scale where `heatTop` is the top colour.
   */
  paint(raster: Raster, row: number, span: number, exposure: number, heat: Uint8ClampedArray | null,
    heatTop: number): void {
    const d = raster.data;
    const w = this.w;
    const k = 2 ** exposure;
    const lt = Math.log1p(Math.max(1, heatTop));
    const srgb = this.srgb;
    for (let x = 0; x < w; x++) {
      const i = row * w + x;
      const c = this.count[i];
      let r = 0, g = 0, b = 0;
      if (c > 0) {
        if (heat) {
          const t = Math.log1p(this.aux[i] / c) / lt;
          const j = 3 * Math.min(255, Math.max(0, Math.round(255 * t)));
          r = heat[j]; g = heat[j + 1]; b = heat[j + 2];
        } else {
          let v = (k * this.rgb[3 * i]) / c;
          v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
          r = srgb[Math.round(Math.min(1, Math.max(0, v)) * SRGB_STEPS)];
          v = (k * this.rgb[3 * i + 1]) / c;
          v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
          g = srgb[Math.round(Math.min(1, Math.max(0, v)) * SRGB_STEPS)];
          v = (k * this.rgb[3 * i + 2]) / c;
          v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
          b = srgb[Math.round(Math.min(1, Math.max(0, v)) * SRGB_STEPS)];
        }
      }
      for (let y = row; y < row + span && y < this.h; y++) {
        const o = 4 * (y * w + x);
        d[o] = r;
        d[o + 1] = g;
        d[o + 2] = b;
        d[o + 3] = 255;
      }
    }
  }

  /**
   * Paint the whole film after a view or exposure change: in the first pass the rows rendered so
   * far, each over the rows it stands in for, coarse to fine; afterwards every row.
   */
  paintAll(raster: Raster, exposure: number, heat: Uint8ClampedArray | null, heatTop: number): void {
    if (this.pass === 0) {
      for (let c = 0; c < this.cursor; c++) {
        this.paint(raster, this.order[2 * c], this.order[2 * c + 1], exposure, heat, heatTop);
      }
      return;
    }
    for (let y = 0; y < this.h; y++) this.paint(raster, y, 1, exposure, heat, heatTop);
  }
}

/**
 * The progressive sweep over a film, pixel by pixel within a budget of work: a row may be left
 * half done at the end of a frame and finished in the next, so no frame does much more than its
 * budget however costly one row is (a brute-force ray, a deep tree of rays).
 */
export class Sweep {
  private row: [number, number] | null = null;
  private x = 0;

  reset(): void {
    this.row = null;
    this.x = 0;
  }

  /**
   * Render until the film has `spp` passes or `work()` has grown by `budget` (at least one pixel).
   * `pixel(x, y)` renders one sample; `rowDone(y, span)` paints a finished row; `passDone()` runs
   * after each completed pass, in a frame of its own: it may repaint the whole film, and on top of
   * a full budget of pixels that frame ran past the main-thread budget (sphere tracing at 1440 px,
   * 46 ms against 41 ms on a hosted runner, runs 48103062002 and #23's). Returns whether the
   * picture changed: a pixel was rendered or a pass was closed.
   */
  run(film: Film, spp: number, budget: number, work: () => number, pixel: (x: number, y: number) => void,
    rowDone: (y: number, span: number) => void, passDone: () => void): boolean {
    const start = work();
    let any = false;
    while (film.pass < spp && (!any || work() - start < budget)) {
      if (!this.row) {
        this.row = film.next();
        this.x = 0;
        if (!this.row) {
          // the pass is complete; close it at the start of the next frame, and stop there
          if (any) return true;
          film.endPass();
          passDone();
          return true;
        }
      }
      const y = this.row[0];
      while (this.x < film.w) {
        pixel(this.x++, y);
        any = true;
        if (work() - start >= budget) break;
      }
      if (this.x >= film.w) {
        rowDone(y, this.row[1]);
        this.row = null;
      }
    }
    return any;
  }
}

/** 256 colours of a palette ramp, dark to bright, for a heat map (built once per palette). */
export function heatTable(colour: (t: number) => [number, number, number]): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let j = 0; j < 256; j++) {
    const c = colour(j / 255);
    lut[3 * j] = c[0];
    lut[3 * j + 1] = c[1];
    lut[3 * j + 2] = c[2];
  }
  return lut;
}
