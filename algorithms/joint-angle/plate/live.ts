// The reader's own elbow (korczis/algoglyph#72): the angle at the elbow of the arm the page's
// camera reads (src/core/pose/, ADR 0037), frame after frame. Nothing here draws or asks for a
// camera, and nothing is kept beyond the window: the angles leave with the page.
import type { ArmInput, ArmReading, ArmView } from '../../../src/core/pose/arm';
import { MIN_SCORE } from '../../../src/core/pose/arm';
import { angleAt } from './arm';

export const CAMERA: ArmInput = {
  param: 'input', value: 'camera',
  note: 'The angle is the picture’s, not the joint’s: an arm turned from the camera reads another angle. It is not a medical measurement.',
};

/** Milliseconds of angles the strip keeps. */
export const STRIP_MS = 10000;

/** The angle a reading shows, in degrees; NaN when a point's score is under MIN_SCORE. */
export function angleOf(r: ArmReading): number {
  if (r.score < MIN_SCORE) return NaN;
  // fractions of the picture's width and height become one unit
  const { shoulder: s, elbow: e, wrist: w, aspect: a } = r;
  return angleAt(s.x * a, s.y, e.x * a, e.y, w.x * a, w.y);
}

/** One frame of the strip: when it was read and the angle, NaN where there was none. */
export interface Mark { t: number; angle: number }

/** The angles of the last STRIP_MS, one per frame read. */
export class Strip {
  readonly marks: Mark[] = [];
  private frames = 0;

  /** Take the camera's last frame, once; `now` dates a frame that showed nobody. */
  take(v: ArmView, now: number): void {
    if (v.frames === this.frames) return;
    this.frames = v.frames;
    const t = v.reading?.t ?? now;
    this.marks.push({ t, angle: v.reading ? angleOf(v.reading) : NaN });
    while (t - this.marks[0].t > STRIP_MS) this.marks.shift();
  }

  /** Frames a second over the strip; NaN with fewer than two. */
  rate(): number {
    const m = this.marks;
    return m.length < 2 ? NaN : ((m.length - 1) * 1000) / (m[m.length - 1].t - m[0].t);
  }
}

/** What the plate says where it shows no angle. */
export function why(v: ArmView): string {
  if (!v.on) return 'Press “Use your camera” on this page';
  if (!v.frames) return 'Reading the first frame';
  if (!v.reading) return 'Nobody in the picture';
  return `Not sure of the arm: score ${v.reading.score.toFixed(2)}, under ${MIN_SCORE}`;
}
