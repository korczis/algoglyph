//! # Welch's method
//!
//! How the power of a noisy signal is spread over the frequencies, read calmly: many short spectra, averaged.
//!
//! The signal is cut into segments of `segment` samples, one starting `hop` samples after the other, so that
//! they may overlap. Each is weighed by the window, which fades its ends, and transformed. The squared sizes of
//! all the transforms are averaged and divided by the `rate` and by the window's energy; what comes out is
//! power per hertz. Every frequency but the first and the last stands for itself and its mirror image below
//! zero, and counts twice. One spectrum alone jumps about as much as it is high, however long it is; the mean
//! of many does not. `density` holds the values from 0 to half the rate, `rate / segment` apart, and `power`
//! their sum in the signal's own unit. `steps` holds for every segment where it starts, its own power and the
//! place of its strongest frequency.

fn example() {
    #{ samples: [1.0, 1.0, 3.0, 1.0, 0.0, -2.0, 1.0, 1.0], rate: 8.0, segment: 4, hop: 2, window: "hann" }
}

fn meta() {
    #{
        entry: "welch-psd",
        params: #{
            samples: #{ max_items: 4096, help: "the signal, 2 to 4096 values within ±1e6, at least one segment" },
            rate: #{ min: 0.001, max: 1e10, help: "samples in a second, 0.001 to 1e10" },
            segment: #{ min: 2, max: 256, help: "samples in a segment, a power of two from 2 to 256" },
            hop: #{ min: 1, max: 256, help: "from one segment's start to the next, from a quarter of a segment to a whole one" },
            window: #{ help: "hann, which fades the ends, or rect, which does not" },
        },
        examples: #{
            // the fastest swing there is: all the power at half the rate
            swing: #{ samples: [1.0, -1.0, 1.0, -1.0, 1.0, -1.0, 1.0, -1.0], rate: 1.0, segment: 4, hop: 4, window: "rect" },
            // a constant: all the power at zero
            constant: #{ samples: [2.0, 2.0, 2.0, 2.0], rate: 1.0, segment: 2, hop: 1, window: "rect" },
        },
    }
}

/// The weight of every sample of a segment.
fn weights(kind, size) {
    let w = [];
    for i in 0..size {
        w.push(if kind == "hann" { 0.5 - 0.5 * cos(2.0 * PI() * i / size) } else { 1.0 });
    }
    w
}

