// Drawing the human-motion plates share: a type size that follows the canvas, a legend that
// repeats every mark beside its name (so no mark is told by its colour alone), and a time strip
// with its axis. Colours come from the plate's context; nothing here measures.
import type p5 from 'p5';
import type { RGB } from '../../../core/palette';
import type { PlateContext } from '../../../core/plate';

/** The plates' type size: readable on a phone, never shouting on a desktop. */
export const typeSize = (width: number): number => Math.max(10, Math.min(14, width / 55));

export interface LegendEntry {
  label: string;
  /** Draws the mark in a box `size` × 1.8 wide starting at (x, y), y its middle. */
  mark: (x: number, y: number, size: number) => void;
}

/**
 * One row of legend entries from (x, y), wrapping to a new row when the next one would pass
 * `right`; returns the y of the last row.
 */
export function legend(p: p5, ctx: PlateContext, x: number, y: number, right: number, size: number,
  entries: LegendEntry[]): number {
  let lx = x; let ly = y;
  p.textAlign(p.LEFT, p.CENTER); p.textSize(size);
  for (const e of entries) {
    const w = size * 2.2 + (Number(p.textWidth(e.label)) || e.label.length * size * 0.55) + size * 1.4;
    if (lx > x && lx + w > right) { lx = x; ly += size * 1.7; }
    e.mark(lx, ly, size);
    p.noStroke(); p.fill(...ctx.fg);
    p.text(e.label, lx + size * 2.2, ly);
    lx += w;
  }
  return ly;
}

/** A dashed segment from (x0, y0) to (x1, y1), in dashes of `dash` px. */
export function dashed(p: p5, x0: number, y0: number, x1: number, y1: number, dash = 6): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.floor(len / dash));
  for (let i = 0; i < n; i += 2) {
    const a = i / n; const b = Math.min(1, (i + 1) / n);
    p.line(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
  }
}

/** A box of a time strip: where it is, the values it spans and how a sample maps into it. */
export interface Strip {
  x0: number; y0: number; w: number; h: number;
  lo: number; hi: number;
  /** Index of the first sample in view and the samples the width holds. */
  first: number; span: number;
}

export const stripX = (s: Strip, k: number): number => s.x0 + (s.w * (k - s.first)) / s.span;
export const stripY = (s: Strip, v: number): number =>
  s.y0 + s.h - (s.h * (Math.min(s.hi, Math.max(s.lo, v)) - s.lo)) / (s.hi - s.lo);

/** The strip's frame: a base line, its title above it and the value labels at its left. */
export function stripFrame(p: p5, ctx: PlateContext, s: Strip, title: string, size: number, dim: RGB,
  ticks: number[] = [], unit = ''): void {
  p.stroke(...dim); p.strokeWeight(1);
  p.line(s.x0, s.y0 + s.h, s.x0 + s.w, s.y0 + s.h);
  p.noStroke(); p.fill(...ctx.fg); p.textSize(size); p.textAlign(p.LEFT, p.BOTTOM);
  p.text(title, s.x0, s.y0 - size * 0.3);
  p.textAlign(p.RIGHT, p.CENTER); p.fill(...dim); p.textSize(size * 0.85);
  for (const t of ticks) {
    const y = stripY(s, t);
    p.text(`${t}${unit}`, s.x0 + s.w, y - size * 0.6);
    p.stroke(...dim); p.strokeWeight(0.5);
    dashed(p, s.x0, y, s.x0 + s.w, y, 3);
    p.noStroke();
  }
}
