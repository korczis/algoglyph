// The camera's pose path (src/core/pose/, ADR 0037; korczis/algoglyph#72, #71). References come
// from outside the code under test: the files' SHA-256, the crops the library's own detector gives
// for the same keypoints (test/fixtures/pose/crop.json, made with @tensorflow-models/pose-detection
// 2.1.3's crop_utils.js and LowPassFilter), and a camera, a worker and a clock this file plays. The
// real model on a real picture is the browser gate's (scripts/lib/audit-arm.mjs).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { judgeAngles, judgeRequests, armPlates, POSES } from '../scripts/lib/audit-arm.mjs';
import { FRAME_MS } from '../src/core/camera';
import { LAZY, precacheList } from '../src/core/offline';
import { armScore, ARM_OFF, MIN_SCORE, pickSide, readArm, type ArmChoice } from '../src/core/pose/arm';
import { CropTracker, firstCrop, KEYPOINTS, type Box, type Size } from '../src/core/pose/crop';
import { downloadBytes, downloadText, NO_SIMD, POSE_DIR, POSE_FILES } from '../src/core/pose/files';
import { ArmCamera, armNote, cameraOn, isTrouble, readSize, type ArmState } from '../src/core/pose/session';
import type { Job, Reply } from '../src/core/pose/worker';

