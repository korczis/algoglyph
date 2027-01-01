//! # Savitzky-Golay filter
//!
//! Noise smoothed by a parabola, or another polynomial, laid through the neighbours of every sample.
//!
//! Around each sample lies a window of `half` samples to either side. The polynomial of the `degree` that fits
//! those best, in the sense of least squares, is laid through them, and its value at the sample is the
//! answer. Where the window lies in it, that value is always the same weighted sum, so nothing is ever
//! solved: the weights come once, from polynomials that are at right angles to each other over the
//! window, each made of the two before it. Near an end the last whole window serves, and the weights are
//! those of the place where the sample stands in it. `weights` holds the ones of the middle, and
//! `noise` how much of a noise's power they leave, the sum of their squares. `steps` holds, for every
//! sample, where its window starts, the value, and by how much the sample was moved.

fn example() {
    #{ samples: [0.0, 1.0, 4.0, 9.0, 16.0, 35.0, 36.0, 49.0, 64.0], half: 2, degree: 2 }
}

fn meta() {
    #{
        entry: "savitzky-golay",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 3 to 1024 values within ±1e6" },
            half: #{ min: 1, max: 25, help: "samples to either side of the middle, 1 to 25; the whole window must fit the signal" },
            degree: #{ min: 0, max: 6, help: "the degree of the polynomial, 0 to 6, and below the window's width; 0 is the running mean" },
        },
        examples: #{
            // degree 0: the running mean, which flattens the peak
            mean: #{ samples: [0.0, 0.0, 1.0, 4.0, 1.0, 0.0, 0.0], half: 1, degree: 0 },
            // a cubic passes a parabola's filter untouched
            cubic: #{ samples: [-27.0, -8.0, -1.0, 0.0, 1.0, 8.0, 27.0], half: 2, degree: 3 },
        },
    }
}

// The weights that give the fitted value for every place in the window: rows of places, columns of samples.
fn design(half, degree) {
    let width = 2 * half + 1;
    let rows = [];
    for t in 0..width {
        let row = [];
        row.pad(width, 0.0);
        rows.push(row);
    }
    // the polynomial at hand and the one before it, at every place
    let now = [];
    now.pad(width, 1.0);
    let before = [];
    before.pad(width, 0.0);
    let size_before = 1.0;
    for k in 0..=degree {
        let size = 0.0;
        for v in now {
            size += v * v;
        }
        for t in 0..width {
            for i in 0..width {
                rows[t][i] += now[t] * now[i] / size;
            }
        }
        // the next one: times the place, less its share of the one before; by symmetry it has none of its own
        let next = [];
        let share = if k == 0 { 0.0 } else { size / size_before };
        for i in 0..width {
            next.push((i - half) * now[i] - share * before[i]);
        }
        before = now;
        now = next;
        size_before = size;
    }
    rows
}

fn run(input) {
    let half = input.half;
    let width = 2 * half + 1;
    let count = input.samples.len();
    if count < width {
        throw "the window is wider than the signal";
    }
    if input.degree >= width {
        throw "a polynomial of that degree goes through any so few samples";
    }
    let rows = design(half, input.degree);
    let noise = 0.0;
    for w in rows[half] {
        noise += w * w;
    }
    let steps = [];
    for n in 0..count {
        let start = min(max(n - half, 0), count - width);
        let row = rows[n - start];
        let value = 0.0;
        for i in 0..width {
            value += row[i] * input.samples[start + i];
        }
        steps.push(#{ n: n, start: start, value: value, moved: value - input.samples[n] });
    }
    #{ weights: rows[half], noise: noise, steps: steps }
}

// The best polynomial for a window from its equations, solved for the powers of the place in halves of the window.
fn solved(samples, start, half, degree) {
    let rows = [];
    for r in 0..=degree {
        let row = [];
        row.pad(degree + 2, 0.0);
        for i in 0..2 * half + 1 {
            let u = (i - half).to_float() / half;
            for c in 0..=degree {
                row[c] += u ** (r + c);
            }
            row[degree + 1] += samples[start + i] * u ** r;
        }
        rows.push(row);
    }
    for c in 0..=degree {
        for r in 0..=degree {
            if r != c {
                let share = rows[r][c] / rows[c][c];
                for k in c..=degree + 1 {
                    rows[r][k] -= share * rows[c][k];
                }
            }
        }
    }
    let powers = [];
    for r in 0..=degree {
        powers.push(rows[r][degree + 1] / rows[r][r]);
    }
    powers
}

// Apart from the design: the weights of the middle keep every power up to the degree, and no others do so with
// less noise, because they are themselves a polynomial of that degree; each inner value is their sum. The values
// near the ends are read off polynomials found from their equations.
fn check(input, output) {
    let half = input.half;
    let width = 2 * half + 1;
    let w = output.weights;
    if w.len() != width || output.steps.len() != input.samples.len() {
        return false;
    }
    for k in 0..=input.degree {
        let moment = 0.0;
        let size = 0.0;
        for i in 0..width {
            let term = w[i] * ((i - half).to_float() / half) ** k;
            moment += term;
            size += term.abs();
        }
        if (moment - if k == 0 { 1.0 } else { 0.0 }).abs() > 1e-10 * (1.0 + size) {
            return false;
        }
    }
    // the differences of a polynomial, taken once more than its degree, are nothing
    let left = w;
    let scale = 1.0;
    for k in 0..=input.degree {
        let next = [];
        for i in 1..left.len() {
            next.push(left[i] - left[i - 1]);
        }
        left = next;
        scale *= 2.0;
    }
    if left.some(|d| d.abs() > 1e-12 * scale) {
        return false;
    }
    let loudest = 0.0;
    for x in input.samples {
        loudest = max(loudest, x.to_float().abs());
    }
    let squares = 0.0;
    for v in w {
        squares += v * v;
    }
    let count = input.samples.len();
    let first = solved(input.samples, 0, half, input.degree);
    let last = solved(input.samples, count - width, half, input.degree);
    for (step, n) in output.steps {
        if step.n != n || step.start != min(max(n - half, 0), count - width)
            || (step.moved - (step.value - input.samples[n])).abs() > 1e-9 * loudest {
            return false;
        }
        if n >= half && n < count - half {
            let sum = 0.0;
            for i in 0..width {
                sum += w[i] * input.samples[n - half + i];
            }
            if (sum - step.value).abs() > 1e-9 * loudest {
                return false;
            }
        } else {
            let u = (n - step.start - half).to_float() / half;
            let value = 0.0;
            for (c, k) in if n < half { first } else { last } {
                value += c * u ** k;
            }
            if (value - step.value).abs() > 1e-8 * loudest {
                return false;
            }
        }
    }
    (output.noise - squares).abs() < 1e-12
}
