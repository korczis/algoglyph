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

// Apart from the run: no fast transform. Every frequency is added up as it is defined, and so is every value from
// the frequencies of the two frames over it. In a long signal that is done for some frequencies of the noise and for
// some pairs of neighbours among the frames; the energy of every frame is that of its samples, and none gains any.
// Where no pair is worked out, the values themselves are not compared. They and the noise are then only held to what
// the energies allow: no value is above the roots of what its two frames keep, and no noise above what was heard.
fn check(input, output) {
    let size = input.frame;
    let half = size / 2;
    let count = input.samples.len();
    let frames = (count + half - 1) / half + 1;
    if output.values.len() != count || output.noise.len() != half + 1 || output.steps.len() != frames {
        return false;
    }
    for v in output.values + output.noise {
        if type_of(v) != "f64" {
            return false;
        }
    }
    let loudest = 0.0;
    for x in input.samples {
        loudest = max(loudest, x.to_float().abs());
    }
    let turn_re = [];
    let turn_im = [];
    let window = [];
    for i in 0..size {
        turn_re.push(cos(2.0 * PI() * i / size));
        turn_im.push(sin(2.0 * PI() * i / size));
        window.push(sin(PI() * i / size) ** 2.0);
    }
    // the noise, frequency by frequency, over the frames within the quiet start
    let heard = (input.quiet - size) / half + 1;
    let gap = 1 + heard * size * (half + 1) / 6000;
    for f in 0..=half {
        if output.noise[f] < 0.0 {
            return false;
        }
        if f % gap != 0 {
            continue;
        }
        let sum = 0.0;
        for k in 0..heard {
            let re = 0.0;
            let im = 0.0;
            for i in 0..size {
                let v = window[i] * input.samples[k * half + i];
                let at = i * f % size;
                re += v * turn_re[at];
                im += v * turn_im[at];
            }
            sum += sqrt(re * re + im * im);
        }
        if (output.noise[f] - sum / heard).abs() > 1e-9 * size * loudest {
            return false;
        }
    }
    // the square of a mean is at most the mean of the squares
    let hum = 0.0;
    for (v, f) in output.noise {
        hum += if f == 0 || f == half { v * v / size } else { 2.0 * v * v / size };
    }
    let quiet = 0.0;
    for k in 1..=heard {
        quiet += output.steps[k].before / heard;
    }
    if hum > quiet * (1.0 + 1e-9) {
        return false;
    }
    let roots = [];
    for s in output.steps {
        roots.push(sqrt(max(0.0, s.after)));
    }
    for (v, n) in output.values {
        let k = n / half;
        if v.abs() > (roots[k] + roots[k + 1]) * (1.0 + 1e-9) + 1e-9 * loudest {
            return false;
        }
    }
    // the frames; of every `apart` pairs of neighbours one is worked out
    let apart = 1 + frames * size * (half + 1) / 12000;
    let places = 1 + half * size / 1024;
    let left = [];
    for (s, k) in output.steps {
        if s.frame != k || s.from != (k - 1) * half {
            return false;
        }
        let held = [];
        let energy = 0.0;
        for i in 0..size {
            let n = s.from + i;
            let v = if n >= 0 && n < count { window[i] * input.samples[n] } else { 0.0 };
            held.push(v);
            energy += v * v;
        }
        if (s.before - energy).abs() > 1e-9 * energy || s.after > s.before + 1e-9 * energy
            || s.after < input.floor * input.floor * s.before - 1e-9 * energy {
            return false;
        }
        let later = left;
        left = [];
        // the widest frames over the longest signals leave no work for more than the energies
        if count * size > 300000 || (k % (apart + 1) > 1 && apart > 1) {
            continue;
        }
        // a cosine is the same on both sides of the middle and a sine is turned over, so both sides go together
        let even = [held[0]];
        let odd = [0.0];
        for i in 1..half {
            even.push(held[i] + held[size - i]);
            odd.push(held[i] - held[size - i]);
        }
        even.push(held[half]);
        odd.push(0.0);
        let kept = [];
        let after = 0.0;
        for f in 0..=half {
            let re = 0.0;
            let im = 0.0;
            for (v, i) in even {
                let at = i * f % size;
                re += v * turn_re[at];
                im -= odd[i] * turn_im[at];
            }
            let mag = sqrt(re * re + im * im);
            // what is left of the size, not the share: never below the floor
            let rest = max(input.floor * mag, mag - input.over * output.noise[f]);
            let sides = if f == 0 || f == half { 1.0 } else { 2.0 };
            after += sides * rest * rest / size;
            let share = if mag > 0.0 { sides * rest / mag / size } else { 0.0 };
            kept.push([re * share, im * share]);
        }
        if (s.after - after).abs() > 1e-8 * (energy + loudest * sqrt(size * energy)) {
            return false;
        }
        for i in 0..size {
            // the second half waits for the next frame; of a long half only some places are added up
            let n = s.from + i;
            let sum = 0.0;
            let tried = i % half % places == 0;
            if tried && n >= 0 && n < count {
                for (part, f) in kept {
                    let at = i * f % size;
                    sum += part[0] * turn_re[at] - part[1] * turn_im[at];
                }
            }
            if i >= half {
                left.push(sum);
            } else if tried && later.len() > 0 && n >= 0 && n < count && (output.values[n] - later[i] - sum).abs() > 1e-8 * loudest {
                return false;
            }
        }
    }
    true
}
