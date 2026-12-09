// The cinerama's pure parts (src/ui/cinerama.ts, ADR 0022): which screens stand around the
// centre, how wide the centre is, and how each screen is posed on the curve. The component in a
// real browser (live centre, links, keys, full view, themes, widths) is the browser gate's landing
// and wings sections (scripts/lib/audit-landing.mjs, scripts/lib/audit-cinerama.mjs).
import { describe, expect, it } from 'vitest';
import {
  ASPECT, centreWidth, NARROW_PX, pose, spanFor, SPAN_NARROW, SPAN_WIDE, strip, transform,
} from '../src/ui/cinerama';

describe('the cinerama strip', () => {
  it('stands the neighbours around the centre, left to right, wrapping at both ends', () => {
    expect(strip(0, 8, 2)).toEqual([
      { index: 6, offset: -2 }, { index: 7, offset: -1 }, { index: 0, offset: 0 },
      { index: 1, offset: 1 }, { index: 2, offset: 2 }]);
    expect(strip(7, 8, 1)).toEqual([{ index: 6, offset: -1 }, { index: 7, offset: 0 }, { index: 0, offset: 1 }]);
  });

  it('shows each item once when the strip is longer than the items', () => {
    expect(strip(0, 0, 2)).toEqual([]);
    expect(strip(0, 1, 2)).toEqual([{ index: 0, offset: 0 }]);
    expect(strip(0, 2, 2)).toEqual([{ index: 0, offset: 0 }, { index: 1, offset: 1 }]);
    expect(strip(1, 3, 2)).toEqual([{ index: 0, offset: -1 }, { index: 1, offset: 0 }, { index: 2, offset: 1 }]);
    expect(strip(0, 4, 2).map((p) => p.offset)).toEqual([-1, 0, 1, 2]);
  });

  it('shows two neighbours a side on a wide strip and one on a phone', () => {
    expect([spanFor(390), spanFor(NARROW_PX - 1), spanFor(NARROW_PX), spanFor(1440)])
      .toEqual([SPAN_NARROW, SPAN_NARROW, SPAN_WIDE, SPAN_WIDE]);
  });

  it('sizes the centre from the strip, within a height limit at the screens\' aspect', () => {
    expect(centreWidth(1000, 2)).toBe(360);
    expect(centreWidth(390, 1)).toBe(257);
    expect(centreWidth(1000, 2, 200)).toBe(Math.round(200 * ASPECT));
    expect(centreWidth(0, 2)).toBe(1);
  });

  it('poses the screens on a concave curve, mirrored about the centre', () => {
    expect(pose(0)).toEqual({ x: 0, rotate: 0, scale: 1, opacity: 1, z: 3 });
    for (const o of [1, 2]) {
      const r = pose(o);
      const l = pose(-o);
      expect(l.x).toBeCloseTo(-r.x);
      expect(l.rotate).toBe(-r.rotate);
      expect(r.rotate).toBeLessThan(0);
      expect(l.scale).toBe(r.scale);
    }
    // each screen further out stands further, turns more, is smaller and below its inner neighbour
    expect(pose(2).x).toBeGreaterThan(pose(1).x);
    expect(pose(1).x).toBeGreaterThan(0.5);
    expect(Math.abs(pose(2).rotate)).toBeGreaterThan(Math.abs(pose(1).rotate));
    expect(pose(2).scale).toBeLessThan(pose(1).scale);
    expect(pose(2).z).toBeLessThan(pose(1).z);
    // past the table, a screen keeps the outermost pose's turn
    expect(pose(5).rotate).toBe(pose(2).rotate);
  });

  it('writes a screen\'s transform in px of the centre width', () => {
    expect(transform(0, 400)).toBe('translate(-50%, -50%) translateX(0px) rotateY(0deg) scale(1)');
    expect(transform(-1, 400)).toBe(`translate(-50%, -50%) translateX(${Math.round(pose(-1).x * 400)}px) rotateY(26deg) scale(0.84)`);
  });
});
