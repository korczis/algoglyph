//! # Matched filter
//!
//! Lays a known pulse over the signal at every place and finds the one where it fits best, in noise too.
//!
//! The pulse is known, its place and its strength are not. At every place `at` where it fits in, its samples are
//! multiplied with those of the signal and added up: the score. Noise adds up at random and mostly cancels; the
//! pulse adds up in step with itself, to its whole energy. No other filter raises a pulse further out of even
//! noise. The answer is the place whose score is largest in size, the first on a tie. The score there over the
//! energy of the pulse is its strength, `amplitude`; below zero the pulse stands upside down, which is how a
//! biphase bit says nought. `left` is the energy that remains when the pulse is taken off at that strength.
//! `steps` holds every place with its score and the best place so far.

fn example() {
    // a bit of RDS, brought down from 57 kHz: one half up and one half down, here upside down and in noise
    #{ samples: [0.4, -0.3, -1.2, -0.7, -1.4, 0.8, 1.3, 0.9, 0.2, -0.5], pulse: [1.0, 1.0, 1.0, -1.0, -1.0, -1.0] }
}

fn meta() {
    #{
        entry: "matched-filter",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 samples within ±1e6, no fewer than the pulse has" },
            pulse: #{ max_items: 64, help: "the pulse as it was sent, 1 to 64 samples within ±1e6, one of them at least 0.001 in size" },
        },
        examples: #{
            // a burst of a 433 MHz key fob after the envelope detector: the carrier is on or off
            on_off_pulse: #{ samples: [0.1, 0.3, 0.2, 1.1, 0.8, 1.3, 0.9, 0.2, 0.0, 0.3], pulse: [1.0, 1.0, 1.0, 1.0] },
            // a biphase bit with rounded halves, as the RDS filter leaves it, the right way up
            biphase_symbol: #{ samples: [0.1, 0.6, 0.9, 0.8, -0.4, -1.1, -0.6, 0.0], pulse: [0.5, 1.0, 0.5, -0.5, -1.0, -0.5] },
        },
    }
}

fn run(input) {
    let size = input.pulse.len();
    let count = input.samples.len();
    if size > count {
        throw "the pulse is longer than the signal";
    }
    let pulse = input.pulse.map(|v| v.to_float());
    let energy = 0.0;
    for p in pulse {
        energy += p * p;
    }
    if energy == 0.0 {
        throw "the pulse has no energy";
    }
    let best = 0;
    let highest = 0.0;
    let steps = [];
    for at in 0..=count - size {
        let score = 0.0;
        for (p, i) in pulse {
            score += p * input.samples[at + i];
        }
        if score.abs() > highest.abs() {
            best = at;
            highest = score;
        }
        steps.push(#{ at: at, score: score, best: best });
    }
    let amplitude = highest / energy;
    let left = 0.0;
    for (p, i) in pulse {
        let rest = input.samples[best + i] - amplitude * p;
        left += rest * rest;
    }
    #{ at: best, amplitude: amplitude, energy: energy, left: left, steps: steps }
}

// Apart from the run: no product of the pulse with the signal is added up. Taking the pulse off leaves the energy
// of both less twice the score, so every score is read off what is left. At the place found, what remains must
// have nothing in common with the pulse, or another strength would leave less.
fn check(input, output) {
    let size = input.pulse.len();
    let energy = 0.0;
    for p in input.pulse {
        energy += p.to_float() * p;
    }
    if output.steps.len() != input.samples.len() - size + 1 || (output.energy - energy).abs() > 1e-9 * energy {
        return false;
    }
    let best = 0;
    for (s, n) in output.steps {
        let here = 0.0;
        for i in 0..size {
            here += input.samples[n + i].to_float() * input.samples[n + i];
        }
        // the pulse as loud as the signal, so that no digits are lost between the two
        let loud = if here > 0.0 { sqrt(here / energy) } else { 1.0 };
        let apart = 0.0;
        for i in 0..size {
            let gap = input.samples[n + i] - loud * input.pulse[i];
            apart += gap * gap;
        }
        if s.at != n || (2.0 * loud * s.score - (here + loud * loud * energy - apart)).abs() > 1e-9 * (here + loud * loud * energy) {
            return false;
        }
        if s.score.abs() > output.steps[best].score.abs() {
            best = n;
        }
        if s.best != best {
            return false;
        }
    }
    let left = 0.0;
    let common = 0.0;
    let whole = 0.0;
    for i in 0..size {
        let v = input.samples[best + i].to_float();
        let rest = v - output.amplitude * input.pulse[i];
        left += rest * rest;
        common += rest * input.pulse[i];
        whole += v * v;
    }
    output.at == best && common.abs() <= 1e-9 * sqrt(whole * energy) && (output.left - left).abs() <= 1e-12 * sqrt(whole * left) + 1e-24 * whole
}
