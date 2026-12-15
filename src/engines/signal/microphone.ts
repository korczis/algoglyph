// The microphone as a signal kernel's live input (#73): picked in a kernel's select, it asks the
// browser for the microphone, reads the newest samples from an AnalyserNode and hands a kernel
// the last n of them, averaged down to about TARGET_RATE so that a small transform still spans
// the voice's range. The sound stays in this tab: nothing is recorded, stored or sent, and the
// tracks stop as soon as the option is left or the plate is closed.

/** The select value that picks the microphone. */
export const MIC_OPTION = 'mic';
/** The rate the samples are averaged down to, about: 8000 Hz spans 0 to 4 kHz. */
export const TARGET_RATE = 8000;
/** Samples the analyser keeps: the most a kernel can ask for, times the averaging factor. */
const WINDOW = 4096;

/** What a kernel reads of a live input. */
export interface Live {
  /** The newest n samples and their rate, or null while there are none (asking, refused, off). */
  take(n: number): { x: Float64Array; fs: number } | null;
  /** What the input is doing now, for a readout. */
  status(): string;
}

export type MicPhase = 'off' | 'asking' | 'waiting' | 'live' | 'refused' | 'absent';

/** Average blocks of `factor` samples: a boxcar low-pass, then one sample in `factor`. */
export function decimate(buf: ArrayLike<number>, n: number, factor: number): Float64Array {
  const x = new Float64Array(n);
  const start = buf.length - n * factor;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < factor; k++) s += buf[start + i * factor + k];
    x[i] = s / factor;
  }
  return x;
}

export class Microphone implements Live {
  phase: MicPhase = 'off';
  private why = '';
  private stream: MediaStream | null = null;
  private audio: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private factor = 1;
  /** Bumped by every start and stop, so a late answer of the browser is dropped. */
  private generation = 0;
  private wake: AbortController | null = null;

  /** Start listening when `on` and not yet asked, stop when not `on`. */
  want(on: boolean): void {
    if (on && this.phase === 'off') void this.start();
    else if (!on && this.phase !== 'off') this.stop();
  }

  async start(): Promise<void> {
    const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
    if (!media?.getUserMedia || typeof AudioContext === 'undefined') { this.phase = 'absent'; return; }
    const gen = ++this.generation;
    this.phase = 'asking';
    let stream: MediaStream;
    try {
      // the raw signal: no echo cancelling, noise suppression or gain riding between the air and the transform
      stream = await media.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) {
      if (gen !== this.generation) return;
      this.phase = 'refused';
      this.why = e instanceof Error ? e.name : String(e);
      return;
    }
    if (gen !== this.generation) { for (const t of stream.getTracks()) t.stop(); return; }
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = WINDOW;
    // never connected to the speakers: the analyser alone pulls the microphone
    audio.createMediaStreamSource(stream).connect(analyser);
    this.stream = stream;
    this.audio = audio;
    this.analyser = analyser;
    this.buf = new Float32Array(new ArrayBuffer(WINDOW * 4));
    this.factor = Math.max(1, Math.round(audio.sampleRate / TARGET_RATE));
    if (audio.state === 'running') { this.phase = 'live'; return; }
    // the browser starts sound only after a press or a key on the page: wait for one
    this.phase = 'waiting';
    this.wake = new AbortController();
    const resume = () => {
      void audio.resume().then(() => {
        if (gen === this.generation && audio.state === 'running') { this.phase = 'live'; this.wake?.abort(); }
      });
    };
    for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, resume, { signal: this.wake.signal });
  }

  stop(): void {
    this.generation++;
    this.wake?.abort();
    this.wake = null;
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    void this.audio?.close();
    this.stream = null;
    this.audio = null;
    this.analyser = null;
    this.phase = 'off';
  }

  take(n: number): { x: Float64Array; fs: number } | null {
    if (this.phase !== 'live' || !this.analyser || !this.buf || !this.audio) return null;
    const factor = Math.min(this.factor, Math.floor(WINDOW / n));
    this.analyser.getFloatTimeDomainData(this.buf);
    return { x: decimate(this.buf, n, factor), fs: this.audio.sampleRate / factor };
  }

  status(): string {
    const rate = this.audio?.sampleRate ?? 0;
    switch (this.phase) {
      case 'live': return `live, ${rate / this.factor} Hz (${rate} Hz averaged ${this.factor} to 1)`;
      case 'asking': return 'asking the browser for the microphone';
      case 'waiting': return 'waiting for a press or a key: the browser starts sound only after one';
      case 'refused': return `refused (${this.why}): the seeded signals still run`;
      case 'absent': return 'not available in this browser';
      default: return 'off';
    }
  }
}
