//! # Bilinear transform
//!
//! A filter made of coils and capacitors turned into one made of numbers, exact at one chosen frequency.
//!
//! An analog filter is one polynomial in `s` over another: `above` over `below`, the constant coefficients
//! first. A computer has no `s`; it has the delay by one sample, called q here. The rule of the trapezium
//! joins them: s is (1 - q) over (1 + q), all over `pull`. `pull` is the tangent of pi times a frequency over
//! the sample rate, and what the analog filter does at `s` of size 1 the digital one then does at that
//! frequency. The fractions are cleared by going from the highest power down: what is there already is
//! multiplied by 1 - q, and the next coefficient joins it with as many factors of `pull` (1 + q) as powers are
//! done. `steps` holds both polynomials after every power, one place at a time; `top` and `low` are the last
//! ones over the first coefficient of `low`: y = top[0] x + top[1] x' + ... - low[1] y' - ...

fn example() {
    #{ above: [1.0], below: [1.0, 1.4, 1.0], pull: 0.5 }
}

fn meta() {
    #{
        entry: "bilinear-transform",
        params: #{
            above: #{ max_items: 9, help: "the polynomial above the line, 1 to 9 coefficients within ±1e6, the constant first; no more than below" },
            below: #{ max_items: 9, help: "the polynomial below the line, 2 to 9 coefficients from 0 to 1e6, the constant first, the last above 0" },
            pull: #{ min: 0.001, max: 1000.0, help: "tan(pi · frequency / rate) for the frequency that s of size 1 goes to, 0.001 to 1000" },
        },
        examples: #{
            // one resistor and one capacitor, at a quarter of the rate
            one_pole: #{ above: [1.0], below: [1.0, 1.0], pull: 1.0 },
            // a resonance that lets only its own frequency through
            resonance: #{ above: [0.0, 0.1], below: [1.0, 0.1, 1.0], pull: 0.25 },
        },
    }
}

// A polynomial times 1 + sign · q.
fn widen(p, sign) {
    let out = [];
    for i in 0..p.len() + 1 {
        let here = if i < p.len() { p[i] } else { 0.0 };
        let before = if i > 0 { p[i - 1] } else { 0.0 };
        out.push(here + sign * before);
    }
    out
}

fn run(input) {
    let degree = input.below.len() - 1;
    if input.above.len() > degree + 1 {
        throw "the polynomial above must not be longer than the one below";
    }
    let pull = input.pull.to_float();
    let top = [];
    let low = [];
    // (pull (1 + q)) to the count of powers done
    let factor = [1.0];
    let steps = [];
    for done in 0..degree + 1 {
        let power = degree - done;
        let a = if power < input.above.len() { input.above[power].to_float() } else { 0.0 };
        let b = input.below[power].to_float();
        if done == 0 {
            top.push(a);
            low.push(b);
        } else {
            factor = widen(factor, 1.0).map(|v| v * pull);
            top = widen(top, -1.0);
            low = widen(low, -1.0);
            for i in 0..done + 1 {
                top[i] += a * factor[i];
                low[i] += b * factor[i];
            }
        }
        for i in 0..done + 1 {
            steps.push(#{ power: power, place: i, top: top[i], low: low[i] });
        }
    }
    let first = low[0];
    #{ top: top.map(|v| v / first), low: low.map(|v| v / first), steps: steps }
}

// Apart from the run: nothing is expanded. What stands after every power taken must have, at places q within the
// unit circle, the value of the powers so far with (1 - q) and pull (1 + q) put in; the last one, divided, is the filter.
fn check(input, output) {
    let degree = input.below.len() - 1;
    let size = degree + 1;
    if output.top.len() != size || output.low.len() != size || output.low[0] != 1.0
        || output.steps.len() != size * (size + 1) / 2 {
        return false;
    }
    // what stands after every power taken: its places, and both polynomials so far at as many places as they need
    let at = 0;
    for done in 0..size {
        for i in 0..done + 1 {
            if output.steps[at + i].power != degree - done || output.steps[at + i].place != i {
                return false;
            }
        }
        for k in 0..done + 1 {
            let q = -0.9 + 1.9 * k / size;
            let sums = [0.0, 0.0];
            let sizes = [0.0, 0.0];
            for i in 0..done + 1 {
                let s = output.steps[at + i];
                let power = degree - done + i;
                let there = (1.0 - q) ** i * (input.pull * (1.0 + q)) ** (done - i);
                let a = if power < input.above.len() { input.above[power].to_float() } else { 0.0 };
                let parts = [s.top * q ** i, a * there, s.low * q ** i, input.below[power] * there];
                for j in 0..2 {
                    sums[j] += parts[2 * j] - parts[2 * j + 1];
                    sizes[j] += parts[2 * j].abs() + parts[2 * j + 1].abs();
                }
            }
            if sums[0].abs() > 1e-14 * size * sizes[0] || sums[1].abs() > 1e-14 * size * sizes[1] {
                return false;
            }
        }
        at += done + 1;
    }
    let last = output.steps.len() - size;
    let first = output.steps[last].low;
    for i in 0..size {
        let s = output.steps[last + i];
        if (s.top / first - output.top[i]).abs() > 1e-15 * output.top[i].abs()
            || (s.low / first - output.low[i]).abs() > 1e-15 * output.low[i].abs() {
            return false;
        }
    }
    true
}
