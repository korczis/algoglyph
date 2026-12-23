// The crop MoveNet wants: the square around the person the previous frame showed, or the whole
// picture padded to a square when the torso was not seen. Ported from the library's own detector,
// tensorflow/tfjs-models pose-detection (src/movenet/crop_utils.ts, detector.ts and
// shared/filters/low_pass_filter.ts, Copyright 2021 Google LLC, Apache-2.0; the licence is served
// at pose/LICENSE.txt). Changed: only the single-person path, keypoints as one flat array, and no
// keypoint smoothing. test/pose.test.ts holds it to the numbers the library itself gives.

/** Keypoints the model reads in a picture, each as y, x, score. */
export const KEYPOINTS = 17;
const L_SHOULDER = 5;
const R_SHOULDER = 6;
const L_HIP = 11;
const R_HIP = 12;
/** The least score of a keypoint that shapes the crop. */
const MIN_CROP_SCORE = 0.2;
/** Under this mean score of its keypoints a frame shows nobody. */
const MIN_POSE_SCORE = 0.25;
/** How much of a new crop is taken at once; the rest is the crop before. */
const CROP_ALPHA = 0.9;

export interface Size { width: number; height: number }
/** A box in fractions of the picture; it may reach outside it, where the model sees black. */
export interface Box { yMin: number; xMin: number; yMax: number; xMax: number }
/** KEYPOINTS × (y, x, score); y and x in fractions. */
export type Keypoints = ArrayLike<number>;

/** The first frame's crop is the middle square; without a torso it is the whole picture, padded. */
export function firstCrop(first: boolean, { width, height }: Size): Box {
  // the side that spans its axis: the shorter one for the middle square, the longer for the padded
  const byHeight = first === width > height;
  const h = byHeight ? 1 : width / height;
  const w = byHeight ? height / width : 1;
  const yMin = (1 - h) / 2;
  const xMin = (1 - w) / 2;
  return { yMin, xMin, yMax: yMin + h, xMax: xMin + w };
}

/** The crop for the next frame, from the keypoints of this one. */
export function nextCrop(k: Keypoints, size: Size): Box {
  const { width, height } = size;
  const score = (i: number) => k[i * 3 + 2];
  const torso = (score(L_HIP) > MIN_CROP_SCORE || score(R_HIP) > MIN_CROP_SCORE)
    && (score(L_SHOULDER) > MIN_CROP_SCORE || score(R_SHOULDER) > MIN_CROP_SCORE);
  if (!torso) return firstCrop(false, size);
  const y = (i: number) => k[i * 3] * height;
  const x = (i: number) => k[i * 3 + 1] * width;
  const cy = (y(L_HIP) + y(R_HIP)) / 2;
  const cx = (x(L_HIP) + x(R_HIP)) / 2;
  let half = 0;
  for (const i of [L_SHOULDER, R_SHOULDER, L_HIP, R_HIP]) half = Math.max(half, 1.9 * Math.abs(cy - y(i)), 1.9 * Math.abs(cx - x(i)));
  for (let i = 0; i < KEYPOINTS; i++) {
    if (score(i) >= MIN_CROP_SCORE) half = Math.max(half, 1.2 * Math.abs(cy - y(i)), 1.2 * Math.abs(cx - x(i)));
  }
  half = Math.min(half, Math.max(cx, width - cx, cy, height - cy));
  if (half > Math.max(width, height) / 2) return firstCrop(false, size);
  return { yMin: (cy - half) / height, xMin: (cx - half) / width, yMax: (cy + half) / height, xMax: (cx + half) / width };
}

/** The crop carried from frame to frame. */
export class CropTracker {
  private box: Box | null = null;
  /** The low-pass state of the crop; null until a frame has shown somebody. */
  private kept: Box | null = null;

  /** Where the next frame is to be read. */
  crop(size: Size): Box {
    this.box ??= firstCrop(true, size);
    return this.box;
  }

  /**
   * The model's keypoints, read in `crop`, as keypoints of the whole picture; null when the frame
   * shows nobody, and then the next crop starts afresh.
   */
  read(raw: Keypoints, crop: Box, size: Size): Float64Array | null {
    let sum = 0; let n = 0;
    for (let i = 0; i < KEYPOINTS; i++) if (raw[i * 3 + 2] > MIN_CROP_SCORE) { sum += raw[i * 3 + 2]; n++; }
    if (!n || sum / n < MIN_POSE_SCORE) {
      this.box = null;
      this.kept = null;
      return null;
    }
    const out = new Float64Array(KEYPOINTS * 3);
    for (let i = 0; i < KEYPOINTS; i++) {
      out[i * 3] = crop.yMin + raw[i * 3] * (crop.yMax - crop.yMin);
      out[i * 3 + 1] = crop.xMin + raw[i * 3 + 1] * (crop.xMax - crop.xMin);
      out[i * 3 + 2] = raw[i * 3 + 2];
    }
    const to = nextCrop(out, size);
    const was = this.kept ?? to;
    const mix = (key: keyof Box) => was[key] + CROP_ALPHA * (to[key] - was[key]);
    this.kept = { yMin: mix('yMin'), xMin: mix('xMin'), yMax: mix('yMax'), xMax: mix('xMax') };
    this.box = this.kept;
    return out;
  }
}
