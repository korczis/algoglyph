// One camera frame for a plate's declared input (korczis/algoglyph#70). Only on the reader's click:
// the page asks for the camera, takes one frame into a canvas that is never shown, reads its
// pixels and switches the camera off at once, whatever happened. Nothing is recorded, kept or
// sent: no recorder, no storage, no network (test/camera.test.ts checks this source); the pixels go
// to the plate's own `camera.frame`, and only the table it derives reaches the page's data store.

/** Where the camera stands, as the data card says it. */
export type CameraState = 'idle' | 'asking' | 'taken' | 'denied' | 'none' | 'unsupported' | 'failed';

export type Frame =
  | { ok: true; rgba: Uint8ClampedArray; width: number; height: number }
  | { ok: false; state: Exclude<CameraState, 'idle' | 'asking' | 'taken'>; reason: string };

/** How long a started camera may take to deliver its first frame. */
export const FRAME_MS = 8000;

/** What the card says in each state; `detail` is the frame's summary or the failure's reason. */
export function cameraNote(state: CameraState, detail = ''): string {
  switch (state) {
    case 'asking': return 'Asking for the camera: allow it in the browser\'s prompt.';
    case 'taken': return `Taken: ${detail}. The camera is off again and the frame is gone; only its colour remains.`;
    case 'denied': return 'The camera was not allowed. The plate keeps its current input; allow the camera in the site settings to try again.';
    case 'none': return 'No camera was found. The plate keeps its current input; attach or paste a spectrum instead.';
    case 'unsupported': return 'This browser offers no camera to this page. The plate keeps its current input.';
    case 'failed': return `No frame was taken: ${detail}. The plate keeps its current input.`;
    default: return '';
  }
}

/** A getUserMedia refusal as a state: the reader's no, no device, or anything else. */
export function refusal(err: unknown): Frame & { ok: false } {
  const name = err instanceof Error || err instanceof DOMException ? err.name : '';
  const message = err instanceof Error || err instanceof DOMException ? err.message : String(err);
  if (name === 'NotAllowedError' || name === 'SecurityError') return { ok: false, state: 'denied', reason: message };
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return { ok: false, state: 'none', reason: message };
  return { ok: false, state: 'failed', reason: message || name || 'the camera did not start' };
}

/** Resolve once the video has a frame to draw, or reject after `ms`. */
function firstFrame(video: HTMLVideoElement, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('the camera sent no frame')), ms);
    const ready = () => {
      if (video.readyState < 2 || !video.videoWidth) return;
      clearTimeout(timer);
      resolve();
    };
    video.addEventListener('loadeddata', ready);
    video.addEventListener('playing', ready);
    ready();
  });
}

/** Ask for the camera, take one frame, stop the camera. */
export async function grabFrame(media: MediaDevices | undefined = navigator.mediaDevices, ms = FRAME_MS): Promise<Frame> {
  if (!media?.getUserMedia) return { ok: false, state: 'unsupported', reason: 'no camera API on this page' };
  let stream: MediaStream;
  try {
    stream = await media.getUserMedia({ video: true, audio: false });
  } catch (err) {
    return refusal(err);
  }
  const video = document.createElement('video');
  try {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    // the wait is bounded from the start: play() of a stream that never sends a frame may never settle
    const ready = firstFrame(video, ms);
    video.play().catch(() => undefined);
    await ready;
    const width = video.videoWidth;
    const height = video.videoHeight;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(video, 0, 0, width, height);
    return { ok: true, rgba: g.getImageData(0, 0, width, height).data, width, height };
  } catch (err) {
    return refusal(err);
  } finally {
    for (const t of stream.getTracks()) t.stop();
    video.srcObject = null;
  }
}
