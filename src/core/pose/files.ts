// The camera's pose model and its runtime as the site serves them (ADR 0037): public/pose/, copied
// byte for byte, pinned by SHA-256 in files.json (test/pose.test.ts refuses any other bytes). The
// download the camera button names is the sum of these files as they travel, never a typed figure.
import files from './files.json';

export interface PoseFile { path: string; bytes: number; /** Bytes as gzip sends them. */ gzip: number; sha256: string }

export const POSE_FILES: readonly PoseFile[] = files;
/** The folder on the site; src/core/offline.ts keeps it out of the offline precache. */
export const POSE_DIR = 'pose/';
/** The build of the WASM back end for a browser without SIMD, which loads it instead of the other. */
export const NO_SIMD = 'tfjs-backend-wasm.wasm';

/** What a press downloads, in bytes on the wire: every file but the back end's other build. */
export const downloadBytes = (list: readonly PoseFile[] = POSE_FILES): number =>
  list.filter((f) => f.path !== NO_SIMD).reduce((n, f) => n + f.gzip, 0);

/** The download as the button says it. */
export const downloadText = (bytes: number = downloadBytes()): string => `about ${Math.round(bytes / 1e6)} MB`;