fn run(input) {
    let size = input.segment;
    let half = size / 2;
    let count = input.samples.len();
    if count < size {
        throw "the signal is shorter than one segment";
    }
    let w = weights(input.window, size);
    let energy = 0.0;
    for v in w {
        energy += v * v;
    }
    // where every sample goes before the butterflies, and the turning factors
    let order = [0];
    let step = half;
    while step >= 1 {
        for k in 0..order.len() {
            order.push(order[k] + step);
        }
        step /= 2;
    }
    let turn_re = [];
    let turn_im = [];
    for k in 0..half {
        turn_re.push(cos(2.0 * PI() * k / size));
        turn_im.push(-sin(2.0 * PI() * k / size));
    }
    let sums = [];
    sums.pad(half + 1, 0.0);
    let steps = [];
    let start = 0;
    while start + size <= count {
        let re = [];
        let im = [];
        for from in order {
            re.push(w[from] * input.samples[start + from]);
        }
        im.pad(size, 0.0);
        let width = 1;
        while width < size {
            let stride = half / width;
            for k in 0..width {
                let c = turn_re[k * stride];
                let s = turn_im[k * stride];
                let a = k;
                while a < size {
                    let b = a + width;
                    let x = c * re[b] - s * im[b];
                    let y = c * im[b] + s * re[b];
                    re[b] = re[a] - x;
                    im[b] = im[a] - y;
                    re[a] += x;
                    im[a] += y;
                    a += 2 * width;
                }
            }
            width *= 2;
        }
        let power = 0.0;
        let highest = -1.0;
        let strongest = 0;
        for k in 0..=half {
            let v = re[k] * re[k] + im[k] * im[k];
            if k != 0 && k != half {
                v *= 2.0;
            }
            sums[k] += v;
            power += v;
            if v > highest {
                highest = v;
                strongest = k;
            }
        }
        steps.push(#{ n: steps.len(), start: start, power: power / (size * energy), strongest: strongest });
        start += input.hop;
    }
    let density = [];
    let power = 0.0;
    for v in sums {
        let d = v / (input.rate * energy * steps.len());
        density.push(d);
        power += d * input.rate / size;
    }
    #{ density: density, power: power, steps: steps }
}

// Apart from the run: no butterflies. The power of every segment is added up from its samples. The density turned back
// must be what the segments are against themselves some places on, for every distance while the work is small and for
// the first ones where it is not; and at zero, at the next frequency, at the highest value and at half the rate it is
// computed by the plain sum of cosines and sines.
fn check(input, output) {
    let size = input.segment;
    let half = size / 2;
    let w = weights(input.window, size);
    let energy = 0.0;
    for v in w {
        energy += v * v;
    }
    let count = output.steps.len();
    if output.density.len() != half + 1 || count != (input.samples.len() - size) / input.hop + 1 {
        return false;
    }
    let mean = 0.0;
    // every segment under the window
    let held = [];
    for (s, n) in output.steps {
        if s.n != n || s.start != n * input.hop || s.strongest < 0 || s.strongest > half {
            return false;
        }
        let own = 0.0;
        let line = [];
        for i in 0..size {
            let v = w[i] * input.samples[s.start + i];
            line.push(v);
            own += v * v;
        }
        held.push(line);
        own /= energy;
        if (s.power - own).abs() > 1e-9 * own {
            return false;
        }
        mean += own / count;
    }
    let total = 0.0;
    let top = 0;
    for (d, k) in output.density {
        if d < 0.0 {
            return false;
        }
        total += d * input.rate / size;
        if d > output.density[top] {
            top = k;
        }
    }
    if (total - mean).abs() > 1e-9 * mean || (output.power - total).abs() > 1e-9 * mean {
        return false;
    }
    for far in 1..=min(half, max(1, 16000 / (size * count))) {
        let back = 0.0;
        for (d, k) in output.density {
            back += d * input.rate / size * cos(2.0 * PI() * ((k * far) % size) / size);
        }
        let own = 0.0;
        for line in held {
            for (v, i) in line {
                own += v * line[(i + far) % size];
            }
        }
        if (back - own / (energy * count)).abs() > 1e-9 * mean {
            return false;
        }
    }
    // the energy at the frequency every segment calls its strongest
    let bars = [];
    for (s, n) in output.steps {
        let re = 0.0;
        let im = 0.0;
        for (v, i) in held[n] {
            let turn = 2.0 * PI() * ((s.strongest * i) % size) / size;
            re += v * cos(turn);
            im += v * sin(turn);
        }
        bars.push((if s.strongest == 0 || s.strongest == half { 1.0 } else { 2.0 }) * (re * re + im * im));
    }
    for k in [0, 1, top, half] {
        let sides = if k == 0 || k == half { 1.0 } else { 2.0 };
        let turn_re = [];
        let turn_im = [];
        for i in 0..size {
            turn_re.push(cos(2.0 * PI() * ((k * i) % size) / size));
            turn_im.push(sin(2.0 * PI() * ((k * i) % size) / size));
        }
        let sum = 0.0;
        for (s, n) in output.steps {
            let re = 0.0;
            let im = 0.0;
            for (v, i) in held[n] {
                re += turn_re[i] * v;
                im += turn_im[i] * v;
            }
            sum += re * re + im * im;
            if sides * (re * re + im * im) > bars[n] + 1e-9 * s.power * size * energy {
                return false;
            }
        }
        if (output.density[k] - sides * sum / (input.rate * energy * count)).abs() * input.rate > 1e-9 * mean * size {
            return false;
        }
    }
    true
}
