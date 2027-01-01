//! # Digital phase-locked loop
//!
//! An oscillator that locks itself to a tone: it compares its own phase with every sample's, turns
//! by a part of the difference, and changes its frequency by a smaller part.
//!
//! The sample (`i`, `q`) is turned back by the oscillator's phase, and the angle left is the error,
//! in turns from −1/2 to 1/2. The oscillator then moves on by its frequency plus `kp` times the
//! error, and the frequency itself grows by `ki` times the error. The first correction removes a
//! phase error, the second a frequency error: a tone of steady frequency ends with no error at all.
//! The loop is stable for `ki` above 0, `kp` below 2 and 2·`kp` + `ki` below 4; `damping` =
//! `kp`/(2·√`ki`) says whether it swings on its way there: it does below 1 − √`ki`/2. `frequency` is what it has found, in
//! Hz, and `settled` how many of the last samples had an error within a hundredth of a turn.
//! `steps` holds phase, error and frequency at every sample, before its correction. A sample of
//! no length has no angle and corrects nothing.

fn example() {
    #{
        i: [0.0, -0.8, -0.96, -0.352, 0.5376, 0.99712, 0.658944, -0.2063872, -0.90660864, -0.881543168],
        q: [1.0, 0.6, -0.28, -0.936, -0.8432, -0.07584, 0.752192, 0.9784704, 0.42197248, -0.472103424],
        sample_rate: 8000.0, kp: 0.7, ki: 0.25, start: 0.0,
    }
}

fn meta() {
    #{
        entry: "digital-pll",
        params: #{
            i: #{ max_items: 512, help: "the in-phase part of every sample, 1 to 512 values within ±1e6" },
            q: #{ max_items: 512, help: "the quadrature part, one value for every in-phase one" },
            sample_rate: #{ min: 1, max: 1000000000, help: "samples a second" },
            kp: #{ min: 0.001, max: 1.999, step: 0.001, help: "how much of the error the phase takes at once" },
            ki: #{ min: 0.000001, max: 3.999, step: 0.001, help: "how much of the error the frequency takes" },
            start: #{ min: -500000000, max: 500000000, help: "the oscillator's frequency at the start, in Hz, within half the sample rate" },
        },
        examples: #{
            // both gains 1: a quarter of a turn a sample is found in two samples
            deadbeat: #{ i: [1.0, 0.0, -1.0, 0.0, 1.0, 0.0], q: [0.0, 1.0, 0.0, -1.0, 0.0, 1.0], sample_rate: 8000.0, kp: 1.0, ki: 1.0, start: 0.0 },
            // the tone drops out for three samples: the loop runs on at the frequency it had
            dropout: #{ i: [1.0, 0.0, -1.0, 0.0, 0.0, 0.0, -1.0, 0.0], q: [0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, -1.0], sample_rate: 8000.0, kp: 1.0, ki: 1.0, start: 0.0 },
        },
    }
}

fn half_pi() { 1.5707963267948966 }

