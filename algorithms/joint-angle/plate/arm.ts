// An elbow seen by a camera: three landmarks (shoulder, elbow, wrist) in the picture, the angle
// at the middle one, the noise every landmark carries and what it does to that angle. The arm
// lies in a plane that may be turned away from the camera about the picture's vertical axis, so
// its picture is foreshortened. Nothing here draws.
import { gaussian, mulberry32 } from '../../../src/core/random';
import { DEG } from '../../../src/plates/_shared/motion/stats';

/** Direction of the upper arm from the elbow to the shoulder, in the arm's plane (degrees, y up). */
export const UPPER_DIR = 160;
/** Camera frames in one run. */
export const FRAMES = 600;

export type Pt = [number, number];

export interface Arm {
  /** The elbow's angle (degrees), upper arm and forearm lengths (px), the turn (degrees). */
  angle: number; upper: number; fore: number; turn: number;
}

/** The noise-free landmarks as the camera sees them, the elbow at the origin, y up. */
export function picture(arm: Arm): { s: Pt; e: Pt; w: Pt } {
  const k = Math.cos(arm.turn / DEG);
  const u = UPPER_DIR / DEG; const f = (UPPER_DIR - arm.angle) / DEG;
  return {
    s: [arm.upper * Math.cos(u) * k, arm.upper * Math.sin(u)],
    e: [0, 0],
    w: [arm.fore * Math.cos(f) * k, arm.fore * Math.sin(f)],
  };
}

/** The angle at b between b→a and b→c, in degrees in [0, 180]. */
export function angleAt(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const ux = ax - bx; const uy = ay - by; const vx = cx - bx; const vy = cy - by;
  return Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * DEG;
}

/**
 * The spread of the measured angle that first-order error propagation predicts (degrees), for
 * independent noise of `sigma` px in x and y on each landmark: sigma·√(1/a² + 1/c² + b²/(a²c²)),
 * a and c the two limbs and b the shoulder–wrist distance, all as the picture shows them.
 */
export function predictedSpread(s: Pt, e: Pt, w: Pt, sigma: number): number {
  const a2 = (s[0] - e[0]) ** 2 + (s[1] - e[1]) ** 2;
  const c2 = (w[0] - e[0]) ** 2 + (w[1] - e[1]) ** 2;
  const b2 = (s[0] - w[0]) ** 2 + (s[1] - w[1]) ** 2;
  return sigma * Math.sqrt(1 / a2 + 1 / c2 + b2 / (a2 * c2)) * DEG;
}

/** One run: FRAMES noisy pictures of the arm and the angle measured in each. */
export interface Recording {
  /** The noisy landmarks, six numbers a frame: shoulder, elbow, wrist (x, y). */
  points: Float64Array;
  /** The angle measured in each frame (degrees). */
  angles: Float64Array;
}

export function record(arm: Arm, sigma: number, seed: number, frames = FRAMES): Recording {
  const rnd = mulberry32(seed);
  const { s, e, w } = picture(arm);
  const points = new Float64Array(frames * 6);
  const angles = new Float64Array(frames);
  for (let k = 0; k < frames; k++) {
    const q = k * 6;
    points[q] = s[0] + sigma * gaussian(rnd); points[q + 1] = s[1] + sigma * gaussian(rnd);
    points[q + 2] = e[0] + sigma * gaussian(rnd); points[q + 3] = e[1] + sigma * gaussian(rnd);
    points[q + 4] = w[0] + sigma * gaussian(rnd); points[q + 5] = w[1] + sigma * gaussian(rnd);
    angles[k] = angleAt(points[q], points[q + 1], points[q + 2], points[q + 3], points[q + 4], points[q + 5]);
  }
  return { points, angles };
}

/**
 * The elbow angle whose forearm points along (dx, dy) in the picture (y up) when the arm is
 * turned by `turn` degrees: the drag's inverse of `picture`. A pointer past the straight arm
 * holds it straight, and one past the folded arm holds it folded: the elbow bends one way.
 */
export function angleFromPointer(dx: number, dy: number, turn: number): number {
  const k = Math.max(1e-6, Math.cos(turn / DEG));
  const beta = Math.atan2(dy, dx / k) * DEG;
  let a = (((UPPER_DIR - beta) % 360) + 360) % 360;
  if (a > 180) a = a > 270 ? 0 : 180;
  return a;
}
