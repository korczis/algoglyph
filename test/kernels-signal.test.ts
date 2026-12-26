// Every live signal kernel of the catalogue, checked by one harness: the shared contract (views,
// finite readouts, counts that only grow, charts of finite points) for every kernel, and for
// every one a check against an independent reference — the definition of the transform, a
// published constant, a known test vector or an analytic result (ADR 0004 §4,
// project.no-fake-science).
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';
import { mulberry32 } from '../src/core/random';
import { KERNELS, kernelOf } from './support/signal-kernels';
import { labWork } from '../src/engines/signal';
import { Meter, MUL, recordAll } from '../src/engines/signal/trace';
import { cprDecode, cprEncode, crc24, fields, flip, fromHex, positionFrame, repair, syndrome } from '../src/kernels/signal/_adsb';
import { amplitude, fft, welch, windowOf } from '../src/kernels/signal/_fft';
import { addNoise, tones } from '../src/engines/signal/input';
import { haversine } from '../src/kernels/signal/adsb-cpr';
import { coefficient, ideal, overshoot, partialSum } from '../src/kernels/signal/additive-gibbs';
import { design, measuredResponse, roots, type Kind } from '../src/kernels/signal/biquad-filters';
import { dwt, FILTERS, highpass, idwt } from '../src/kernels/signal/daubechies-dwt';
import { predicted, sidebands, spectrum } from '../src/kernels/signal/fm-synthesis';
import { envelope } from '../algorithms/am-envelope-detector/plate/signal';
import { lock } from '../algorithms/digital-pll/plate/signal';
import { design as lowpass, resample } from '../algorithms/polyphase-resampler/plate/signal';
import { decimate, wordLength } from '../algorithms/cic-decimator/plate/signal';
import { bursts, encode, remainder } from '../algorithms/rds-block-sync/plate/signal';
import { design as designFlat, filter } from '../algorithms/butterworth-filter/plate/signal';
import { design as designRippled, filter as filterRippled } from '../algorithms/chebyshev-filter/plate/signal';
import { median, outvoted } from '../algorithms/running-median-filter/plate/signal';
import { design as designFit, smooth } from '../algorithms/savitzky-golay/plate/signal';
import { compress } from '../algorithms/dynamic-range-compressor/plate/signal';
import { adapt } from '../algorithms/lms-adaptive-filter/plate/signal';
import { allpass } from '../algorithms/allpass-filter/plate/signal';
import { comb } from '../algorithms/comb-filter/plate/signal';
import { reverb } from '../algorithms/schroeder-reverb/plate/signal';
import { flange } from '../algorithms/flanger-chorus/plate/signal';
import { chain, gainAt as stageGain, notch } from '../algorithms/allpass-phaser/plate/signal';
import { split } from '../algorithms/state-variable-filter/plate/signal';
import { thresholds } from '../algorithms/ca-cfar/plate/signal';
import { density as densityOf, strays } from '../algorithms/welch-psd/plate/signal';
import { digital, maximallyFlat } from '../algorithms/bilinear-transform/plate/signal';
import { bothWays, flatRow } from '../algorithms/zero-phase-filtfilt/plate/signal';
import { overlapAdd } from '../algorithms/overlap-add-convolution/plate/signal';
import { cleaned, leftOf } from '../algorithms/spectral-subtraction/plate/signal';
import { along, pulseOf, rises } from '../algorithms/matched-filter/plate/signal';
import { beyond, raisedCosine, send } from '../algorithms/raised-cosine-pulse-shaping/plate/signal';
import { follow, normalised } from '../algorithms/nlms-adaptive-filter/plate/signal';
import { bestWeights } from '../algorithms/wiener-filter/plate/signal';
import { lostHalfWay, readCubic } from '../algorithms/farrow-interpolator/plate/signal';
import { design as designElliptic, filter as filterElliptic, shape as ellipticShape } from '../algorithms/elliptic-filter/plate/signal';
import { gain as ladderGain, ladder } from '../algorithms/moog-ladder-filter/plate/signal';
import { boost, undo } from '../algorithms/de-emphasis/plate/signal';
import { gainAt, halve } from '../algorithms/halfband-decimation/plate/signal';
import { synthesise } from '../algorithms/direct-digital-synthesis/plate/signal';
import { goertzel } from '../algorithms/goertzel-algorithm/plate/signal';
import { analytic } from '../src/kernels/signal/hilbert-analytic';
import { frequencies, simulate } from '../src/kernels/signal/kuramoto';
import { figure, read } from '../src/kernels/signal/lissajous';
import { brown, pink, white } from '../src/kernels/signal/noise-colours';
import { convolve, deconvolve, room, sweep } from '../src/kernels/signal/sine-sweep-ir';
import { stft } from '../src/kernels/signal/stft-spectrogram';
import { lobes } from '../src/kernels/signal/window-leakage';
import { align, captures } from '../src/kernels/signal/xcorr-alignment';
import { FS as YIN_FS, kernel as yinKernel, TAU_MAX, voice, yin } from '../src/kernels/signal/yin-pitch';

const live = ENTRIES.filter((e) => e.engine === 'signal' && e.status === 'live');

/** The transform by its definition, O(N²). */
function naiveDft(re: ArrayLike<number>, im: ArrayLike<number>): [Float64Array, Float64Array] {
  const n = re.length;
  const R = new Float64Array(n); const I = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < n; j++) {
      const a = (-2 * Math.PI * k * j) / n;
      R[k] += re[j] * Math.cos(a) - im[j] * Math.sin(a);
      I[k] += re[j] * Math.sin(a) + im[j] * Math.cos(a);
    }
  }
  return [R, I];
}

