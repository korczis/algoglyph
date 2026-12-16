// The microphone as fft-butterfly's live input (#73, src/engines/signal/microphone.ts): the
// newest samples averaged down to about 8 kHz, a browser that asks, refuses, waits for a press or
// has no microphone at all, the tracks stopped when the option is left, and the kernel's peak at
// the tone it hears. The browser's own path is driven for real by the browser gate
// (scripts/lib/audit-draw.mjs, Chromium's fake audio device playing a known tone).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decimate, MIC_OPTION, Microphone, TARGET_RATE, type Live } from '../src/engines/signal/microphone';
import { Meter, type View } from '../src/engines/signal/trace';
import { kernel } from '../src/kernels/signal/fft-butterfly';

afterEach(() => { vi.unstubAllGlobals(); });

/** A fake browser: a microphone playing `tone` Hz at `rate`, an AudioContext in `state`. */
function browser(opts: { rate?: number; tone?: number; state?: 'running' | 'suspended'; refuse?: string } = {}) {
  const { rate = 48000, tone = 1000, state = 'running', refuse } = opts;
  const stopped: string[] = [];
  const listeners = new Map<string, () => void>();
  const track = { stop: () => stopped.push('track') };
  const ctx = {
    sampleRate: rate,
    state,
    resume: vi.fn(async () => { ctx.state = 'running'; }),
    close: vi.fn(async () => { stopped.push('audio'); }),
    createAnalyser: () => ({
      fftSize: 0,
      getFloatTimeDomainData(buf: Float32Array) {
        for (let i = 0; i < buf.length; i++) buf[i] = Math.cos((2 * Math.PI * tone * i) / rate);
      },
    }),
    createMediaStreamSource: () => ({ connect: () => {} }),
  };
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: vi.fn(async () => {
        if (refuse) throw Object.assign(new Error('no'), { name: refuse });
        return { getTracks: () => [track] };
      }),
    },
  });
  vi.stubGlobal('AudioContext', function AudioContext() { return ctx; });
  vi.stubGlobal('window', {
    addEventListener: (ev: string, fn: () => void, o: { signal: AbortSignal }) => {
      listeners.set(ev, fn);
      o.signal.addEventListener('abort', () => listeners.delete(ev));
    },
  });
  return { ctx, stopped, listeners };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('the microphone: samples', () => {
  it('averages blocks of the newest samples', () => {
    expect([...decimate([9, 9, 1, 3, 5, 7, 2, 4], 3, 2)]).toEqual([2, 6, 3]);
    expect([...decimate([1, 2, 3], 3, 1)]).toEqual([1, 2, 3]);
  });

  it('hears a tone at about 8 kHz: 48 kHz averaged 6 to 1', async () => {
    const { stopped } = browser({ rate: 48000 });
    const mic = new Microphone();
    expect(mic.take(64)).toBeNull();
    mic.want(true);
    expect(mic.phase).toBe('asking');
    expect(mic.status()).toMatch(/^asking/);
    await settle();
    expect(mic.phase).toBe('live');
    expect(mic.status()).toBe('live, 8000 Hz (48000 Hz averaged 6 to 1)');
    const got = mic.take(64)!;
    expect(got.fs).toBe(TARGET_RATE);
    expect(got.x.length).toBe(64);
    mic.want(false);
    expect(mic.phase).toBe('off');
    expect(mic.status()).toBe('off');
    expect(stopped).toEqual(['track', 'audio']);
    expect(mic.take(64)).toBeNull();
  });

  it('averages less when the transform asks for more than the window holds at the full factor', async () => {
    browser({ rate: 48000 });
    const mic = new Microphone();
    await mic.start();
    expect(mic.take(1024)!.fs).toBe(12000);
  });

  it('waits for a press when the browser starts the sound suspended, then listens', async () => {
    const { listeners } = browser({ state: 'suspended' });
    const mic = new Microphone();
    await mic.start();
    expect(mic.phase).toBe('waiting');
    expect(mic.status()).toMatch(/^waiting for a press or a key/);
    expect([...listeners.keys()].sort()).toEqual(['keydown', 'pointerdown']);
    listeners.get('keydown')!();
    await settle();
    expect(mic.phase).toBe('live');
    expect(listeners.size).toBe(0);
  });

  it('says so when the reader refuses, and when the browser has no microphone', async () => {
    browser({ refuse: 'NotAllowedError' });
    const mic = new Microphone();
    await mic.start();
    expect(mic.phase).toBe('refused');
    expect(mic.status()).toBe('refused (NotAllowedError): the seeded signals still run');
    vi.stubGlobal('navigator', {});
    const none = new Microphone();
    none.want(true);
    expect(none.phase).toBe('absent');
    expect(none.status()).toBe('not available in this browser');
  });

  it('drops an answer that comes after the option was left', async () => {
    const { stopped } = browser();
    const mic = new Microphone();
    const asked = mic.start();
    mic.stop();
    await asked;
    expect(mic.phase).toBe('off');
    expect(stopped).toEqual(['track']);
  });
});

describe('fft-butterfly on the microphone', () => {
  const last = (n: string, live?: Live): View => {
    let v: View | undefined;
    for (const s of kernel.run({ n, signal: MIC_OPTION }, 1, new Meter(), undefined, live)) if (s) v = s;
    return v!;
  };
  const stat = (v: View, label: string) => v.stats.find((s) => s.label === label)?.value;

  it('listens only while the option is picked', () => {
    expect(kernel.listens!({ signal: MIC_OPTION })).toBe(true);
    expect(kernel.listens!({ signal: 'tones' })).toBe(false);
  });

  it('peaks at the tone it hears: 1000 Hz on bin 8 of 64 at 8 kHz', () => {
    const live: Live = {
      take: (n) => ({ x: Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 1000 * i) / 8000)), fs: 8000 }),
      status: () => 'live, test tone',
    };
    const v = last('64', live);
    expect(stat(v, 'Peak frequency (measured)')).toBe('1.000 kHz');
    expect(stat(v, 'Microphone')).toBe('live, test tone');
    expect(v.panels[0].title).toBe('Input, the microphone, its newest 64 samples at 8.000 kHz');
  });

  it('transforms silence until the microphone answers, and says why', () => {
    const v = last('32', { take: () => null, status: () => 'asking the browser for the microphone' });
    expect(stat(v, 'Microphone')).toBe('asking the browser for the microphone');
    expect(v.panels[0].title).toBe('Input, the microphone, silent until it answers');
    expect(stat(last('32'), 'Microphone')).toBe('not available here');
  });
});
