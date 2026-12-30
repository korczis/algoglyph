//! # Moog ladder filter
//!
//! The low-pass filter of the Moog synthesizer: four equal stages in a row, with what leaves the last taken off what enters the first.
//!
//! Each stage lets its output follow its input, the faster the higher the cut-off. One after another they take 24 decibels
//! an octave off what lies above it. At the cut-off each stage turns a tone by an eighth of a circle, so after four
//! it stands on its head, and taking it off the input adds it: `resonance` says how much is fed back. At 4 a tone at
//! the cut-off keeps itself alive. The stages sum by the rule of the trapezium, and the loop is solved for
//! what enters the ladder, `fed`, once a sample, with no delay put into it. `cutoffs` holds one value for
//! the whole sound or one for each sample. `steps` holds the `pull`, which is the tangent of pi times the
//! cut-off over the rate, then `fed`, and what leaves each stage; the last is `value`.

fn example() {
    #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoffs: [6000.0], resonance: 2.0 }
}

fn meta() {
    #{
        entry: "moog-ladder-filter",
        params: #{
            samples: #{ max_items: 4096, help: "the sound, 1 to 4096 values within ±1e6" },
            sample_rate: #{ min: 1.0, max: 10000000.0, help: "samples a second, 1 to 1e7", unit: "Hz" },
            cutoffs: #{ max_items: 4096, help: "the cut-off, from 0.001 to 0.499 of the sample rate: one value, or one for each sample", unit: "Hz" },
            resonance: #{ min: 0.0, max: 4.0, help: "how much of the output is taken off the input, 0 to 4; at 4 the filter sings by itself" },
        },
        examples: #{
            // a click into a ladder on the verge of singing
            singing: #{ samples: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoffs: [6000.0], resonance: 4.0 },
            // the cut-off falls while the sound goes on
            sweep: #{ samples: [1.0, -1.0, 1.0, -1.0, 1.0, -1.0], sample_rate: 48000.0, cutoffs: [20000.0, 15000.0, 10000.0, 6000.0, 3000.0, 1000.0], resonance: 1.0 },
        },
    }
}

// The sine and the cosine, operation by operation, so that every machine gives the same digits.
fn kernel_sin(r) {
    let z = r * r;
    r + r * z * (-1.6666666666666632e-1 + z * (8.33333333332249e-3 + z * (-1.984126982985795e-4
            + z * (2.7557313707070068e-6 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10)))))
}

fn kernel_cos(r) {
    let z = r * r;
    1.0 - 0.5 * z + z * z * (4.16666666666666e-2 + z * (-1.388888888887411e-3 + z * (2.480158728947673e-5
            + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11)))))
}

// [k mod 4, r] with x = k·π/2 + r: the nearest k, half away from zero, and π/2 in two parts.
fn reduce(x) {
    let k = x * 0.6366197723675814;
    k = if k.sign() >= 0 { (k + 0.5).floor() } else { -((-k + 0.5).floor()) };
    let r = (x - k * 1.5707963267341256) - k * 6.077100506506192e-11;
    [((k.to_int() % 4) + 4) % 4, r]
}

fn sine(x) {
    let t = reduce(x);
    if t[0] == 0 { kernel_sin(t[1]) } else if t[0] == 1 { kernel_cos(t[1]) }
    else if t[0] == 2 { -kernel_sin(t[1]) } else { -kernel_cos(t[1]) }
}

fn cosine(x) {
    let t = reduce(x);
    if t[0] == 0 { kernel_cos(t[1]) } else if t[0] == 1 { -kernel_sin(t[1]) }
    else if t[0] == 2 { -kernel_cos(t[1]) } else { kernel_sin(t[1]) }
}

fn run(input) {
    if input.samples.len() == 0 {
        throw "there are no samples";
    }
    let still = input.cutoffs.len() == 1;
    if !still && input.cutoffs.len() != input.samples.len() {
        throw "cutoffs must hold one value, or one for each sample";
    }
    for f in input.cutoffs {
        if f < 0.001 * input.sample_rate || f > 0.499 * input.sample_rate {
            throw "every cut-off must lie from 0.001 to 0.499 of the sample rate";
        }
    }
    // what each stage holds
    let held = [0.0, 0.0, 0.0, 0.0];
    let steps = [];
    for (x, n) in input.samples {
        let turn = PI() * input.cutoffs[if still { 0 } else { n }] / input.sample_rate;
        let pull = sine(turn) / cosine(turn);
        // of what enters a stage this share leaves it at once; the rest comes from what it holds
        let share = pull / (1.0 + pull);
        let brings = 0.0;
        for h in held {
            brings = share * brings + h / (1.0 + pull);
        }
        let fed = (x - input.resonance * brings) / (1.0 + input.resonance * share ** 4);
        let left = [];
        let into = fed;
        for i in 0..4 {
            let half = share * (into - held[i]);
            into = held[i] + half;
            held[i] = into + half;
            left.push(into);
        }
        steps.push(#{ n: n, pull: pull, fed: fed, first: left[0], second: left[1], third: left[2], value: left[3] });
    }
    #{ steps: steps }
}

// Apart from the run: nothing is solved and nothing is held. What entered must be the sample less the resonance
// times what left, each stage must have moved by half a step of before and half a step of now, and the pull must be the
// tangent it is said to be.
fn check(input, output) {
    if output.steps.len() != input.samples.len() {
        return false;
    }
    let was = [0.0, 0.0, 0.0, 0.0, 0.0];
    let before = 0.0;
    let size = 0.0;
    for (s, n) in output.steps {
        let x = input.samples[n].to_float();
        let turn = PI() * input.cutoffs[if input.cutoffs.len() == 1 { 0 } else { n }] / input.sample_rate;
        if s.n != n || (sin(turn) - s.pull * cos(turn)).abs() > 1e-12 * (1.0 + s.pull) {
            return false;
        }
        let now = [s.fed, s.first, s.second, s.third, s.value];
        for v in now {
            size = max(size, v.abs());
        }
        size = max(size, x.abs());
        if (s.fed + input.resonance * s.value - x).abs() > 1e-9 * size {
            return false;
        }
        for i in 1..5 {
            let moved = s.pull * (now[i - 1] - now[i]) + before * (was[i - 1] - was[i]);
            // measured by the numbers of this stage, since the last ones may be far softer than the sound
            let terms = now[i].abs() + was[i].abs() + s.pull * (now[i - 1].abs() + now[i].abs()) + before * (was[i - 1].abs() + was[i].abs());
            if (now[i] - was[i] - moved).abs() > 1e-11 * terms {
                return false;
            }
        }
        was = now;
        before = s.pull;
    }
    true
}
