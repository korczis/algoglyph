//! # Dynamic range compressor
//!
//! Loud passages turned down by a rule, quickly when the sound grows and slowly when it fades.
//!
//! Each sample's level is read in decibels. Up to `threshold` nothing is done; above it, only one decibel in
//! every `ratio` is let through, and the rest is the reduction the level asks for. The reduction in force
//! does not jump there: it keeps a share of where it was and takes the rest of where it should be. The share
//! is `attack` while the reduction has to grow and `release` while it may shrink, each a number from 0 (at
//! once) to just under 1 (slowly); a time of `t` samples is the share `exp(-1 / t)`. The sample is then
//! multiplied by the gain of that reduction. `steps` holds, for every sample, its level, the reduction asked
//! for, the one in force and the value that goes out.

fn example() {
    #{ samples: [0.1, 0.1, 1.0, -1.0, 1.0, -1.0, 0.1, -0.1, 0.1], threshold: -20.0, ratio: 4.0, attack: 0.5, release: 0.75 }
}

fn meta() {
    #{
        entry: "dynamic-range-compressor",
        params: #{
            samples: #{ max_items: 4096, help: "the signal, 1 to 4096 values within ±1000, where 1 is 0 dB" },
            threshold: #{ min: -80.0, max: 20.0, unit: "dB", help: "the level above which the sound is turned down, -80 to 20 dB" },
            ratio: #{ min: 1.0, max: 100.0, help: "decibels in for one decibel out above the threshold, 1 to 100" },
            attack: #{ min: 0.0, max: 0.99999, help: "the share of the reduction kept from sample to sample while it grows, 0 to 0.99999" },
            release: #{ min: 0.0, max: 0.99999, help: "the share kept while it shrinks, 0 to 0.99999" },
        },
        examples: #{
            // both shares 0: the curve alone, applied to every sample at once
            at_once: #{ samples: [0.01, 0.1, 1.0, 10.0], threshold: -20.0, ratio: 2.0, attack: 0.0, release: 0.0 },
            // a ratio of 1 changes nothing
            untouched: #{ samples: [0.5, -1.0, 0.25], threshold: -40.0, ratio: 1.0, attack: 0.5, release: 0.5 },
        },
    }
}

// Silence has no level; this stands for it, below every threshold.
fn floor_db() { -200.0 }

fn level_of(x) {
    let size = x.to_float().abs();
    if size < 1e-10 { floor_db() } else { 20.0 * ln(size) / ln(10.0) }
}

// ln 2 in two parts: the first times a small whole number is exact.
fn ln2_hi() { 0.6931471803691238 }
fn ln2_lo() { 1.9082149292705877e-10 }

// The logarithm and the power are worked out here, because a computer's own differ in the last digit from
// one system to another, and every copy of this script has to give the same digits.

// The natural logarithm of x > 0: x = m · 2^e with m within √2 of 1, and ln m = 2 (z + z³/3 + z⁵/5 + …)
// for z = (m − 1) / (m + 1), to the 23rd power (what is left out is below 1e-20).
fn ln(x) {
    let m = x;
    let e = 0;
    while m > 1.4142135623730951 {
        m /= 2.0;
        e += 1;
    }
    while m < 0.7071067811865476 {
        m *= 2.0;
        e -= 1;
    }
    let z = (m - 1.0) / (m + 1.0);
    let sum = 0.0;
    for k in 0..12 {
        sum = sum * z * z + 1.0 / (23 - 2 * k);
    }
    e * ln2_hi() + (2.0 * z * sum + e * ln2_lo())
}

// The gain of so many decibels, 10^(db / 20): e^t with t = k ln 2 + r and r within half of ln 2, by the
// series of e^r to the 14th power (what is left out is below 1e-18).
fn gain_of(db) {
    let t = db / 20.0 * ln(10.0);
    let k = (t / (ln2_hi() + ln2_lo()) + 0.5).floor();
    let r = (t - k * ln2_hi()) - k * ln2_lo();
    let sum = 1.0;
    for m in 0..14 {
        sum = 1.0 + sum * r / (14 - m);
    }
    sum * 2.0 ** k.to_int()
}

fn run(input) {
    let steps = [];
    let held = 0.0;
    for (x, n) in input.samples {
        let level = level_of(x);
        let asked = if level <= input.threshold { 0.0 } else { (level - input.threshold) * (1.0 - 1.0 / input.ratio) };
        let share = if held < asked { input.attack } else { input.release };
        held = share * held + (1.0 - share) * asked;
        steps.push(#{ n: n, level: level, asked: asked, held: held, value: x * gain_of(-held) });
    }
    #{ steps: steps }
}

// Apart from the run: the level is undone by a power, what goes out above the threshold is one part in the
// ratio, and the reduction in force lies between where it was and where it was asked to go.
fn check(input, output) {
    if output.steps.len() != input.samples.len() {
        return false;
    }
    let was = 0.0;
    for (s, n) in output.steps {
        let x = input.samples[n].to_float();
        let size = x.abs();
        if s.n != n || (size >= 1e-10 && (10.0 ** (s.level / 20.0) - size).abs() > 1e-9 * size)
            || (size < 1e-10 && s.level != floor_db()) {
            return false;
        }
        let over = s.level - input.threshold;
        let left = s.level - s.asked - input.threshold;
        if (over <= 0.0 && s.asked != 0.0) || (over > 0.0 && (left * input.ratio - over).abs() > 1e-9 * (1.0 + over) * input.ratio) {
            return false;
        }
        let kept = if was < s.asked { input.attack } else { input.release };
        if (s.held - s.asked - kept * (was - s.asked)).abs() > 1e-9
            || s.held < min(was, s.asked) - 1e-9 || s.held > max(was, s.asked) + 1e-9 {
            return false;
        }
        // the ratio of the value to the sample, as a level, is the reduction
        if (s.value * 10.0 ** (s.held / 20.0) - x).abs() > 1e-9 * (size + 1e-12) {
            return false;
        }
        was = s.held;
    }
    true
}
