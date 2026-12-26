//! # Direct digital synthesis
//!
//! A tunable sine wave from integers alone: a register of phase grows by the same word at every
//! sample and overflows once a cycle, and its top bits look the sine up in a table.
//!
//! The register has `accumulator_bits` bits, so the wave's `frequency` is
//! `tuning_word`·`sample_rate`/2^`accumulator_bits`, and one more in the word moves it by
//! `resolution`. The top `table_bits` bits are the table's address; the rest is cut off, which is
//! what puts false tones beside the wave. The table holds the sine rounded to whole numbers of
//! `output_bits` bits. The register is back at its start after `period` samples, and never drifts,
//! because nothing in it is ever rounded. `steps` holds the phase, the address and the value of
//! every sample. The sine is computed here from its series after an exact range reduction, with the
//! four arithmetic operations only, so every machine gets the same table.

fn example() {
    #{ accumulator_bits: 16, table_bits: 6, output_bits: 8, tuning_word: 3000, sample_rate: 48000.0, samples: 32 }
}

fn meta() {
    #{
        entry: "direct-digital-synthesis",
        params: #{
            accumulator_bits: #{ min: 2, max: 32, help: "the width of the phase register" },
            table_bits: #{ min: 1, max: 12, help: "how many of the register's top bits address the sine table, at most all of them" },
            output_bits: #{ min: 2, max: 16, help: "the width of a table entry, its sign included" },
            tuning_word: #{ min: 1, max: 2147483647, help: "what the register grows by at every sample, below half of its range" },
            sample_rate: #{ min: 1, max: 1000000000, help: "samples a second" },
            samples: #{ min: 1, max: 512, help: "how many samples to make" },
        },
        examples: #{
            // no bit is cut off: every phase the register takes is a table entry
            exact: #{ accumulator_bits: 8, table_bits: 8, output_bits: 12, tuning_word: 12, sample_rate: 48000.0, samples: 64 },
            // a register of 32 bits at a radio's rate: the frequency is set to a few thousandths of a hertz
            fine: #{ accumulator_bits: 32, table_bits: 10, output_bits: 14, tuning_word: 429496730, sample_rate: 10000000.0, samples: 20 },
        },
    }
}

// π/2 split for an exact reduction (Cody and Waite): the two add up to π/2 to about 2⁻¹⁰⁶.
fn half_pi_hi() { 1.5707963267948966 }
fn half_pi_lo() { 6.123233995736766e-17 }

// [sin x, cos x]: x reduced to r in [−π/4, π/4] by the nearest multiple of π/2, then the Taylor
// series of sin r and cos r to the 19th and 20th powers (the next terms are below 1e-19).
fn sin_cos(x) {
    let k = (x / half_pi_hi() + 0.5).floor();
    let r = (x - k * half_pi_hi()) - k * half_pi_lo();
    let r2 = r * r;
    let s = r;
    let term = r;
    for m in 1..10 {
        term = -term * r2 / ((2 * m) * (2 * m + 1));
        s += term;
    }
    let c = 1.0;
    term = 1.0;
    for m in 1..11 {
        term = -term * r2 / ((2 * m - 1) * (2 * m));
        c += term;
    }
    let q = k.to_int() % 4;
    if q == 0 {
        [s, c]
    } else if q == 1 {
        [c, -s]
    } else if q == 2 {
        [-s, -c]
    } else {
        [-c, s]
    }
}

// one entry of the table: the sine at this part of a cycle, in whole steps of the output
fn entry(address, table_bits, output_bits) {
    let top = 2 ** (output_bits - 1) - 1;
    let sine = sin_cos(4.0 * half_pi_hi() * address / 2 ** table_bits)[0];
    (top * sine + 0.5).floor().to_int()
}

fn run(input) {
    let range = 2 ** input.accumulator_bits;
    let rate = input.sample_rate.to_float();
    if input.table_bits > input.accumulator_bits {
        throw "the table cannot have more address bits than the register has bits";
    }
    if 2 * input.tuning_word >= range {
        throw "the tuning word must lie below half of the register's range";
    }
    let cut = 2 ** (input.accumulator_bits - input.table_bits);
    let phase = 0;
    let steps = [];
    for n in 0..input.samples {
        let address = phase / cut;
        steps.push(#{ n: n, phase: phase, address: address, value: entry(address, input.table_bits, input.output_bits) });
        phase = (phase + input.tuning_word) % range;
    }
    // the word and the range share only powers of two
    let period = range;
    let word = input.tuning_word;
    while word % 2 == 0 {
        word /= 2;
        period /= 2;
    }
    #{
        frequency: input.tuning_word * rate / range,
        resolution: rate / range,
        period: period,
        steps: steps,
    }
}

// Independent of the running register: every phase from its sample's number at once, every table
// value held against the sine by the double angle, and the period by what it must and must not do.
fn check(input, output) {
    let range = 2 ** input.accumulator_bits;
    let rate = input.sample_rate.to_float();
    let word = input.tuning_word;
    if output.steps.len() != input.samples {
        return false;
    }
    let top = 2 ** (input.output_bits - 1) - 1;
    for (step, n) in output.steps {
        if step.n != n || step.phase != n * word % range {
            return false;
        }
        // the address is the phase without its low bits
        let ahead = step.phase * 2 ** input.table_bits - step.address * range;
        let half = sin_cos(2.0 * half_pi_hi() * step.address / 2 ** input.table_bits);
        if ahead < 0 || ahead >= range || (step.value - top * 2.0 * half[0] * half[1]).abs() > 0.5 + 1e-9 {
            return false;
        }
    }
    output.period * word % range == 0
        && range % output.period == 0
        && (output.period / 2) * word % range != 0
        && (output.resolution * range - rate).abs() <= 1e-12 * rate
        && (output.frequency - output.resolution * word).abs() <= 1e-12 * output.frequency
}
