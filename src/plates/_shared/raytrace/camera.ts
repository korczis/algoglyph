// A pinhole camera orbiting a target, shared by the ray-traced plates (src/plates/_shared/raytrace).
// The camera's pose is three range controls (azimuth, elevation, zoom), so a link carries the
// view; dragging the canvas writes the same controls, and the plate restarts its render when
// they change. A primary ray leaves the eye through the centre of a film position (sx, sy), in
// film pixels, with +y down the film.
import type { Params, RangeParam } from '../../../core/plate';

export const AZIMUTH = 'azimuth';
export const ELEVATION = 'elevation';
export const ZOOM = 'zoom';

/** Degrees of azimuth (and elevation) a drag across the whole canvas width turns the camera. */
const DRAG_DEGREES = 270;

/** The three pose controls, with the plate's own starting view. */
export function orbitParams(azimuth: number, elevation: number, zoom = 1): RangeParam[] {
  return [
    {
      kind: 'range', key: AZIMUTH, label: 'Camera azimuth (°)', min: -180, max: 180, step: 1,
      value: azimuth, hint: 'Drag the picture sideways to turn the camera round the scene.',
    },
    {
      kind: 'range', key: ELEVATION, label: 'Camera elevation (°)', min: -80, max: 85, step: 1,
      value: elevation, hint: 'Drag the picture up or down to raise or lower the camera.',
    },
    {
      kind: 'range', key: ZOOM, label: 'Zoom', min: 0.5, max: 3, step: 0.05, value: zoom,
      hint: 'Moves the camera towards the target; the field of view stays the same.',
    },
  ];
}

/** A key that changes exactly when the pose controls do. */
export function poseKey(params: Params): string {
  return `${params[AZIMUTH]}|${params[ELEVATION]}|${params[ZOOM]}`;
}

export class OrbitCamera {
  /** The eye. */
  ex = 0; ey = 0; ez = 0;
  /** Forward, and right and up scaled to the half-extent of the film at distance 1. */
  fx = 0; fy = 0; fz = 1;
  rx = 1; ry = 0; rz = 0;
  ux = 0; uy = 1; uz = 0;

  /**
   * Place the eye `distance / zoom` from `target`, at `azimuth` degrees round the y axis and
   * `elevation` degrees above the horizontal plane, looking at the target with a vertical field
   * of view of `fovDeg` on a film of `aspect` = width / height.
   */
  set(target: [number, number, number], distance: number, params: Params, fovDeg: number,
    aspect: number): void {
    const az = (Number(params[AZIMUTH]) * Math.PI) / 180;
    const el = (Number(params[ELEVATION]) * Math.PI) / 180;
    const d = distance / Math.max(0.05, Number(params[ZOOM]) || 1);
    const ce = Math.cos(el);
    this.ex = target[0] + d * ce * Math.sin(az);
    this.ey = target[1] + d * Math.sin(el);
    this.ez = target[2] + d * ce * Math.cos(az);
    let fx = target[0] - this.ex;
    let fy = target[1] - this.ey;
    let fz = target[2] - this.ez;
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    // right = forward × world up, up = right × forward
    let rx = -fz;
    let rz = fx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const ux = -rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy;
    const half = Math.tan((fovDeg * Math.PI) / 360);
    this.fx = fx; this.fy = fy; this.fz = fz;
    this.rx = rx * half * aspect; this.ry = 0; this.rz = rz * half * aspect;
    this.ux = ux * half; this.uy = uy * half; this.uz = uz * half;
  }

  /** The unit direction through film position (sx, sy) of a w × h film, into `out`. */
  dir(sx: number, sy: number, w: number, h: number, out: Float64Array): void {
    const a = (2 * sx) / w - 1;
    const b = 1 - (2 * sy) / h;
    const x = this.fx + a * this.rx + b * this.ux;
    const y = this.fy + a * this.ry + b * this.uy;
    const z = this.fz + a * this.rz + b * this.uz;
    const l = Math.hypot(x, y, z);
    out[0] = x / l;
    out[1] = y / l;
    out[2] = z / l;
  }
}

/** Turns a drag on the canvas into the pose controls, snapped to their step. */
export class OrbitDrag {
  private x = 0;
  private y = 0;
  private az = 0;
  private el = 0;

  pressed(x: number, y: number, params: Params): void {
    this.x = x;
    this.y = y;
    this.az = Number(params[AZIMUTH]);
    this.el = Number(params[ELEVATION]);
  }

  dragged(x: number, y: number, params: Params, width: number): void {
    const k = DRAG_DEGREES / Math.max(1, width);
    let az = Math.round(this.az - (x - this.x) * k);
    az = ((((az + 180) % 360) + 360) % 360) - 180;
    const el = Math.round(Math.min(85, Math.max(-80, this.el + (y - this.y) * k)));
    params[AZIMUTH] = az;
    params[ELEVATION] = el;
  }
}