/** Simpson's rule on [a, b] with m (even) intervals. */
function simpson(f: (x: number) => number, a: number, b: number, m = 4000): number {
  const h = (b - a) / m;
  let s = f(a) + f(b);
  for (let i = 1; i < m; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

/** J_n(x) by Bessel's integral (1/π) ∫0^π cos(nτ − x sin τ) dτ. */
const besselIntegral = (n: number, x: number) => simpson((t) => Math.cos(n * t - x * Math.sin(t)), 0, Math.PI) / Math.PI;

/** CRC-24 by long division over a bit list, independent of the table-free shift register. */
function crcByDivision(bits: number[]): number {
  const g = [1, ...Array.from({ length: 24 }, (_, i) => (0xfff409 >> (23 - i)) & 1)];
  const m = [...bits, ...new Array(24).fill(0)];
  for (let i = 0; i < bits.length; i++) if (m[i]) for (let j = 0; j < 25; j++) m[i + j] ^= g[j];
  return m.slice(bits.length).reduce((v, b) => v * 2 + b, 0);
}

const bitsOfBytes = (b: Uint8Array, n: number) => Array.from({ length: n }, (_, i) => (b[i >> 3] >> (7 - (i & 7))) & 1);

/** One independent check per live entry; the harness refuses a live entry without one. */
const REFERENCES: Record<string, () => void> = {
  'am-envelope-detector': () => {
    // the length of a sample is its projection on its own direction
    const rnd = mulberry32(17);
    const re = Float64Array.from({ length: 500 }, () => rnd() - 0.5);
    const im = Float64Array.from(re, () => rnd() - 0.5);
    envelope({ re, im }).forEach((e, n) => {
      const a = Math.atan2(im[n], re[n]);
      expect(Math.abs(e - (re[n] * Math.cos(a) + im[n] * Math.sin(a)))).toBeLessThan(1e-15);
    });
  },
  'cic-decimator': () => {
    // full-scale samples of one sign, the worst there is: exact in the register the formula gives
    for (const [down, stages, delay] of [[2, 6, 2], [16, 3, 1], [7, 2, 2]]) {
      const bits = wordLength(down, stages, delay, 8);
      const t = decimate(new Float64Array(down * 40).fill(-128), down, stages, delay, bits);
      expect(t.y[39]).toBe(-128 * (down * delay) ** stages);
      expect(t.wraps).toBeGreaterThan(0);
    }
  },
  'rds-block-sync': () => {
    // block A of the station 232A, its check bits divided out by hand, and what the code promises of bursts
    expect(remainder(encode(0x232a, 0x0fc))).toBe(0x0fc);
    expect(remainder(encode(0xffff, 0x1b4) ^ (1 << 7))).toBe(0x1b4 ^ (1 << 7));
    expect(bursts(5).size).toBe(26 + 25 + 2 * 24 + 4 * 23 + 8 * 22);
    expect(bursts(5).has(0)).toBe(false);
  },
  'butterworth-filter': () => {
    // three poles at a quarter of the rate: every coefficient is a fraction, and so is every answer to a click
    const y = filter(Float64Array.of(1, 0, 0, 0, 0), designFlat(0.25, 3, false));
    [1 / 6, 1 / 2, 4 / 9, 0, -4 / 27].forEach((v, n) => expect(y[n]).toBeCloseTo(v, 14));
    // two poles: the damping is the root of two, and a constant passes whole
    const [s] = designFlat(0.1, 2, false), k = Math.tan(0.1 * Math.PI);
    expect(s.b0).toBeCloseTo(k * k / (1 + Math.SQRT2 * k + k * k), 14);
    expect(filter(new Float64Array(400).fill(1), [s])[399]).toBeCloseTo(1, 12);
  },
  'chebyshev-filter': () => {
    // an ellipse a half wide at a quarter of the rate: every coefficient is a fraction
    const three = designRippled(0.25, 3, 10 * Math.log10(1.25), false);
    [[1 / 3, 1 / 3, 0, -1 / 3, 0], [2 / 5, 4 / 5, 2 / 5, 0, 3 / 5]].forEach(([b0, b1, b2, a1, a2], i) => {
      for (const [k, v] of Object.entries({ b0, b1, b2, a1, a2 })) expect(three[i][k as keyof typeof three[0]]).toBeCloseTo(v, 14);
    });
    // an even order lets a constant through at the bottom of a wave
    expect(20 * Math.log10(filterRippled(new Float64Array(4000).fill(1), designRippled(0.1, 4, 2, false))[3999])).toBeCloseTo(-2, 9);
  },
  'running-median-filter': () => {
    // Tukey's own use: threes, with one wild value and one step
    expect([...median(Float64Array.of(4, 5, 90, 6, 5, 20, 21, 20), 1)]).toEqual([4, 5, 6, 6, 6, 20, 20, 20]);
    // two of three struck, or all three, when one in five is
    expect(outvoted(0.2, 1)).toBeCloseTo(3 * 0.04 * 0.8 + 0.008, 15);
  },
  'savitzky-golay': () => {
    // the first table of the 1964 paper: a parabola over five samples
    [-3, 12, 17, 12, -3].forEach((w, i) => expect(35 * designFit(2, 2)[2][i]).toBeCloseTo(w, 12));
    // a cubic comes out as it went in, at the ends too when a cubic is fitted
    const cubic = Float64Array.from({ length: 12 }, (_, n) => (n - 5) ** 3 - 4 * n);
    smooth(cubic, 3, 3).forEach((v, n) => expect(v).toBeCloseTo(cubic[n], 9));
  },
  'dynamic-range-compressor': () => {
    // ratio 4 over -20 dB, no memory: 0 dB goes out at -15 dB, and what is below the threshold as it came
    const { y, held } = compress(Float64Array.of(1, -1, 0.05), { threshold: -20, ratio: 4, attack: 0, release: 0 });
    [10 ** -0.75, -(10 ** -0.75), 0.05].forEach((v, n) => expect(y[n]).toBeCloseTo(v, 12));
    expect(held[0]).toBeCloseTo(15, 12);
    // under one level the distance from the goal halves at every sample
    const way = compress(new Float64Array(5).fill(1), { threshold: -20, ratio: 4, attack: 0.5, release: 0.5 }).held;
    way.forEach((h, n) => expect(h).toBeCloseTo(15 * (1 - 0.5 ** (n + 1)), 12));
  },
  'lms-adaptive-filter': () => {
    // one weight, a constant input and a rate of a half: the error halves at every sample
    const one = adapt([1, 1, 1, 1], [2, 2, 2, 2], 1, 0.5, [2]);
    expect([...one.error]).toEqual([2, 1, 0.5, 0.25]);
    expect(one.weights[0]).toBe(1.875);
    expect([...one.apart]).toEqual([1, 0.25, 0.0625, 0.015625]);
    // a wanted signal that is a filtered input, without noise: the filter is found
    const x = Array.from({ length: 4000 }, (_, n) => Math.sin(n * n)), h = [1, -0.5, 0.25];
    const found = adapt(x, x.map((_, n) => h.reduce((s, c, i) => s + c * (x[n - i] ?? 0), 0)), 3, 0.3, h).weights;
    h.forEach((c, i) => expect(found[i]).toBeCloseTo(c, 9));
  },
  'allpass-filter': () => {
    // a click of 16 with a gain of a half: -8, then 12, 6, 3 every second sample
    expect([...allpass([16, 0, 0, 0, 0, 0, 0], 0.5, 2)]).toEqual([-8, 0, 12, 0, 6, 0, 3]);
    // a constant comes out whole in the end, and so does the fastest swing
    expect(allpass(new Array(300).fill(1), 0.7, 3)[299]).toBeCloseTo(1, 12);
    expect(Math.abs(allpass(Array.from({ length: 300 }, (_, n) => 1 - 2 * (n % 2)), 0.7, 3)[299])).toBeCloseTo(1, 12);
  },
  'comb-filter': () => {
    // a click fed back by a half, every second sample; then one echo of three quarters after three
    expect([...comb([16, 0, 0, 0, 0, 0, 0], 0, 0.5, 2)]).toEqual([16, 0, 8, 0, 4, 0, 2]);
    expect([...comb([4, 0, 0, 0, 0], 0.75, 0, 3)]).toEqual([4, 0, 0, 3, 0]);
    // opposite gains undo each other
    expect([...comb([1, 2, 3, 4], -0.5, 0.5, 1)]).toEqual([1, 2, 3, 4]);
  },
  'schroeder-reverb': () => {
    // a click in combs of 2 and 3 with a half left after every sample: where a delay divides the moment, 2^-n
    const { ring, value } = reverb([8, 0, 0, 0, 0, 0, 0], [2, 3], [], 0.5, 0);
    expect([...ring]).toEqual([8, 0, 1, 0.5, 0.25, 0, 0.125]);
    expect([...value]).toEqual([...ring]);
    // one allpass filter makes a row of every echo
    expect([...reverb([16, 0, 0, 0], [2], [1], 0.5, 0.5).value]).toEqual([-8, 12, 4, 6]);
  },
  'flanger-chorus': () => {
    // two clicks and a delay that grows from one to three and back: halves where it falls between samples
    const { copy, y } = flange([8, 0, 0, 0, 8, 0, 0, 0], { delay: 1, sweep: 2, period: 8, mix: 1, back: 0 });
    expect([...copy]).toEqual([0, 4, 8, 4, 0, 0, 8, 0]);
    expect([...y]).toEqual([8, 4, 8, 4, 8, 0, 8, 0]);
    // a delay that stands still and is fed back is a comb
    expect([...flange([16, 0, 0, 0, 0], { delay: 2, sweep: 0, period: 4, mix: 1, back: 0.5 }).y]).toEqual([16, 0, 16, 0, 8]);
  },
  'allpass-phaser': () => {
    // a click of 8 through two stages while the gain goes from nothing to a half and back
    const y = chain([8, 0, 0, 0, 0, 0], 2, (n) => stageGain(n, 0, 0.5, 4));
    expect([...y]).toEqual([0, -1.875, 4.875, 4.6875, 2.25, 0.234375]);
    // without gain four stages are a delay of four, and the notches lie at an eighth and three eighths
    expect([...chain([1, 2, 3, 4, 5, 6], 4, () => 0)]).toEqual([0, 0, 0, 0, 1, 2]);
    expect([0, 1].map((k) => notch(k, 4, 0, 1))).toEqual([expect.closeTo(1 / 8, 12), expect.closeTo(3 / 8, 12)]);
  },
  'state-variable-filter': () => {
    // at a quarter of the rate with a damping of one, a click falls into three equal parts
    const { low, band, high, energy } = split([3, 0], () => 1, 1);
    expect([low[0], band[0], high[0], energy[0]]).toEqual([1, 1, 1, 8]);
    expect([low[1], band[1], high[1]]).toEqual([2, 0, -2]);
    // a constant ends up in low, the fastest swing in high
    const end = (x: number[]) => { const s = split(x, () => 0.5, 1.4); return [s.low, s.band, s.high].map((v) => Math.abs(v[299])); };
    [1, 0, 0].forEach((v, k) => expect(end(new Array(300).fill(1))[k]).toBeCloseTo(v, 9));
    [0, 0, 1].forEach((v, k) => expect(end(Array.from({ length: 300 }, (_, n) => 1 - 2 * (n % 2)))[k]).toBeCloseTo(v, 9));
  },
  'ca-cfar': () => {
    // one neighbour to a side, one alarm in four: the factor is 3 for one neighbour and 1 for two
    const line = thresholds(Float64Array.of(1, 9, 1, 1, 2), 0, 1, 0.25);
    [27, 2, 10, 3, 3].forEach((v, n) => expect(line[n]).toBeCloseTo(v, 12));
    // in level noise with many neighbours the factor nears the logarithm of the rate
    const level = thresholds(new Float64Array(4001).fill(1), 2, 1000, 0.001)[2000];
    expect(level).toBeCloseTo(2000 * (0.001 ** (-1 / 2000) - 1), 9);
    expect(level).toBeCloseTo(Math.log(1000), 1);
  },
  'welch-psd': () => {
    // pairs without a window: the mean and the difference of (1, 1) and of (3, 1)
    expect([...densityOf([1, 1, 3, 1], 2, 2, 'rect').values]).toEqual([5, 1]);
    // a tone in its own place holds its power, half the square of its height, in one step of the spectrum
    const tone = densityOf(Array.from({ length: 640 }, (_, n) => 3 * Math.cos((2 * Math.PI * 5 * n) / 64)), 64, 32, 'rect').values;
    expect(tone[5] / 64).toBeCloseTo(4.5, 10);
    // one segment strays by all of its height; half-overlapped Hann segments share a sixth of their energy
    expect(strays(64, 64, 'hann', 1)).toBe(1);
    expect(strays(64, 32, 'hann', 1000) ** 2 * 1000).toBeCloseTo(1 + 2 * 0.999 / 36, 10);
  },
  'bilinear-transform': () => {
    // a resistor and a capacitor at a quarter of the rate: half of now and half of before, nothing fed back
    expect(digital([1], [1, 1], 1)).toEqual({ top: [0.5, 0.5], low: [1, 0] });
    // one over s is the rule of the trapezium
    expect(digital([1], [0, 1], 0.5)).toEqual({ top: [0.5, 0.5], low: [1, -1] });
    // the third-order Butterworth filter at a quarter of the rate: 1, 3, 3, 1 over 6, and a third fed back
    const { top, low } = digital([1], maximallyFlat(3), 1);
    [1 / 6, 1 / 2, 1 / 2, 1 / 6].forEach((v, k) => expect(top[k]).toBeCloseTo(v, 14));
    [1, 0, 1 / 3, 0].forEach((v, k) => expect(low[k]).toBeCloseTo(v, 14));
  },
  'zero-phase-filtfilt': () => {
    // half of each sample and half of what came out before: a click of 8 leaves 4, 2, 1; then back over that
    expect(bothWays([8, 0, 0], [[0.5, 0, 0, -0.5, 0]], false)).toEqual({ once: [4, 2, 1], both: [2.625, 1.25, 0.5] });
    // a constant passes whole when both ends are settled
    bothWays([3, 3, 3, 3], flatRow(0.1, 2), true).both.forEach((v) => expect(v).toBeCloseTo(3, 12));
    // the Butterworth section at a quarter of the rate: 1, 2, 1 over 2 + sqrt 2
    flatRow(0.25, 1)[0].forEach((v, k) => expect(v).toBeCloseTo([1, 2, 1, 0, 2 - Math.SQRT2][k] / (2 + Math.SQRT2), 14));
  },
  'overlap-add-convolution': () => {
    // a click over the edge of its block gives the filter back, and a mean over three is what one adds by hand
    const near = (x: number[], h: number[], size: number, want: number[]) => overlapAdd(x, h, size).forEach((v, n) => expect(v).toBeCloseTo(want[n], 12));
    near([0, 0, 0, 0, 0, 1, 0, 0], [3, -1, 4, 2], 8, [0, 0, 0, 0, 0, 3, -1, 4, 2, 0, 0]);
    near([3, 0, 6, 3, 9, 0, 0], [1, 1, 1], 8, [3, 3, 9, 9, 18, 12, 9, 0, 0]);
    // the sum of the values is the product of the sums
    expect(overlapAdd([1, 2, 3, 4], [5, 6], 4).reduce((s, v) => s + v, 0)).toBeCloseTo(110, 12);
  },
  'spectral-subtraction': () => {
    // with nothing taken the signal comes back; a steady hum that was learnt goes wholly, or down to the floor
    const x = Float64Array.from([3, 8, 0, 0, 5, 0, 4, -6]), hum = Float64Array.from([2, 0, -2, 0, 2, 0, -2, 0]);
    cleaned(x, 4, 4, 0, 0).y.forEach((v, n) => expect(v).toBeCloseTo(x[n], 12));
    cleaned(hum, 4, 8, 1, 0).y.forEach((v) => expect(v).toBeCloseTo(0, 12));
    cleaned(hum, 4, 8, 1, 0.5).y.slice(0, 6).forEach((v, n) => expect(v).toBeCloseTo(hum[n] / 2, 12));
    // the share of white noise left by one mean: exp(-π/4) - (π/2) erfc(√π/2)
    expect(leftOf(1, 0)).toBeCloseTo(0.1259, 3);
  },
  'matched-filter': () => {
    // a biphase bit upside down: five places, and the largest score below zero in the middle
    expect(Array.from(along([1, -1, -2, -3, 2, 3, 0, 1], pulseOf('biphase', 4)))).toEqual([5, -2, -10, -4, 4]);
    // a filter of half a flat pulse uses half of its energy, one of twice the length hears as much noise again
    expect(rises(pulseOf('burst', 8), pulseOf('burst', 8))).toBe(8);
    expect(rises(pulseOf('burst', 8), pulseOf('burst', 4))).toBe(4);
    expect(rises(pulseOf('burst', 8), pulseOf('burst', 16))).toBe(4);
  },
  'raised-cosine-pulse-shaping': () => {
    // the widest slope is a half halfway to the next symbol, so the line has the mean of two neighbours there
    const widest = raisedCosine(2, 2, 1);
    [0, 0, 0, 0.5, 1, 0.5, 0, 0, 0].forEach((v, i) => expect(widest[i]).toBeCloseTo(v, 14));
    [0, 0, 0, 0.5, 1, 0, -1, -0.5, 0, 0, 0].forEach((v, i) => expect(send([1, -1], widest, 2)[i]).toBeCloseTo(v, 14));
    // no slope is the sine over its angle: two over pi at the same place
    expect(raisedCosine(2, 1, 0)[1]).toBeCloseTo(2 / Math.PI, 14);
    expect(beyond(raisedCosine(8, 6, 0.5), 8, 0.75)).toBeLessThan(1e-5);
  },
  'nlms-adaptive-filter': () => {
    // one weight and a rate of a half: the error halves at every sample, for a whisper as for a shout
    for (const c of [0.01, 1, 1000]) {
      const one = follow([c, c, c, c], [2 * c, 2 * c, 2 * c, 2 * c], 1, normalised(0.5), [2]);
      [2, 1, 0.5, 0.25].forEach((e, n) => expect(one.error[n] / c).toBeCloseTo(e, 12));
      expect(one.weights[0]).toBeCloseTo(1.875, 12);
    }
    // a whole step goes to the nearest weights that are right: from nothing, a multiple of the samples held
    const whole = follow([3, 4], [0, 50], 2, normalised(1), [0]);
    expect(whole.weights[0]).toBeCloseTo(8, 12);
    expect(whole.weights[1]).toBeCloseTo(6, 12);
  },
  'wiener-filter': () => {
    // a power of 2, a likeness of 1 to the sample before, 3 in common at both places: 1.5 alone, 1 and 1 together
    const steps = [...bestWeights([2, 1], [3, 3], 6)];
    expect([...steps[0].weights]).toEqual([1.5]);
    expect(steps[0].left).toBe(1.5);
    steps[1].weights.forEach((w) => expect(w).toBeCloseTo(1, 12));
    expect(steps[1].left).toBeCloseTo(0, 12);
    // white samples: every weight is what its place has in common, over the power
    const white = [...bestWeights([4, 0, 0], [4, 2, -1], 9)].at(-1)!;
    expect([...white.weights]).toEqual([1, 0.5, -0.25]);
  },
  'farrow-interpolator': () => {
    // half-way the four samples weigh -1, 9, 9, -1 sixteenths; on a sample only that one counts
    expect(readCubic([-16, 0, 0, 0], 2, 0.5)).toBe(1);
    expect(readCubic([0, 16, 0, 0], 2, 0.5)).toBe(9);
    expect(readCubic([3, 1, 4, 1], 2, 0)).toBe(4);
    // a cubic is read exactly wherever the place lies
    for (const part of [0.1, 0.37, 0.9]) expect(readCubic([0, 1, 8, 27, 64], 3, part)).toBeCloseTo((3 - part) ** 3, 12);
    // a tone at a quarter of the rate keeps (9 cos 45 - cos 135) / 8 = 5 / (4 sqrt 2) of itself half-way
    expect(1 - lostHalfWay(0.25, true)).toBeCloseTo(5 / (4 * Math.SQRT2), 12);
  },
  'elliptic-filter': () => {
    // at a quarter of the rate, with the lone pole and the sine of a third of the way at 4/7: every coefficient is a fraction
    const three = designElliptic(0.25, 3, ellipticShape(3, 1.2271727661434189, 22.732071860269393), false);
    [[4 / 11, 4 / 11, 0, -3 / 11, 0], [161 / 260, 63 / 130, 161 / 260, 0, 47 / 65]].forEach(([b0, b1, b2, a1, a2], i) => {
      for (const [k, v] of Object.entries({ b0, b1, b2, a1, a2 })) expect(three[i][k as keyof typeof three[0]]).toBeCloseTo(v, 13);
    });
    // an even order lets a constant through at the bottom of a wave, and the fastest swing at the top of one beyond the gap
    const four = designElliptic(0.1, 4, ellipticShape(4, 2, 50), false);
    expect(20 * Math.log10(filterElliptic(new Float64Array(4000).fill(1), four)[3999])).toBeCloseTo(-2, 9);
    expect(20 * Math.log10(Math.abs(filterElliptic(Float64Array.from({ length: 4000 }, (_, n) => 1 - 2 * (n % 2)), four)[3999]))).toBeCloseTo(-50, 6);
  },
  'moog-ladder-filter': () => {
    // at a quarter of the rate every stage passes on half of what enters and of what it holds
    expect([...ladder([16, 0, 0, 0], () => 1, 0)]).toEqual([1, 4, 6, 4]);
    // with the way back open as far as it goes, a click of 20 enters as 16 and comes back
    expect(ladder([20], () => 1, 4)[0]).toBeCloseTo(1, 14);
    // a constant is left with one part in one and the resonance, and a tone at the cut-off with one in four less it
    expect(ladder(new Array(2000).fill(1), () => 0.3, 3)[1999]).toBeCloseTo(1 / 4, 12);
    expect(ladderGain(0.1, 0.1, 3.5)).toBeCloseTo(2, 12);
  },
  'de-emphasis': () => {
    // of a step the share d/(1 + d) to the power of the samples so far is missing; the station's side undoes it
    const y = undo(new Float64Array(30).fill(1), 9);
    y.forEach((v, n) => expect(1 - v).toBeCloseTo(0.9 ** (n + 1), 13));
    boost(y, 9).forEach((v) => expect(v).toBeCloseTo(1, 12));
  },
  'halfband-decimation': () => {
    // what folds onto a tone passes at one less the tone's own gain, for a side of any numbers
    const side = Float64Array.of(0.31, -0.07, 0.02);
    for (const f of [0, 0.05, 0.13, 0.25]) expect(gainAt(side, f) + gainAt(side, 0.5 - f)).toBeCloseTo(1, 14);
    expect(halve(new Float64Array(40).fill(1), side)[19]).toBeCloseTo(gainAt(side, 0), 14);
  },
  'digital-pll': () => {
    // a locked loop holds the tone's frequency and its phase to rounding, wherever it began
    for (const [f, begin] of [[0.01, 0.2], [-0.02, 0.4], [0.003, -0.3]]) {
      const at = (n: number) => 2 * Math.PI * (begin + f * n);
      const t = lock(Float64Array.from({ length: 2000 }, (_, n) => Math.cos(at(n))), Float64Array.from({ length: 2000 }, (_, n) => Math.sin(at(n))), 0.2, 0.01);
      expect(Math.abs(t.frequency[1999] - f)).toBeLessThan(1e-12);
      expect(Math.abs(t.error[1999])).toBeLessThan(1e-12);
    }
  },
  'polyphase-resampler': () => {
    // a tone well inside the band comes out as the same tone, sampled at the new places
    for (const [up, down] of [[3, 5], [5, 3], [2, 1], [7, 8]]) {
      const h = lowpass(up, down, 24, 100);
      const f = 0.1 * Math.min(1, up / down);
      const y = resample((n) => Math.sin(2 * Math.PI * f * n), h, up, down, 400);
      y.forEach((v, m) => expect(Math.abs(v - Math.sin((2 * Math.PI * f * (m * down - (h.length - 1) / 2)) / up))).toBeLessThan(2e-5));
    }
  },
  'direct-digital-synthesis': () => {
    // with no bit cut off and 16 output bits, the output is the sine to half a step at every sample
    for (const word of [1, 331, 1024, 2047]) {
      const { y } = synthesise(word, 12, 16, 4096);
      y.forEach((v, n) => expect(Math.abs(v - Math.sin((2 * Math.PI * word * n) / 4096))).toBeLessThan(0.51 / 32767));
    }
  },
  'goertzel-algorithm': () => {
    const rnd = mulberry32(11);
    for (let n = 2; n <= 300; n += 7) {
      const x = Float64Array.from({ length: n }, () => rnd() - 0.5);
      const [R, I] = naiveDft(x, new Float64Array(n));
      const m = new Meter();
      const most = n * x.reduce((s, v) => s + v * v, 0);
      for (let k = 1; k < n / 2; k++) {
        const p = goertzel(x, (2 * Math.PI * k) / n, k === 1 ? m : undefined);
        expect(Math.abs(p - (R[k] ** 2 + I[k] ** 2)) / most).toBeLessThan(1e-12);
      }
      if (n > 2) expect(m.get(MUL)).toBe(n + 4);
    }
  },
  'fft-butterfly': () => {
    const rnd = mulberry32(3);
    for (let n = 1; n <= 512; n *= 2) {
      const re = Float64Array.from({ length: n }, () => rnd() - 0.5);
      const im = Float64Array.from({ length: n }, () => rnd() - 0.5);
      const [R, I] = naiveDft(re, im);
      const fr = re.slice(); const fi = im.slice();
      const m = new Meter();
      fft(fr, fi, m);
      for (let k = 0; k < n; k++) { expect(fr[k]).toBeCloseTo(R[k], 9); expect(fi[k]).toBeCloseTo(I[k], 9); }
      if (n > 1) expect(m.get('Butterflies')).toBe((n / 2) * Math.log2(n));
      // Parseval: Σ|x|² = (1/N) Σ|X|²
      const et = re.reduce((s, v, i) => s + v * v + im[i] * im[i], 0);
      const ef = fr.reduce((s, v, i) => s + v * v + fi[i] * fi[i], 0) / n;
      expect(ef).toBeCloseTo(et, 9);
      fft(fr, fi, undefined, true);
      for (let k = 0; k < n; k++) expect(fr[k]).toBeCloseTo(re[k], 12);
    }
  },
  'stft-spectrogram': () => {
    const rnd = mulberry32(5);
    const x = Float64Array.from({ length: 1024 }, () => rnd() - 0.5);
    const rows = stft(x, 128, 64, 'hann');
    expect(rows.length).toBe(Math.floor((1024 - 128) / 64) + 1);
    const w = windowOf('hann', 128);
    const gain = w.reduce((s, v) => s + v, 0);
    for (const r of [0, 7, rows.length - 1]) {
      const seg = Array.from({ length: 128 }, (_, i) => x[r * 64 + i] * w[i]);
      const [R, I] = naiveDft(seg, new Float64Array(128));
      for (let k = 1; k < 64; k++) expect(rows[r][k]).toBeCloseTo((2 * Math.hypot(R[k], I[k])) / gain, 9);
    }
    // a tone on bin 16 of a 128-sample frame reads its own amplitude there
    const tone = Float64Array.from({ length: 128 }, (_, i) => 0.7 * Math.sin((2 * Math.PI * 16 * i) / 128));
    expect(amplitude(tone, w, 128)[16]).toBeCloseTo(0.7, 9);
    // the note's overlap claim: on white noise of a fixed length, Hann frames at 50 % overlap
    // lower the spread of Welch's estimate against none, and 75 % gains little more
    const spread = (hop: number) => {
      let sum = 0;
      for (const seed of [1, 2, 3, 4]) {
        const r = mulberry32(seed);
        const noise = Float64Array.from({ length: 8192 }, () => r() - 0.5);
        const { psd } = welch(noise, 256, hop, windowOf('hann', 256));
        const band = Array.from(psd.subarray(4, 124));
        const mean = band.reduce((a, b) => a + b, 0) / band.length;
        sum += Math.sqrt(band.reduce((a, b) => a + (b - mean) ** 2, 0) / band.length) / mean;
      }
      return sum / 4;
    };
    const [none, half, most] = [256, 128, 64].map(spread);
    expect(half / none).toBeLessThan(0.85);
    expect(most / half).toBeGreaterThan(0.9);
  },
  'window-leakage': () => {
    // highest side lobe and −3 dB width of the classic windows, as published (Harris, 1978);
    // the published Blackman width is left out, the tables in circulation disagree on it
    const published: Record<string, [number, number | null]> = {
      rect: [-13.26, 0.89], hann: [-31.47, 1.44], hamming: [-42.68, 1.30], blackman: [-58.11, null], 'blackman-harris': [-92.0, 1.90],
    };
    for (const [id, [side, width]] of Object.entries(published)) {
      const l = lobes(id, 256, 32);
      expect(Math.abs(l.sidelobe - side), `${id} side lobe ${l.sidelobe}`).toBeLessThan(0.7);
      if (width !== null) expect(Math.abs(l.width3 - width), `${id} width ${l.width3}`).toBeLessThan(0.03);
    }
  },
  'hilbert-analytic': () => {
    const n = 2048;
    // the Hilbert transform of cos is sin; the envelope of an AM tone is its modulation
    const cos = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 100 * i) / n));
    const [, h] = analytic(cos);
    for (let i = 0; i < n; i += 37) expect(h[i]).toBeCloseTo(Math.sin((2 * Math.PI * 100 * i) / n), 9);
    const env = (i: number) => 1 + 0.5 * Math.cos((2 * Math.PI * 7 * i) / n);
    const am = Float64Array.from({ length: n }, (_, i) => env(i) * Math.cos((2 * Math.PI * 200 * i) / n + 0.3));
    const [re, im] = analytic(am);
    for (let i = 0; i < n; i += 11) expect(Math.hypot(re[i], im[i])).toBeCloseTo(env(i), 9);
  },
  'daubechies-dwt': () => {
    for (const [id, { h }] of Object.entries(FILTERS)) {
      const p = h.length / 2;
      expect(h.reduce((s, v) => s + v, 0), id).toBeCloseTo(Math.SQRT2, 12);
      for (let m = 0; m < p; m++) {
        let s = 0;
        for (let k = 0; k + 2 * m < h.length; k++) s += h[k] * h[k + 2 * m];
        expect(s, `${id} shift ${m}`).toBeCloseTo(m === 0 ? 1 : 0, 12);
      }
      // p vanishing moments of the wavelet: Σ k^q g_k = 0 for q < p
      const g = highpass(h);
      for (let q = 0; q < p; q++) expect(g.reduce((s, v, k) => s + v * k ** q, 0), `${id} moment ${q}`).toBeCloseTo(0, 9);
      const rnd = mulberry32(9);
      const x = Float64Array.from({ length: 256 }, () => rnd() - 0.5);
      for (const levels of [1, 3, 5]) {
        const { details, approx } = dwt(x, h, levels);
        const energy = [...details, approx].reduce((s, d) => s + d.reduce((t, v) => t + v * v, 0), 0);
        expect(energy).toBeCloseTo(x.reduce((s, v) => s + v * v, 0), 10);
        const back = idwt(details, approx, h);
        for (let i = 0; i < x.length; i++) expect(back[i]).toBeCloseTo(x[i], 12);
      }
    }
  },
  'fm-synthesis': () => {
    // the test's own folding: sampled at 8192 Hz, a sine at f reads at f mod 8192, mirrored and
    // inverted above 4096 Hz, and not at all on 0 Hz or 4096 Hz
    const fs = 8192; const fc = 2000;
    const folded = (fm: number, beta: number, n: number) => {
      const at = fc + n * fm;
      let sum = 0;
      for (let m = -30; m <= 30; m++) {
        const j = (m < 0 && m % 2 ? -1 : 1) * besselIntegral(Math.abs(m), beta);
        const g = (((fc + m * fm) % fs) + fs) % fs;
        if (g === 0 || g === fs / 2) continue;
        if (g < fs / 2 && g === at) sum += j;
        if (g > fs / 2 && fs - g === at) sum -= j;
      }
      return Math.abs(sum);
    };
    for (const [fm, beta] of [[100, 0.5], [125, 2.4048], [200, 3.8], [250, 2], [200, 6], [250, 6]]) {
      const s = sidebands(fm, beta, 8);
      const want = predicted(fm, beta, 8);
      for (let n = -8; n <= 8; n++) {
        expect(s[n + 8], `fm ${fm} β ${beta} n ${n}`).toBeCloseTo(folded(fm, beta, n), 9);
        expect(want[n + 8], `prediction fm ${fm} β ${beta} n ${n}`).toBeCloseTo(folded(fm, beta, n), 9);
      }
    }
    // 2000 − 8·250 = 0 Hz: that sideband vanishes rather than reading |J_8(6)|
    expect(Math.abs(besselIntegral(8, 6))).toBeGreaterThan(0.05);
    expect(sidebands(250, 6, 8)[0]).toBeLessThan(1e-9);
    // a constant and a Nyquist cosine read their own amplitude: bins 0 and N/2 are not doubled
    const flat = spectrum(new Float64Array(fs).fill(0.5));
    expect(flat[0]).toBeCloseTo(0.5, 12);
    const nyq = spectrum(Float64Array.from({ length: fs }, (_, i) => 0.3 * Math.cos(Math.PI * i)));
    expect(nyq[fs / 2]).toBeCloseTo(0.3, 12);
  },
  'additive-gibbs': () => {
    // the series coefficients against the Fourier integral of the ideal waves
    for (const shape of ['square', 'saw', 'triangle'] as const) {
      for (let k = 1; k <= 7; k++) {
        const b = 2 * simpson((t) => ideal(shape, t) * Math.sin(2 * Math.PI * k * t), 0, 1, 20000);
        expect(coefficient(shape, k), `${shape} b${k}`).toBeCloseTo(b, 4);
      }
    }
    // the overshoot tends to Si(π)/π − 1/2, with Si by its power series
    let si = 0; let term = Math.PI;
    for (let n = 0; n < 30; n++) { si += term / (2 * n + 1); term *= -(Math.PI ** 2) / ((2 * n + 2) * (2 * n + 3)); }
    const limit = si / Math.PI - 0.5;
    expect(overshoot('square', partialSum('square', 401, false, 1 << 16))).toBeCloseTo(limit, 3);
    expect(overshoot('saw', partialSum('saw', 400, false, 1 << 16))).toBeCloseTo(limit, 3);
    // σ factors suppress most of it, and a wave without a jump has none to speak of
    expect(overshoot('square', partialSum('square', 401, true, 1 << 14))).toBeLessThan(0.02);
    // without a jump the excess is only truncation error, and it shrinks as harmonics are added
    const tri = [51, 201].map((K) => overshoot('triangle', partialSum('triangle', K)));
    expect(tri[0]).toBeLessThan(0.01);
    expect(tri[1]).toBeLessThan(tri[0] / 3);
  },
  'noise-colours': () => {
    const w = windowOf('hann', 1024);
    for (const seed of [1, 2, 3]) {
      const rnd = mulberry32(seed);
      const n = 1 << 17;
      const cases: [Float64Array, number][] = [[white(n, rnd), 0], [pink(n, rnd), -3.01], [brown(n, rnd), -6.02]];
      for (const [x, want] of cases) {
        const { psd } = welch(x, 1024, 512, w);
        // the test's own fit: power summed in octave bands from 62.5 Hz to 2 kHz at fs = 8000
        const pts: [number, number][] = [];
        for (let lo = 8; lo < 256; lo *= 2) {
          let s = 0;
          for (let k = lo; k < 2 * lo; k++) s += psd[k];
          pts.push([Math.log2(lo), 10 * Math.log10(s / lo)]);
        }
        const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
        expect(Math.abs(slope - want), `seed ${seed} want ${want} got ${slope}`).toBeLessThan(0.6);
      }
    }
  },
  'biquad-filters': () => {
    const H = (b: number[], a: number[], f: number, fs: number) => {
      const w = (2 * Math.PI * f) / fs;
      const ev = (c: number[]) => [c[0] + c[1] * Math.cos(-w) + c[2] * Math.cos(-2 * w), c[1] * Math.sin(-w) + c[2] * Math.sin(-2 * w)];
      const [br, bi] = ev(b); const [ar, ai] = ev(a);
      return Math.hypot(br, bi) / Math.hypot(ar, ai);
    };
    const kinds: Kind[] = ['lowpass', 'highpass', 'bandpass', 'notch', 'peaking'];
    for (const kind of kinds) {
      for (const [f0, q] of [[300, 0.7071], [1000, 2], [4000, 8]]) {
        const f = design(kind, f0, q, 6);
        const { mag } = measuredResponse(f);
        const df = 16000 / 16384;
        for (let k = 1; k < mag.length; k += 97) {
          const want = H(f.b, f.a, k * df, 16000);
          expect(Math.abs(mag[k] - want), `${kind} ${f0} ${q} bin ${k}`).toBeLessThan(1e-6 * Math.max(1, want));
        }
        for (const [re, im] of roots(1, f.a[1], f.a[2])) {
          expect(Math.hypot(re * re - im * im + f.a[1] * re + f.a[2], 2 * re * im + f.a[1] * im)).toBeLessThan(1e-12);
          expect(Math.hypot(re, im)).toBeLessThan(1);
        }
      }
    }
    // Butterworth Q: −3.0103 dB at the corner; the notch's zero; the peaking gain at the centre
    const lp = design('lowpass', 1000, Math.SQRT1_2, 0);
    expect(20 * Math.log10(H(lp.b, lp.a, 1000, 16000))).toBeCloseTo(-3.0103, 3);
    const notch = design('notch', 1500, 3, 0);
    expect(H(notch.b, notch.a, 1500, 16000)).toBeLessThan(1e-9);
    const pk = design('peaking', 2000, 1.5, 9);
    expect(20 * Math.log10(H(pk.b, pk.a, 2000, 16000))).toBeCloseTo(9, 9);
  },
  'sine-sweep-ir': () => {
    const { x, L } = sweep();
    for (const seed of [1, 2, 3]) {
      const { taps, fir } = room(seed);
      const { h, zero } = deconvolve(convolve(x, fir), x, L);
      let peak = zero;
      for (let i = zero - 50; i < zero + fir.length; i++) if (Math.abs(h[i]) > Math.abs(h[peak])) peak = i;
      expect(peak - zero).toBe(taps[0][0]);
      for (const [d, g] of taps.slice(1)) expect(Math.abs(h[zero + d] / h[zero + taps[0][0]] - g / taps[0][1]), `seed ${seed} tap ${d}`).toBeLessThan(0.03);
      // the band-limited recovery keeps nearly all of each tap
      expect(h[zero + taps[0][0]]).toBeGreaterThan(0.9);
    }
  },
  'xcorr-alignment': () => {
    const rnd = mulberry32(17);
    for (let t = 0; t < 8; t++) {
      const delay = (rnd() * 2 - 1) * 30;
      const [a, b] = captures(100 + t, delay, 30);
      const r = align(a, b);
      expect(r.integer).toBe(Math.round(delay));
      expect(Math.abs(r.sinc - delay), `delay ${delay} sinc ${r.sinc}`).toBeLessThan(0.05);
      expect(Math.abs(r.parabola - delay)).toBeLessThan(0.2);
    }
  },
  'yin-pitch': () => {
    for (const f0 of [70, 110, 220, 440, 880]) {
      const { x } = voice(Math.round(0.4 * YIN_FS), f0, 0, 0, 30, f0);
      const errs: number[] = [];
      for (let from = 0; from + 912 < x.length; from += 512) errs.push(Math.abs(1200 * Math.log2(yin(x, from, YIN_FS).f / f0)));
      errs.sort((a, b) => a - b);
      expect(errs[errs.length >> 1], `f0 ${f0}`).toBeLessThan(10);
    }
    // what the first-dip rule guards: in noise the deepest dip of d'(τ) is often at two or three
    // periods (threshold 0 leaves only the deepest), the first dip under 0.1 is the period itself
    const cents = (f: number, ref: number) => Math.abs(1200 * Math.log2(f / ref));
    for (const seed of [1, 2, 3]) {
      const x = addNoise(tones(YIN_FS, YIN_FS, [{ f: 200, a: 1 }, { f: 400, a: 0.5 }, { f: 600, a: 0.3 }]), mulberry32(seed), 20);
      let firstDip = 0; let deepest = 0; let frames = 0;
      for (let from = 0; from + 912 < x.length; from += 256, frames++) {
        if (cents(yin(x, from, YIN_FS).f, 200) > 50) firstDip++;
        if (yin(x, from, YIN_FS, 0).f < 200 / 1.4) deepest++;
      }
      expect(firstDip, `seed ${seed}`).toBe(0);
      expect(deepest, `seed ${seed}`).toBeGreaterThan(frames / 4);
    }
    // and what it does not: a second harmonic five times the fundamental dips first at half the
    // period, so a 150 Hz tone reads an octave high
    const strong = tones(8000, YIN_FS, [{ f: 150, a: 0.2 }, { f: 300, a: 1 }, { f: 450, a: 0.1 }]);
    expect(cents(yin(strong, 0, YIN_FS).f, 300)).toBeLessThan(10);
    // the controls stay inside the detector: their lowest reachable pitch is above the longest
    // period searched, and at every corner of pitch and glide, clean, no frame is a gross error
    const def = Object.fromEntries((yinKernel.params ?? []).map((d) => [d.key, d]));
    const lo = (key: string) => (def[key].kind === 'range' ? def[key].min : NaN);
    const hi = (key: string) => (def[key].kind === 'range' ? def[key].max : NaN);
    expect(lo('f0') * 2 ** (lo('glide') / 12) * 2 ** (-hi('vib') / 1200)).toBeGreaterThan(1.15 * YIN_FS / TAU_MAX);
    for (const f0 of [lo('f0'), hi('f0')]) {
      for (const glide of [lo('glide'), hi('glide')]) {
        const views = recordAll(yinKernel.run({ f0, glide, vib: hi('vib'), snr: hi('snr'), thr: 0.1 }, 5, new Meter()));
        const gross = views[views.length - 1].stats.find((s) => s.label.startsWith('Gross errors'))!.value;
        expect(gross, `f0 ${f0} glide ${glide}`).toMatch(/^0 of /);
      }
    }
  },
  'adsb-cpr': () => {
    // published test frames: an identification message and an even/odd airborne position pair
    const even = fromHex('8D40621D58C382D690C8AC2863A7');
    const odd = fromHex('8D40621D58C386435CC412692AD6');
    for (const f of [fromHex('8D4840D6202CC371C32CE0576098'), even, odd]) {
      expect(syndrome(f)).toBe(0);
      expect(crc24(f)).toBe(crcByDivision(bitsOfBytes(f, 88)));
    }
    const fe = fields(even); const fo = fields(odd);
    expect(fe.alt).toBe(38000);
    expect([fe.odd, fo.odd]).toEqual([0, 1]);
    const pos = cprDecode(fe.cpr, fo.cpr, 0)!;
    expect(pos.lat).toBeCloseTo(52.25720, 4);
    expect(pos.lon).toBeCloseTo(3.91937, 4);
    // round trip of seeded positions through frames, and one damaged bit repaired
    const rnd = mulberry32(23);
    for (let t = 0; t < 50; t++) {
      const lat = -80 + 160 * rnd(); const lon = -179 + 358 * rnd();
      const e = positionFrame(0xabcdef, 30000, cprEncode(lat, lon, 0), 0);
      const o = positionFrame(0xabcdef, 30000, cprEncode(lat, lon, 1), 1);
      const bit = Math.floor(rnd() * 112);
      flip(o, bit);
      expect(repair(o)).toBe(bit);
      const got = cprDecode(fields(e).cpr, fields(o).cpr, t % 2 as 0 | 1);
      expect(got).not.toBeNull();
      expect(haversine(got!, { lat, lon }), `${lat}, ${lon}`).toBeLessThan(5);
    }
  },
  kuramoto: () => {
    const n = 256; const width = 0.5;
    const kc = frequencies(n, 'lorentz', width, mulberry32(1)).kc;
    expect(kc).toBe(1);
    const strong = simulate(n, 4 * kc, width, 2500, 7);
    expect(Math.abs(strong.mean - Math.sqrt(1 - 1 / 4)), `r = ${strong.mean}`).toBeLessThan(0.06);
    const weak = simulate(n, 0.5 * kc, width, 2500, 7);
    expect(weak.mean, `r = ${weak.mean}`).toBeLessThan(0.2);
  },
  lissajous: () => {
    const rnd = mulberry32(31);
    for (let t = 0; t < 20; t++) {
      const a = 1 + Math.floor(rnd() * 9); const b = 1 + Math.floor(rnd() * 9);
      const delta = (rnd() * 2 - 1) * Math.PI * 0.9;
      const [x, y] = figure(a, b, delta);
      const got = read(x, y);
      expect([got.a, got.b]).toEqual([a, b]);
      expect(got.delta).toBeCloseTo(delta, 9);
    }
  },
};

