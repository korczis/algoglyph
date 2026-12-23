// The camera while a plate reads an arm from it (ADR 0037; korczis/algoglyph#72, #71). It starts
// only on the reader's press and stays on, unlike the single frame of src/core/camera.ts, until
// they stop it, leave the plate or hide the tab: each way out ends every track, the worker and the
// video. The model and its runtime are asked for only once the camera has shown a frame, from the
// site itself. A frame is drawn into a canvas that is never shown, handed to the worker and gone:
// nothing is recorded, stored or sent (test/pose.test.ts checks this source).
import { FRAME_MS, firstFrame, refusal } from '../camera';
import { ARM_OFF, pickSide, readArm, type ArmChoice, type ArmView, type Side } from './arm';
import { CropTracker, type Box, type Size } from './crop';
import type { Job, Reply } from './worker';

/** Why the camera is off again without the reader's doing, or how it stands. */
export type ArmState = 'off' | 'asking' | 'loading' | 'on' | 'hidden' | 'denied' | 'none' | 'unsupported' | 'silent' | 'lost' | 'failed';

/** Whether the camera is on in a state: what the page's sign and its Stop button follow. */
export const cameraOn = (s: ArmState): boolean => s === 'loading' || s === 'on';
/** Whether a state is news the reader did not ask for. */
export const isTrouble = (s: ArmState): boolean => !['off', 'asking', 'loading', 'on'].includes(s);

/** What the page says in each state; `detail` is a failure's reason. */
export function armNote(state: ArmState, detail = ''): string {
  switch (state) {
    case 'off': return 'The camera is off.';
    case 'asking': return 'Asking for the camera: allow it in the browser\'s prompt.';
    case 'loading': return 'The camera is on. Loading the pose model.';
    case 'on': return 'The camera is on and the plate reads your arm. Stop it here; leaving the plate or hiding the tab stops it too.';
    case 'hidden': return 'The camera was switched off when the tab was hidden. Press the button to start again.';
    case 'denied': return 'The camera was not allowed. The plate keeps its own input; allow the camera in the site settings to try again.';
    case 'none': return 'No camera was found. The plate keeps its own input.';
    case 'unsupported': return 'This browser offers no camera to this page. The plate keeps its own input.';
    case 'silent': return 'The camera sent no picture, so it was switched off. Close other programs that use it, or uncover it, and try again.';
    case 'lost': return 'The camera was disconnected or taken back. Press the button to start again.';
    case 'failed': return `The camera was switched off, because the arm could not be read: ${detail}.`;
  }
}

/** The widest picture handed to the model, which reads a 256-pixel square of it. */
const MAX_WIDTH = 640;

