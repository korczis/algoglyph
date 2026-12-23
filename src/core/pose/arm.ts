// One arm out of a frame's keypoints: which arm, its three points as in a mirror, and the least of
// their scores. Under MIN_SCORE a plate shows no angle (ADR 0037, the model card's own threshold).
import type { Keypoints } from './crop';

/** The least score a point may have to be used. */
export const MIN_SCORE = 0.3;

export type Side = 'left' | 'right';
/** The reader's choice of arm; `auto` takes the arm the camera sees better. */
export type ArmChoice = Side | 'auto';

/** A point in fractions of the picture, x mirrored so that the reader moves as in a mirror. */
export interface ArmPoint { x: number; y: number; score: number }

export interface ArmReading {
  /** When the camera's frame was taken (performance.now, ms). */
  t: number;
  /** The person's own left or right. */
  side: Side;
  shoulder: ArmPoint; elbow: ArmPoint; wrist: ArmPoint;
  /** The least of the three scores, 0 to 1. */
  score: number;
  /** The picture's width over its height. */
  aspect: number;
}

/** What a plate sees of the camera. */
export interface ArmView {
  /** Whether the camera is on and the model reads it. */
  on: boolean;
  /** The last frame's arm; null when it showed nobody. */
  reading: ArmReading | null;
  /** Frames read since the camera went on. */
  frames: number;
}

export const ARM_OFF: ArmView = { on: false, reading: null, frames: 0 };

/** How a plate reads the camera (PlateCode.arm): the select value that means it, and what to say. */
export interface ArmInput {
  /** The select parameter and its value that read the camera; the page sets it once it reads. */
  param: string; value: string;
  /** What the plate makes of the arm, and what that is not. */
  note: string;
}

const JOINTS = { left: [5, 7, 9], right: [6, 8, 10] } as const;

/** The least score of an arm's three points. */
export const armScore = (k: Keypoints, side: Side): number => Math.min(...JOINTS[side].map((i) => k[i * 3 + 2]));

/** The arm to read: the one chosen, or the one read last while it is seen, or the better seen one. */
export function pickSide(k: Keypoints, choice: ArmChoice, last: Side | null): Side {
  if (choice !== 'auto') return choice;
  if (last && armScore(k, last) >= MIN_SCORE) return last;
  return armScore(k, 'left') >= armScore(k, 'right') ? 'left' : 'right';
}

export function readArm(k: Keypoints, side: Side, aspect: number, t: number): ArmReading {
  const at = (i: number): ArmPoint => ({ x: 1 - k[i * 3 + 1], y: k[i * 3], score: k[i * 3 + 2] });
  const [s, e, w] = JOINTS[side];
  return { t, side, shoulder: at(s), elbow: at(e), wrist: at(w), score: armScore(k, side), aspect };
}