describe('pose: the files', () => {
  it('are the pinned bytes, all of them, with the licence and the authors beside them', () => {
    let gzip = 0;
    for (const f of POSE_FILES) {
      const b = readFileSync(`public/${POSE_DIR}${f.path}`);
      expect([f.path, b.length, createHash('sha256').update(b).digest('hex')]).toEqual([f.path, f.bytes, f.sha256]);
      gzip += gzipSync(b, { level: 9 }).length;
    }
    // two zlibs differ by a per cent on a small file; the button names their sum in whole megabytes
    expect(Math.abs(gzip / POSE_FILES.reduce((n, f) => n + f.gzip, 0) - 1)).toBeLessThan(0.005);
    const here = readdirSync(`public/${POSE_DIR}`, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
      .map((d) => `${d.parentPath}/${d.name}`.replaceAll('//', '/').replace(`public/${POSE_DIR}`, '')).sort();
    expect(here).toEqual([...POSE_FILES.map((f) => f.path), 'LICENSE.txt', 'NOTICE.txt'].sort());
    expect(readFileSync(`public/${POSE_DIR}LICENSE.txt`, 'utf8')).toMatch(/Apache License\s+Version 2\.0, January 2004/);
    const notice = readFileSync(`public/${POSE_DIR}NOTICE.txt`, 'utf8');
    for (const f of POSE_FILES) expect(notice).toContain(f.path.split('/')[0]);
  });

  it('are what the model\'s own manifest names', () => {
    const model = JSON.parse(readFileSync(`public/${POSE_DIR}movenet-thunder/model.json`, 'utf8')) as { weightsManifest: { paths: string[] }[] };
    expect(model.weightsManifest.flatMap((w) => w.paths).map((p) => `movenet-thunder/${p}`))
      .toEqual(POSE_FILES.map((f) => f.path).filter((p) => p.endsWith('.bin')));
  });

  it('give the size the button names, without the build a SIMD browser never loads', () => {
    const list = [{ path: 'a', bytes: 9e6, gzip: 6e6, sha256: '' }, { path: NO_SIMD, bytes: 9e6, gzip: 9e6, sha256: '' }, { path: 'b', bytes: 1e6, gzip: 5.6e6, sha256: '' }];
    expect(downloadBytes(list)).toBe(11.6e6);
    expect(downloadText(downloadBytes(list))).toBe('about 12 MB');
    expect(POSE_FILES.some((f) => f.path === NO_SIMD)).toBe(true);
    expect(downloadText()).toMatch(/^about \d+ MB$/);
  });

  it('stay out of the offline precache', () => {
    expect(LAZY).toContain(POSE_DIR);
    expect(precacheList(['index.html', ...POSE_FILES.map((f) => POSE_DIR + f.path)])).toEqual(['index.html']);
  });
});

describe('pose: the crop', () => {
  const corners = (b: Box) => [b.yMin, b.xMin, b.yMax, b.xMax];
  const runs = JSON.parse(readFileSync('test/fixtures/pose/crop.json', 'utf8')) as { size: Size; frames: { raw: number[]; crop: number[]; seen: boolean; wrist?: number[] }[] }[];

  it('is the library\'s own, frame after frame, and starts afresh when nobody is seen', () => {
    let seen = 0; let nobody = 0; let tight = 0;
    for (const { size, frames } of runs) {
      const t = new CropTracker();
      for (const f of frames) {
        const crop = t.crop(size);
        corners(crop).forEach((v, i) => expect(v).toBeCloseTo(f.crop[i], 9));
        const k = t.read(f.raw, crop, size);
        expect(k !== null).toBe(f.seen);
        if (!k) { nobody++; continue; }
        seen++;
        if (crop.yMax - crop.yMin < 0.95) tight++;
        expect(k[27]).toBeCloseTo(f.wrist![0], 9);
        expect(k[28]).toBeCloseTo(f.wrist![1], 9);
      }
    }
    // the fixture holds every case: a person, nobody, and a crop closer than the picture
    expect(Math.min(seen, nobody, tight)).toBeGreaterThan(0);
  });

  it('begins with the middle square, and without a torso pads the whole picture to one', () => {
    expect(corners(firstCrop(true, { width: 400, height: 200 }))).toEqual([0, 0.25, 1, 0.75]);
    expect(corners(firstCrop(false, { width: 400, height: 200 }))).toEqual([-0.5, 0, 1.5, 1]);
    expect(corners(firstCrop(true, { width: 200, height: 400 }))).toEqual([0.25, 0, 0.75, 1]);
    expect(corners(firstCrop(false, { width: 200, height: 400 }))).toEqual([0, -0.5, 1, 1.5]);
  });
});

/** Keypoints with the left and the right arm at the given scores. */
function keypoints(left: number, right: number): number[] {
  const k = Array.from({ length: KEYPOINTS }, (_, i) => [0.1 + i / 100, 0.2 + i / 100, 0.5]);
  for (const i of [5, 7, 9]) k[i][2] = left;
  for (const i of [6, 8, 10]) k[i][2] = right;
  k[9][2] = left - 0.1;
  return k.flat();
}

describe('pose: the arm', () => {
  it('is the one chosen, else the one read last while it is seen, else the better seen', () => {
    const k = keypoints(0.6, 0.8);
    expect(armScore(k, 'left')).toBeCloseTo(0.5, 12);
    expect(pickSide(k, 'left', 'right')).toBe('left');
    expect(pickSide(k, 'right', null)).toBe('right');
    expect(pickSide(k, 'auto', null)).toBe('right');
    expect(pickSide(k, 'auto', 'left')).toBe('left');
    expect(pickSide(keypoints(MIN_SCORE, 0.8), 'auto', 'left')).toBe('right');
    expect(pickSide(keypoints(0.9, 0.7), 'auto', null)).toBe('left');
  });

  it('is mirrored, carries its least score, and its picture\'s shape', () => {
    const r = readArm(keypoints(0.6, 0.8), 'left', 4 / 3, 12);
    expect(r).toMatchObject({ side: 'left', t: 12, aspect: 4 / 3 });
    expect(r.score).toBeCloseTo(0.5, 12);
    expect(r.wrist.x).toBeCloseTo(1 - 0.29, 12);
    expect(r.wrist.y).toBeCloseTo(0.19, 12);
    expect(r.shoulder.x).toBeCloseTo(1 - 0.25, 12);
    expect(readArm(keypoints(0.6, 0.8), 'right', 1, 0).elbow.y).toBeCloseTo(0.18, 12);
  });
});

// ---- the camera's life, on a camera, a video, a worker and a clock played here ------------------
class Track extends EventTarget { readyState = 'live'; stop() { this.readyState = 'ended'; } }
class Doc extends EventTarget {
  visibilityState = 'visible';
  drawn = 0;
  createElement() {
    return { width: 0, height: 0, getContext: () => ({
      drawImage: () => { this.drawn++; },
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    }) };
  }
}
class FakeWorker {
  static made: FakeWorker[] = [];
  jobs: Job[] = []; ended = false;
  onmessage: ((e: { data: Reply }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor() { FakeWorker.made.push(this); }
  postMessage(j: Job) { this.jobs.push(j); }
  terminate() { this.ended = true; }
}

function stage(o: { shows?: boolean; media?: unknown; choice?: ArmChoice } = {}) {
  FakeWorker.made = [];
  const doc = new Doc();
  let clock = 1000;
  let frames: (() => void)[] = [];
  vi.stubGlobal('document', doc);
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const track = new Track();
  const stream = { getTracks: () => [track] };
  const video = Object.assign(new EventTarget(), {
    readyState: o.shows === false ? 0 : 4, videoWidth: 1280, videoHeight: 720, currentTime: 0,
    srcObject: null as unknown, play: () => Promise.reject(new Error('no sound of it')),
  });
  const states: string[] = []; const parts: number[] = [];
  const cam = new ArmCamera({
    video: video as unknown as HTMLVideoElement, base: 'https://site/pose/', choice: () => o.choice ?? 'auto',
    onState: (s, d) => states.push(d ? `${s}: ${d}` : s), onProgress: (x) => parts.push(x),
  });
  const media = (o.media ?? { getUserMedia: async () => stream }) as MediaDevices;
  return {
    cam, doc, track, video, states, parts, media, worker: () => FakeWorker.made.at(-1)!,
    say: (r: Reply) => FakeWorker.made.at(-1)!.onmessage!({ data: r }),
    tick: (ms: number) => { clock += ms; const now = frames; frames = []; for (const f of now) f(); },
  };
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('pose: the camera\'s life', () => {
  it('reads one frame at a time from the camera\'s first picture until it is stopped', async () => {
    const h = stage();
    expect(h.cam.view()).toBe(ARM_OFF);
    await h.cam.start(h.media);
    expect(h.states).toEqual(['asking', 'loading']);
    expect(h.worker().jobs).toEqual([{ op: 'load', base: 'https://site/pose/' }]);
    h.say({ op: 'progress', part: 0.5 });
    expect(h.parts).toEqual([0.5]);
    h.say({ op: 'ready' });
    expect(h.states.at(-1)).toBe('on');
    expect(h.cam.view()).toEqual({ on: true, reading: null, frames: 0 });
    expect(h.worker().jobs[1]).toMatchObject({ op: 'frame', width: 640, height: 360, crop: { yMin: 0, yMax: 1 } });
    h.say({ op: 'pose', keypoints: Float32Array.from(keypoints(0.9, 0.5)) });
    expect(h.cam.view()).toMatchObject({ on: true, frames: 1, reading: { side: 'left', t: 1000, aspect: 640 / 360 } });
    // the camera has no new picture yet: nothing is read twice
    h.tick(16); h.tick(16);
    expect(h.worker().jobs).toHaveLength(2);
    h.video.currentTime = 0.04;
    h.tick(16);
    expect(h.worker().jobs).toHaveLength(3);
    h.say({ op: 'pose', keypoints: new Float32Array(KEYPOINTS * 3) });
    expect(h.cam.view()).toEqual({ on: true, reading: null, frames: 2 });
    // a second press while it is on does nothing
    await h.cam.start(h.media);
    expect(FakeWorker.made).toHaveLength(1);
    h.cam.stop();
    expect([h.states.at(-1), h.track.readyState, h.worker().ended, h.video.srcObject]).toEqual(['off', 'ended', true, null]);
    expect(h.cam.view()).toBe(ARM_OFF);
    // answers and frames on their way arrive at nobody; a second stop is not a second word
    h.say({ op: 'pose', keypoints: Float32Array.from(keypoints(0.9, 0.5)) });
    h.video.currentTime = 1; h.tick(16);
    h.cam.stop();
    expect(h.cam.view()).toBe(ARM_OFF);
    expect(h.states).toEqual(['asking', 'loading', 'on', 'off']);
  });

  it('counts the pictures shown where the browser tells them, since a frozen camera\'s clock runs on', async () => {
    const h = stage();
    let told: (() => void) | null = null;
    Object.assign(h.video, { requestVideoFrameCallback: (f: () => void) => { told = f; return 1; } });
    const picture = () => { const f = told!; told = null; f(); };
    await h.cam.start(h.media);
    h.say({ op: 'ready' });
    h.say({ op: 'pose', keypoints: new Float32Array(51) });
    h.video.currentTime = 1; h.tick(16);
    expect(h.worker().jobs).toHaveLength(2);
    picture(); h.tick(16);
    expect(h.worker().jobs).toHaveLength(3);
    h.say({ op: 'pose', keypoints: new Float32Array(51) });
    h.video.currentTime = 9; h.tick(FRAME_MS + 1);
    expect(h.states.at(-1)).toBe('silent');
    // a picture told after the end asks for no more
    picture();
    expect(told).toBeNull();
  });

  it('ends with a hidden tab, an unplugged camera, a frozen picture, and a worker that fails', async () => {
    const ways: [string, (h: ReturnType<typeof stage>) => void][] = [
      ['hidden', (h) => { h.doc.dispatchEvent(new Event('visibilitychange')); expect(h.states.at(-1)).toBe('on'); h.doc.visibilityState = 'hidden'; h.doc.dispatchEvent(new Event('visibilitychange')); }],
      ['lost', (h) => { h.track.dispatchEvent(new Event('ended')); }],
      ['silent', (h) => { h.say({ op: 'pose', keypoints: new Float32Array(51) }); h.tick(FRAME_MS); expect(h.states.at(-1)).toBe('on'); h.tick(1); }],
      ['failed: out of memory', (h) => h.say({ op: 'failed', reason: 'out of memory' })],
      ['failed: the worker did not start', (h) => h.worker().onerror!({ message: '' })],
    ];
    for (const [state, leave] of ways) {
      const h = stage();
      await h.cam.start(h.media);
      h.say({ op: 'ready' });
      leave(h);
      expect([h.states.at(-1), h.track.readyState, h.worker().ended]).toEqual([state, 'ended', true]);
      // a late end of the same track says nothing more
      h.track.dispatchEvent(new Event('ended'));
      expect(h.states.filter((s) => s === state)).toHaveLength(1);
    }
  });

  it('loads no model for a refusal, no camera, no camera API or a camera without a picture', async () => {
    const no = (name: string) => ({ getUserMedia: () => Promise.reject(new DOMException('m', name)) });
    for (const [media, state] of [[no('NotAllowedError'), 'denied: m'], [no('NotFoundError'), 'none: m'], [no('NotReadableError'), 'failed: m'], [{}, 'unsupported']] as const) {
      const h = stage({ media });
      await h.cam.start(h.media);
      expect(h.states.at(-1)).toBe(state);
      expect(FakeWorker.made).toHaveLength(0);
    }
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const h = stage({ shows: false });
    const started = h.cam.start(h.media);
    await vi.advanceTimersByTimeAsync(FRAME_MS + 1);
    await started;
    expect([h.states.at(-1), h.track.readyState, FakeWorker.made.length]).toEqual(['silent', 'ended', 0]);
  });

  it('switches off a camera that comes after the reader has stopped or left', async () => {
    let give = (_: unknown) => {};
    let refuse = (_: unknown) => {};
    const media = { getUserMedia: () => new Promise((yes, no) => { give = yes; refuse = no; }) };
    const h = stage({ media });
    const asked = h.cam.start(h.media);
    h.cam.stop();
    give({ getTracks: () => [h.track] });
    await asked;
    expect([h.states, h.track.readyState, FakeWorker.made.length]).toEqual([['asking', 'off'], 'ended', 0]);
    const again = h.cam.start(h.media);
    h.cam.stop();
    refuse(new DOMException('late', 'NotAllowedError'));
    await again;
    expect(h.states.at(-1)).toBe('off');
    // stopped between the camera and its first picture
    const s = stage();
    const first = s.cam.start(s.media);
    await Promise.resolve(); await Promise.resolve();
    s.cam.stop();
    await first;
    expect([s.states.at(-1), FakeWorker.made.length]).toEqual(['off', 0]);
  });

  it('has a sentence for each state, and reads a picture at most 640 wide', () => {
    const states: ArmState[] = ['off', 'asking', 'loading', 'on', 'hidden', 'denied', 'none', 'unsupported', 'silent', 'lost', 'failed'];
    expect(new Set(states.map((s) => armNote(s, 'why'))).size).toBe(states.length);
    expect(armNote('failed', 'why')).toContain('why');
    expect(states.filter(cameraOn)).toEqual(['loading', 'on']);
    for (const s of states.filter(cameraOn)) expect(armNote(s)).toMatch(/^The camera is on/);
    expect(states.filter(isTrouble)).toEqual(states.slice(4));
    expect(readSize(1920, 1080)).toEqual({ width: 640, height: 360 });
    expect(readSize(320, 240)).toEqual({ width: 320, height: 240 });
  });
});

describe('pose: nothing recorded, stored or sent', () => {
  it('no source names a recorder, a store, an export or another origin, and no sound is asked for', () => {
    for (const f of readdirSync('src/core/pose').filter((x) => x.endsWith('.ts'))) {
      const code = readFileSync(`src/core/pose/${f}`, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(code, f).not.toMatch(/\b(MediaRecorder|captureStream|toDataURL|toBlob|createObjectURL|fetch|XMLHttpRequest|sendBeacon|WebSocket|RTCPeerConnection|localStorage|sessionStorage|indexedDB|caches)\b|https?:/);
      if (f === 'session.ts') expect(code).toMatch(/audio: false/);
    }
  });
});

describe('pose: the gate\'s own judges refuse what they must', () => {
  it('angles off the clip, a person in the empty scene, a missing pose, a frozen angle', () => {
    const right = POSES.map((t) => (t === null ? null : t + 3));
    const but = (i: number, v: number | null) => right.map((x, k) => (k === i ? v : x));
    expect(judgeAngles(right)).toEqual([]);
    expect(judgeAngles(but(POSES.length - 1, 90)).join()).toMatch(/empty scene/);
    expect(judgeAngles(but(0, null)).join()).toMatch(/no angle/);
    expect(judgeAngles(but(2, 170)).join()).toMatch(/170° was read/);
    expect(judgeAngles(POSES.map((t) => (t === null ? null : 110))).join()).toMatch(/span 0°/);
    expect(judgeAngles(POSES.map(() => undefined)).join()).toMatch(/span 0°/);
  });

  it('a request elsewhere, a POST, a file missing and one too many; the plates come from their code', () => {
    const get = (url: string) => ({ method: 'GET', url });
    const ok = [get('https://a/pose/x'), get('https://a/assets/worker.js'), get('blob:https://a/1')];
    expect(judgeRequests(ok, 'https://a/', ['x'])).toEqual([]);
    expect(judgeRequests([...ok, get('https://b/x'), { method: 'POST', url: 'https://a/' }], 'https://a/', ['x'])).toHaveLength(2);
    expect(judgeRequests(ok, 'https://a/', ['x', 'y']).join()).toMatch(/did not load y/);
    expect(judgeRequests(ok, 'https://a/', []).join()).toMatch(/does not count/);
    expect(armPlates()).toEqual(['joint-angle', 'one-euro-filter']);
  });
});
