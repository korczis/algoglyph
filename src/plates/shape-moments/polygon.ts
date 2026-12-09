// Area, first and second moments of a polygon by Green's theorem: each directed edge contributes
// in closed form, so a polygon (with holes as rings wound the other way) is integrated exactly,
// with no grid. Kept apart from the shapes so that a test can plant a slip in the integrals alone.

export interface Moments {
  /** Area, signed by the winding (counter-clockwise positive). */
  area: number;
  /** ∫x dA and ∫y dA. */
  sx: number;
  sy: number;
  /** ∫x² dA, ∫y² dA and ∫xy dA. */
  xx: number;
  yy: number;
  xy: number;
}

/** The moments of the closed rings (xs[k], ys[k]) about the origin, every ring's last vertex
 * joined back to its first. */
export function moments(xs: Float64Array[], ys: Float64Array[]): Moments {
  let area = 0; let sx = 0; let sy = 0; let xx = 0; let yy = 0; let xy = 0;
  for (let r = 0; r < xs.length; r++) {
    const X = xs[r]; const Y = ys[r];
    const n = X.length;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const x0 = X[i]; const y0 = Y[i]; const x1 = X[j]; const y1 = Y[j];
      const c = x0 * y1 - x1 * y0;
      area += c;
      sx += c * (x0 + x1);
      sy += c * (y0 + y1);
      xx += c * (x0 * x0 + x0 * x1 + x1 * x1);
      yy += c * (y0 * y0 + y0 * y1 + y1 * y1);
      xy += c * (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0);
    }
  }
  return { area: area / 2, sx: sx / 6, sy: sy / 6, xx: xx / 12, yy: yy / 12, xy: xy / 24 };
}
