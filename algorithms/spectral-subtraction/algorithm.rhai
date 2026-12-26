//! # Spectral subtraction
//!
//! Listen to the noise alone for a moment, then take its strength away from every frequency.
//!
//! The signal is read in frames of `frame` samples, each half a frame after the last, under a window that rises
//! and falls; an FFT turns each into its frequencies. The frames that lie in the first `quiet` samples hold
//! noise alone: the mean of their magnitudes is `noise`. Then every frequency of every frame is made weaker by
//! `over` times that mean, but never below `floor` of what it was, and keeps its phase. The frames are turned
//! back and the halves that overlap are added; the windows of two neighbours add up to one, so with `over` at 0
//! the signal comes back. `values` is the cleaned signal. `steps` holds, for every frame, where it starts, its
//! energy under the window and what is left of that.

fn example() {
    #{ samples: [2.0, 0.0, -2.0, 0.0, 2.0, 0.0, -2.0, 0.0, 12.0, 10.0, -3.0, 18.0], frame: 4, quiet: 8, over: 1.0, floor: 0.1 }
}

fn meta() {
    #{
        entry: "spectral-subtraction",
        params: #{
            samples: #{ max_items: 2048, help: "the signal, 4 to 2048 values within ±1e6; it starts with noise alone" },
            frame: #{ min: 4, max: 256, help: "the length of a frame, a power of two from 4 to 256" },
            quiet: #{ min: 4, max: 2048, help: "how many samples at the start are noise alone, at least one frame" },
            over: #{ min: 0.0, max: 10.0, help: "how many times the noise is taken away, 0 to 10" },
            floor: #{ min: 0.0, max: 1.0, help: "the share of a frequency that is always left, 0 to 1" },
        },
        examples: #{
            // nothing is taken: the signal comes back
            untouched: #{ samples: [3.0, 8.0, 0.0, 0.0, 5.0, 0.0, 4.0, -6.0], frame: 4, quiet: 4, over: 0.0, floor: 0.0 },
            // twice the noise, in frames of eight
            harder: #{ samples: [1.0, -1.0, 1.0, -1.0, 1.0, -1.0, 1.0, -1.0, 9.0, 5.0, -4.0, -9.0, -4.0, 5.0, 9.0, 5.0], frame: 8, quiet: 8, over: 2.0, floor: 0.05 },
        },
    }
}

// The transform of `re` + i `im`, forwards for a sign of -1 and backwards, not yet divided by the length, for 1.
fn fft(re, im, sign) {
    let n = re.len();
    let j = 0;
    for i in 1..n {
        let bit = n / 2;
        while (j & bit) != 0 {
            j -= bit;
            bit /= 2;
        }
        j += bit;
        if i < j {
            let t = re[i];
            re[i] = re[j];
            re[j] = t;
            t = im[i];
            im[i] = im[j];
            im[j] = t;
        }
    }
    let half = 1;
    while half < n {
        let turn = sign * PI() / half;
        for k in 0..half {
            let c = cos(turn * k);
            let s = sin(turn * k);
            let i = k;
            while i < n {
                let far = i + half;
                let a = c * re[far] - s * im[far];
                let b = c * im[far] + s * re[far];
                re[far] = re[i] - a;
                im[far] = im[i] - b;
                re[i] += a;
                im[i] += b;
                i += 2 * half;
            }
        }
        half *= 2;
    }
    #{ re: re, im: im }
}

fn run(input) {
    let size = input.frame;
    let count = input.samples.len();
    if size < 4 || (size & (size - 1)) != 0 {
        throw "the length of a frame must be a power of two, 4 or more";
    }
    if input.quiet < size || input.quiet > count {
        throw "the quiet part must hold a whole frame and lie within the signal";
    }
    let half = size / 2;
    let still = [];
    still.pad(size, 0.0);
    let window = [];
    for i in 0..size {
        window.push(0.5 - 0.5 * cos(2.0 * PI() * i / size));
    }
    // the first frame starts half a frame early, so that every sample lies under two windows
    let frames = [];
    let noise = [];
    noise.pad(half + 1, 0.0);
    let heard = 0;
    let from = -half;
    while from < count {
        let re = still;
        for i in 0..size {
            let n = from + i;
            if n >= 0 && n < count {
                re[i] = window[i] * input.samples[n];
            }
        }
        let X = fft(re, still, -1.0);
        let mags = [];
        for k in 0..=half {
            mags.push(sqrt(X.re[k] * X.re[k] + X.im[k] * X.im[k]));
        }
        if from >= 0 && from + size <= input.quiet {
            heard += 1;
            for k in 0..=half {
                noise[k] += mags[k];
            }
        }
        frames.push(#{ from: from, X: X, mags: mags });
        from += half;
    }
    for k in 0..=half {
        noise[k] /= heard;
    }
    let values = [];
    values.pad(count, 0.0);
    let steps = [];
    for f in frames {
        let X = f.X;
        let before = 0.0;
        let after = 0.0;
        for k in 0..=half {
            let mag = f.mags[k];
            let gain = if mag > 0.0 { max(input.floor.to_float(), 1.0 - input.over * noise[k] / mag) } else { 1.0 };
            // every frequency but the first and the last stands for two, itself and its mirror
            let twice = if k == 0 || k == half { 1.0 } else { 2.0 };
            before += twice * mag * mag / size;
            after += twice * gain * gain * mag * mag / size;
            X.re[k] *= gain;
            X.im[k] *= gain;
            if twice == 2.0 {
                X.re[size - k] *= gain;
                X.im[size - k] *= gain;
            }
        }
        let y = fft(X.re, X.im, 1.0).re;
        for i in 0..size {
            let n = f.from + i;
            if n >= 0 && n < count {
                values[n] += y[i] / size;
            }
        }
        steps.push(#{ frame: steps.len(), from: f.from, before: before, after: after });
    }
    #{ values: values, noise: noise, steps: steps }
}

// Apart from the run: no transform. The energy of a frame is summed from its samples, no frame gains any or falls
// below the floor, and what is left of all frames together bounds the energy of the values. With nothing to
// take away the values are the samples.
fn check(input, output) {
    let count = input.samples.len();
    let half = input.frame / 2;
    if output.values.len() != count || output.noise.len() != half + 1 || output.steps.len() != (count + half - 1) / half + 1 {
        return false;
    }
    let all = 0.0;
    for x in input.samples {
        all += x.to_float() * x;
    }
    let left = 0.0;
    for (s, k) in output.steps {
        let energy = 0.0;
        for i in 0..input.frame {
            let n = s.from + i;
            if n >= 0 && n < count {
                let v = sin(PI() * i / input.frame) ** 2.0 * input.samples[n];
                energy += v * v;
            }
        }
        if s.frame != k || s.from != (k - 1) * half || (s.before - energy).abs() > 1e-9 * all
            || s.after > s.before + 1e-9 * all || s.after < input.floor * input.floor * s.before - 1e-9 * all {
            return false;
        }
        left += s.after;
    }
    // two frames lie over every value, so its square is at most twice the sum of theirs
    let out = 0.0;
    for v in output.values {
        out += v * v;
    }
    if out > 2.0 * left + 1e-9 * all || output.noise.some(|v| v < 0.0) {
        return false;
    }
    let still = input.over == 0.0 || output.noise.all(|v| v == 0.0);
    if still {
        for (v, n) in output.values {
            if (v - input.samples[n]).abs() > 1e-9 * sqrt(all) {
                return false;
            }
        }
    }
    true
}