// [sin, cos] of a phase in turns: the nearest quarter taken off exactly, then the Taylor series of
// what is left, at most an eighth of a turn, to the 19th and 20th powers.
fn sin_cos(turns) {
    let k = (turns * 4.0 + 0.5).floor();
    let r = (turns * 4.0 - k) * half_pi();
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
    let q = ((k.to_int() % 4) + 4) % 4;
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

// The angle of (x, y) in turns, above −1/2 and up to 1/2: the smaller part over the larger, its
// angle halved twice by tan(a/2) = t/(1 + √(1 + t²)), then the series of the arctangent.
fn angle(x, y) {
    let wide = (x.abs() - y.abs()).sign() >= 0;
    let t = if wide { y.abs() / x.abs() } else { x.abs() / y.abs() };
    t = t / (1.0 + (1.0 + t * t).sqrt());
    t = t / (1.0 + (1.0 + t * t).sqrt());
    let t2 = t * t;
    let sum = 0.0;
    let power = t;
    for m in 0..14 {
        sum += power / (2 * m + 1);
        power = -power * t2;
    }
    let a = sum / half_pi();
    if !wide {
        a = 0.25 - a;
    }
    if x.sign() < 0 {
        a = 0.5 - a;
    }
    if y.sign() < 0 { -a } else { a }
}

fn run(input) {
    if input.i.len() == 0 || input.i.len() != input.q.len() {
        throw "every sample needs its in-phase and its quadrature part";
    }
    let kp = input.kp.to_float();
    let ki = input.ki.to_float();
    if kp <= 0.0 || kp >= 2.0 || ki <= 0.0 || 2.0 * kp + ki >= 4.0 {
        throw "the loop is unstable with these gains";
    }
    let rate = input.sample_rate.to_float();
    if input.start.to_float().abs() > rate / 2.0 {
        throw "the start must lie within half of the sample rate";
    }
    let frequency = input.start / rate;
    let phase = 0.0;
    let settled = 0;
    let steps = [];
    for n in 0..input.i.len() {
        let re = input.i[n].to_float();
        let im = input.q[n].to_float();
        let error = 0.0;
        // the sign is exact, where `!=` takes a sample weaker than about 2e-16 for none
        if re.sign() != 0 || im.sign() != 0 {
            let o = sin_cos(phase);
            error = angle(re * o[1] + im * o[0], im * o[1] - re * o[0]);
        }
        steps.push(#{ n: n, phase: phase, error: error, frequency: frequency * rate });
        settled = if error.abs() <= 0.01 { settled + 1 } else { 0 };
        frequency += ki * error;
        phase += frequency + kp * error;
        phase -= (phase + 0.5).floor();
    }
    #{
        frequency: frequency * rate,
        damping: kp / (2.0 * ki.sqrt()),
        settled: settled,
        steps: steps,
    }
}

// Apart from the loop's own bookkeeping: every error by laying the oscillator, turned on by it, along
// the sample; every frequency and phase from the sum of the errors before it.
fn check(input, output) {
    let steps = output.steps;
    let rate = input.sample_rate.to_float();
    if steps.len() != input.i.len() {
        return false;
    }
    let start = input.start / rate;
    let errors = 0.0;
    let phase = 0.0;
    let calm = 0;
    for (step, n) in steps {
        let frequency = start + input.ki * errors;
        let off = step.phase - phase;
        let size = 1.0 + frequency.abs() + errors.abs();
        if step.n != n || step.error.abs() > 0.5
            || (step.frequency / rate - frequency).abs() > 1e-12 * size
            || (off - (off + 0.5).floor()).abs() > 1e-9 * size
            || step.phase.abs() > 0.5 {
            return false;
        }
        let re = input.i[n].to_float();
        let im = input.q[n].to_float();
        let length = (re * re + im * im).sqrt();
        // half a turn either way is the same angle and not the same error: the sample says which side
        let at = sin_cos(step.phase);
        let straight = angle(re * at[1] + im * at[0], im * at[1] - re * at[0]);
        if length.sign() != 0 && step.error.abs() > 0.25 && (straight < 0.0) != (step.error < 0.0) {
            return false;
        }
        let o = sin_cos(step.phase + step.error);
        if length.sign() == 0 {
            if step.error != 0.0 {
                return false;
            }
        } else if ((im * o[1] - re * o[0]).abs() - 1e-12 * length).sign() > 0 || (re * o[1] + im * o[0]).sign() < 0 {
            return false;
        }
        calm = if step.error.abs() <= 0.01 { calm + 1 } else { 0 };
        errors += step.error;
        phase = step.phase + start + input.ki * errors + input.kp * step.error;
    }
    let last = start + input.ki * errors;
    output.settled == calm
        && (output.frequency / rate - last).abs() <= 1e-12 * (1.0 + last.abs() + errors.abs())
        && output.damping > 0.0
        && (output.damping * output.damping * 4.0 * input.ki - input.kp * input.kp).abs() <= 1e-12 * input.kp * input.kp
}
