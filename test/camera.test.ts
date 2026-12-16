// The camera path of a plate's declared input (#70, src/core/camera.ts): every refusal becomes a
// state the card names, a page without the camera API says so, and the source can neither record,
// keep nor send a frame. Taking a real frame is the browser gate's (scripts/lib/audit-camera.mjs:
// Chromium's fake device, a denied prompt, no camera, a dark frame, a camera that sends nothing).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cameraNote, grabFrame, refusal, type CameraState } from '../src/core/camera';

const failing = (name: string, message = 'm') => ({
  getUserMedia: () => Promise.reject(new DOMException(message, name)),
}) as unknown as MediaDevices;

describe('camera: states', () => {
  it('a refusal is the reader\'s no, no device, or a failure that keeps its message', () => {
    expect(refusal(new DOMException('no', 'NotAllowedError')).state).toBe('denied');
    expect(refusal(new DOMException('no', 'SecurityError')).state).toBe('denied');
    expect(refusal(new DOMException('none', 'NotFoundError')).state).toBe('none');
    expect(refusal(new DOMException('none', 'OverconstrainedError')).state).toBe('none');
    expect(refusal(new DOMException('busy', 'NotReadableError'))).toEqual({ ok: false, state: 'failed', reason: 'busy' });
    expect(refusal(new Error('the camera sent no frame')).reason).toBe('the camera sent no frame');
    expect(refusal('odd')).toEqual({ ok: false, state: 'failed', reason: 'odd' });
    expect(refusal(new DOMException('', 'AbortError')).reason).toBe('AbortError');
  });

  it('a page without the camera API, and every refusal, ends before any frame is taken', async () => {
    expect(await grabFrame(undefined)).toEqual({ ok: false, state: 'unsupported', reason: 'no camera API on this page' });
    expect(await grabFrame({} as MediaDevices)).toMatchObject({ ok: false, state: 'unsupported' });
    expect(await grabFrame(failing('NotAllowedError'))).toMatchObject({ ok: false, state: 'denied' });
    expect(await grabFrame(failing('NotFoundError'))).toMatchObject({ ok: false, state: 'none' });
  });

  it('the card says each state, and says the frame is gone once taken', () => {
    const states: Exclude<CameraState, 'idle'>[] = ['asking', 'taken', 'denied', 'none', 'unsupported', 'failed'];
    const notes = states.map((s) => cameraNote(s, 'detail'));
    expect(notes.every(Boolean)).toBe(true);
    expect(new Set(notes).size).toBe(states.length);
    expect(cameraNote('taken', 'a frame')).toMatch(/camera is off again and the frame is gone/);
    expect(cameraNote('failed', 'busy')).toMatch(/busy/);
    for (const s of ['denied', 'none', 'unsupported', 'failed'] as const) expect(cameraNote(s)).toMatch(/keeps its current input/);
  });
});

describe('camera: nothing recorded, kept or sent', () => {
  it('the source names no recorder, storage, export or network API, and asks for no sound', () => {
    const code = readFileSync('src/core/camera.ts', 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toMatch(/\b(MediaRecorder|captureStream|toDataURL|toBlob|createObjectURL|fetch|XMLHttpRequest|sendBeacon|WebSocket|RTCPeerConnection|localStorage|sessionStorage|indexedDB|caches)\b/);
    expect(code).toMatch(/audio: false/);
    // the camera is stopped in a finally: on success and on every failure after it started
    expect(code).toMatch(/finally \{\s*for \(const t of stream\.getTracks\(\)\) t\.stop\(\);/);
  });
});