/** The picture's size as it is read: the camera's own, at most MAX_WIDTH wide. */
export function readSize(width: number, height: number): Size {
  const k = Math.min(1, MAX_WIDTH / width);
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

export interface ArmOptions {
  /** The page's preview, which also shows the reader that the camera is on. */
  video: HTMLVideoElement;
  /** Where public/pose/ is served, absolute. */
  base: string;
  choice: () => ArmChoice;
  onState: (state: ArmState, detail: string) => void;
  /** The share of the model that has arrived, 0 to 1. */
  onProgress: (part: number) => void;
}

export class ArmCamera {
  /** Counts starts and stops: an answer that belongs to an earlier one is dropped. */
  private run = 0;
  private stream: MediaStream | null = null;
  private worker: Worker | null = null;
  private state: ArmState = 'off';
  private now: ArmView = ARM_OFF;
  private side: Side | null = null;

  constructor(private readonly o: ArmOptions) {}

  view(): ArmView { return this.now; }

  private say(state: ArmState, detail = ''): void {
    this.state = state;
    this.o.onState(state, detail);
  }

  private readonly onHide = () => { if (document.visibilityState === 'hidden') this.stop('hidden'); };

  /** On the reader's press only. */
  async start(media: MediaDevices | undefined = navigator.mediaDevices): Promise<void> {
    if (this.state === 'asking' || cameraOn(this.state)) return;
    if (!media?.getUserMedia) { this.say('unsupported'); return; }
    const run = ++this.run;
    document.addEventListener('visibilitychange', this.onHide);
    this.say('asking');
    try {
      const stream = await media.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      // stopped while the browser asked: the camera it then gave is switched off unread
      if (run !== this.run) { for (const t of stream.getTracks()) t.stop(); return; }
      this.stream = stream;
      for (const t of stream.getTracks()) t.addEventListener('ended', () => { if (run === this.run) this.stop('lost'); });
      const { video } = this.o;
      video.srcObject = stream;
      this.say('loading');
      const shown = firstFrame(video, FRAME_MS).then(() => true, () => false);
      video.play().catch(() => undefined);
      const seen = await shown;
      if (run !== this.run) return;
      if (seen) this.load(run); else this.stop('silent');
    } catch (err) {
      if (run !== this.run) return;
      const r = refusal(err);
      this.stop(r.state, r.reason);
    }
  }

  private load(run: number): void {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    const { video } = this.o;
    const tracker = new CropTracker();
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    let size: Size = { width: 0, height: 0 };
    let crop: Box = { yMin: 0, xMin: 0, yMax: 1, xMax: 1 };
    let taken = performance.now();
    let last = -1;
    // a stream's clock runs on when its camera freezes, so the pictures shown are counted; a browser
    // without the callback has only the clock
    let pictures = 0;
    const count = () => { if (run === this.run) { pictures++; video.requestVideoFrameCallback(count); } };
    const counts = typeof video.requestVideoFrameCallback === 'function';
    if (counts) video.requestVideoFrameCallback(count);
    // one frame at a time: the next is taken when the model has read this one and the camera has a new one
    const next = () => {
      if (run !== this.run) return;
      const picture = counts ? pictures : video.currentTime;
      if (picture === last) {
        if (performance.now() - taken > FRAME_MS) this.stop('silent'); else requestAnimationFrame(next);
        return;
      }
      last = picture;
      taken = performance.now();
      size = readSize(video.videoWidth, video.videoHeight);
      if (canvas.width !== size.width || canvas.height !== size.height) Object.assign(canvas, size);
      g.drawImage(video, 0, 0, size.width, size.height);
      const rgba = g.getImageData(0, 0, size.width, size.height).data.buffer;
      crop = tracker.crop(size);
      worker.postMessage({ op: 'frame', rgba, ...size, crop } satisfies Job, [rgba]);
    };
    const answer = (r: Reply) => {
      if (run !== this.run) return;
      if (r.op === 'progress') this.o.onProgress(r.part);
      else if (r.op === 'failed') this.stop('failed', r.reason);
      else if (r.op === 'ready') {
        this.now = { on: true, reading: null, frames: 0 };
        this.say('on');
        next();
      } else {
        const k = tracker.read(r.keypoints, crop, size);
        if (k) this.side = pickSide(k, this.o.choice(), this.side);
        this.now = { on: true, reading: k && readArm(k, this.side!, size.width / size.height, taken), frames: this.now.frames + 1 };
        next();
      }
    };
    worker.onmessage = (ev: MessageEvent<Reply>) => answer(ev.data);
    worker.onerror = (ev) => answer({ op: 'failed', reason: ev.message || 'the worker did not start' });
    worker.postMessage({ op: 'load', base: this.o.base } satisfies Job);
  }

  /** Switch everything off: the tracks, the worker, the preview. Harmless when it is off already. */
  stop(state: ArmState = 'off', detail = ''): void {
    if (this.state !== 'asking' && !cameraOn(this.state)) return;
    this.run++;
    document.removeEventListener('visibilitychange', this.onHide);
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.worker?.terminate();
    this.worker = null;
    this.o.video.srcObject = null;
    this.now = ARM_OFF;
    this.side = null;
    this.say(state, detail);
  }
}
