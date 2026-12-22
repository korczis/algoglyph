// MoveNet SinglePose Thunder on TensorFlow.js, off the main thread (ADR 0037). The page posts
// where the files are, then one frame at a time with the crop to read; back come the model's 17
// keypoints in that crop. Every file is the site's own (public/pose/); a frame lives in this
// worker only while it is read, and the worker ends with the camera.
import type { Box } from './crop';

export type Job =
  | { op: 'load'; base: string }
  | { op: 'frame'; rgba: ArrayBuffer; width: number; height: number; crop: Box };

export type Reply =
  | { op: 'progress'; part: number }
  | { op: 'ready' }
  | { op: 'pose'; keypoints: Float32Array }
  | { op: 'failed'; reason: string };

/** The little of TensorFlow.js used here; its files come from public/pose/, not from a package. */
interface Tensor { dispose(): void; dataSync(): Float32Array }
interface Model { execute(x: Tensor): Tensor }
interface Tf {
  env(): { set(flag: string, value: boolean): void };
  setBackend(name: string): Promise<boolean>;
  ready(): Promise<void>;
  wasm: { setWasmPaths(prefix: string): void };
  loadGraphModel(url: string, opts: { onProgress(part: number): void }): Promise<Model>;
  tidy<T>(fn: () => T): T;
  tensor2d(v: number[][]): Tensor;
  zeros(shape: number[], type: string): Tensor;
  cast(x: Tensor, type: string): Tensor;
  expandDims(x: Tensor): Tensor;
  browser: { fromPixels(p: ImageData): Tensor };
  image: { cropAndResize(x: Tensor, box: Tensor, index: Tensor, size: [number, number], how: string, outside: number): Tensor };
}

/** The side of the square Thunder reads. */
const INPUT = 256;
const post = (r: Reply) => (self as unknown as Worker).postMessage(r);
let tf: Tf;
let model: Model;

async function load(base: string): Promise<void> {
  // UMD files: each adds itself to globalThis.tf, in this order
  for (const f of ['tf-core.min.js', 'tf-converter.min.js', 'tf-backend-wasm.min.js']) await import(/* @vite-ignore */ base + f);
  tf = (globalThis as unknown as { tf: Tf }).tf;
  // the site is not cross-origin isolated, so there is no shared memory and no threaded build
  tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false);
  tf.wasm.setWasmPaths(base);
  if (!(await tf.setBackend('wasm'))) throw new Error('the WebAssembly back end did not start');
  await tf.ready();
  model = await tf.loadGraphModel(`${base}movenet-thunder/model.json`, { onProgress: (part) => post({ op: 'progress', part }) });
}

/** One frame: the crop resized to the model's square as the library's detector does it, then read. */
function read({ rgba, width, height, crop }: Job & { op: 'frame' }): Float32Array {
  const out = tf.tidy(() => {
    const frame = tf.browser.fromPixels(new ImageData(new Uint8ClampedArray(rgba), width, height));
    const box = tf.tensor2d([[crop.yMin, crop.xMin, crop.yMax, crop.xMax]]);
    const square = tf.image.cropAndResize(tf.expandDims(frame), box, tf.zeros([1], 'int32'), [INPUT, INPUT], 'bilinear', 0);
    return model.execute(tf.cast(square, 'int32'));
  });
  const keypoints = out.dataSync().slice();
  out.dispose();
  return keypoints;
}

self.onmessage = async (ev: MessageEvent<Job>) => {
  const job = ev.data;
  try {
    if (job.op === 'load') {
      await load(job.base);
      post({ op: 'ready' });
    } else post({ op: 'pose', keypoints: read(job) });
  } catch (e) {
    post({ op: 'failed', reason: e instanceof Error ? e.message : String(e) });
  }
};
