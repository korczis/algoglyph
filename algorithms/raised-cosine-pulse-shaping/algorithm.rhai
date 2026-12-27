//! # Raised-cosine pulse shaping
//!
//! Turns a row of symbols into a smooth line in which every symbol can still be read by itself.
//!
//! Every symbol sends one pulse, `per_symbol` samples after the one before, times its own size, and the pulses
//! are added up. They run far into one another. But the raised-cosine pulse goes through zero at the instants of
//! all other symbols, so whoever looks at these instants finds each symbol alone. The pulse at a time t, counted
//! in symbols, is sin(pi t) / (pi t) times cos(pi b t) / (1 - (2 b t)²), where b is `rolloff`: with 0 it takes
//! the narrowest band there is and its tails last long, with 1 it takes twice that band and is soon over. It is
//! cut off `reach` symbols to either side. `taps` is the pulse, `values` the line, which begins `reach` symbols
//! before the first instant. `steps` holds, for every symbol, the sample of its instant, what the pulses before
//! it left there, and what stands there once its own is added.

fn example() {
    #{ symbols: [1.0, -1.0, -1.0, 1.0], per_symbol: 4, reach: 3, rolloff: 0.35 }
}

fn meta() {
    #{
        entry: "raised-cosine-pulse-shaping",
        params: #{
            symbols: #{ max_items: 64, help: "the symbols, 1 to 64 numbers within ±1e6" },
            per_symbol: #{ min: 1, max: 16, help: "samples from one symbol to the next, 1 to 16" },
            reach: #{ min: 1, max: 8, help: "symbols the pulse lasts to either side, 1 to 8" },
            rolloff: #{ min: 0.0, max: 1.0, help: "how much more band than the narrowest is taken, 0 to 1" },
        },
        examples: #{
            // the filters of RDS in the sender and the receiver together: the widest slope
            widest_band: #{ symbols: [1.0, 1.0, -1.0], per_symbol: 8, reach: 2, rolloff: 1.0 },
            // four levels, two bits a symbol
            four_levels: #{ symbols: [3.0, -1.0, 1.0, -3.0], per_symbol: 4, reach: 4, rolloff: 0.22 },
        },
    }
}

// sin(pi x) over pi x.
fn swing(x) {
    if x == 0.0 { 1.0 } else { sin(PI() * x) / (PI() * x) }
}

fn run(input) {
    let count = input.symbols.len();
    if count == 0 {
        throw "there are no symbols";
    }
    let per = input.per_symbol;
    let half = per * input.reach;
    let taps = [];
    for i in -half..=half {
        let t = i.to_float().abs() / per;
        let u = 2.0 * input.rolloff * t;
        // cos(pi u / 2) / (1 - u²), written so that it holds where both are zero
        taps.push(swing(t) * PI() / 2.0 * swing((1.0 - u) / 2.0) / (1.0 + u));
    }
    let values = [];
    values.pad(2 * half + (count - 1) * per + 1, 0.0);
    let steps = [];
    for (s, k) in input.symbols {
        let at = half + k * per;
        let before = values[at];
        for (h, i) in taps {
            values[k * per + i] += s * h;
        }
        steps.push(#{ symbol: k, at: at, before: before, value: values[at] });
    }
    #{ taps: taps, values: values, steps: steps }
}

// Apart from the run: the pulse is held against the sum of two sines that the same product makes, and the line is
// built sample by sample from all symbols at once. At every instant the symbol itself must stand.
fn check(input, output) {
    let per = input.per_symbol;
    let half = per * input.reach;
    let count = input.symbols.len();
    if output.taps.len() != 2 * half + 1 || output.values.len() != 2 * half + (count - 1) * per + 1 || output.steps.len() != count {
        return false;
    }
    let b = input.rolloff;
    for (h, i) in output.taps {
        let t = (i - half).to_float() / per;
        let short = 1.0 - (2.0 * b * t) ** 2;
        // where the two sines and what they stand over are zero together, and next to it, the first two terms of the
        // cosine about its zero stand for them
        let near = PI() / 2.0 * (1.0 - 2.0 * b * t.abs());
        let gap = if i == half { h - 1.0 }
        else if short.abs() < 0.001 { h - PI() / 2.0 * (1.0 - near * near / 6.0) / (1.0 + 2.0 * b * t.abs()) * sin(PI() * t) / (PI() * t) }
        else { h - (sin(PI() * (1.0 - b) * t) + sin(PI() * (1.0 + b) * t)) / (2.0 * PI() * t * short) };
        if gap.abs() > 1e-9 {
            return false;
        }
    }
    let loudest = 0.0;
    for s in input.symbols {
        loudest = max(loudest, s.to_float().abs());
    }
    for (v, n) in output.values {
        let sum = 0.0;
        for (s, k) in input.symbols {
            let i = n - k * per;
            if i >= 0 && i <= 2 * half {
                sum += s * output.taps[i];
            }
        }
        if (v - sum).abs() > 1e-9 * loudest {
            return false;
        }
    }
    for (s, k) in output.steps {
        if s.symbol != k || s.at != half + k * per || s.before.abs() > 1e-9 * loudest
            || (s.value - input.symbols[k]).abs() > 1e-9 * loudest || (output.values[s.at] - input.symbols[k]).abs() > 1e-9 * loudest {
            return false;
        }
    }
    true
}