describe('signal kernels', () => {
  it('every live signal entry has its kernel and every kernel its entry', () => {
    const files = Object.keys(KERNELS).sort();
    expect(files).toEqual(live.map((e) => e.id).sort());
  });

  for (const e of live) {
    const kernel = kernelOf(e.id);
    describe(e.id, () => {
      it('records views with finite readouts and growing counts, for every option', () => {
        const defaults: Record<string, number | string | boolean> = {};
        for (const d of kernel.params ?? []) defaults[d.key] = d.value;
        const variants = [defaults];
        for (const d of kernel.params ?? []) {
          if (d.kind === 'select') for (const o of d.options) variants.push({ ...defaults, [d.key]: o.value });
          if (d.kind === 'range') variants.push({ ...defaults, [d.key]: d.min }, { ...defaults, [d.key]: d.max });
          if (d.kind === 'toggle') variants.push({ ...defaults, [d.key]: !d.value });
        }
        variants.forEach((params, vi) => {
          for (const seed of vi === 0 ? [1, 99] : [7]) {
            const views = recordAll(kernel.run(params, seed, new Meter()));
            expect(views.length, JSON.stringify(params)).toBeGreaterThan(0);
            let prev: Record<string, number> = {};
            for (const v of views) {
              expect(v.panels.length).toBeGreaterThan(0);
              for (const s of v.stats) expect(s.value, `${s.label} ${JSON.stringify(params)}`).not.toMatch(/NaN|Infinity|undefined/);
              for (const [k, c] of Object.entries(prev)) expect(v.counts[k] ?? 0, k).toBeGreaterThanOrEqual(c);
              prev = v.counts;
              for (const s of v.chart?.series ?? []) for (const [x, y] of s.points) expect(Number.isFinite(x) && Number.isFinite(y), `${s.name} point`).toBe(true);
            }
            expect(Object.values(views[views.length - 1].counts).some((c) => c > 0)).toBe(true);
          }
        });
      });

      it('agrees with an independent reference', () => {
        const check = REFERENCES[e.id];
        expect(check, `${e.id} needs an entry in REFERENCES`).toBeTypeOf('function');
        check();
      });
    });
  }
});

describe('signal lab', () => {
  it('measures FFT-based work growing as n log n and the wavelet transform as n', () => {
    const slope = (id: string) => {
      const pts = [512, 4096].map((n) => labWork(kernelOf(id), n, 3));
      return Math.log(pts[1] / pts[0]) / Math.log(8);
    };
    if (kernelOf('fft-butterfly')) expect(slope('fft-butterfly')).toBeGreaterThan(1.05);
    expect(Math.abs(slope('goertzel-algorithm') - 1)).toBeLessThan(0.01);
    if (kernelOf('daubechies-dwt')) expect(Math.abs(slope('daubechies-dwt') - 1)).toBeLessThan(0.02);
  });
});
