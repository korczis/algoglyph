//! # State-variable filter
//!
//! Low, middle and high pitches of a sound at once, from two integrators in a loop.
//!
//! The first integrator is driven by what is left of the sample when `low` and `damping` times `band` have been
//! taken off: that rest is `high`. The first integrator gives `band` and drives the second, which gives `low`.
//! Both sum by the rule of the trapezium, half of the step before and half of the step now, so the loop is
//! solved for `high` once a sample. `pulls` says how hard the integrators are driven: the tangent of pi times
//! the wanted frequency over the rate, 1 for a quarter of the rate. One value holds for the whole sound, or
//! there is one for each sample and the filter moves. `damping` is one over the resonance. `steps` holds the
//! three outputs, the frequency as a share of the rate, and the energy the two integrators hold afterwards.

fn example() {
    #{ samples: [4.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], pulls: [0.5], damping: 0.5 }
}

fn meta() {
    #{
        entry: "state-variable-filter",
        params: #{
            samples: #{ max_items: 4096, help: "the sound, 1 to 4096 values within ±1e6" },
            pulls: #{ max_items: 4096, help: "tan(pi · frequency / rate), 0 to 1000: one value, or one for each sample" },
            damping: #{ min: 0.0, max: 10.0, help: "one over the resonance, 0 to 10; 1.414 has no peak, 0 rings for ever" },
        },
        examples: #{
            // a constant ends up in low alone
            constant: #{ samples: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0], pulls: [1.0], damping: 1.5 },
            // the frequency jumps in every sample
            moving: #{ samples: [4.0, 0.0, 0.0, 0.0], pulls: [0.1, 2.0, 0.5, 8.0], damping: 0.25 },
        },
    }
}

// The arc tangent of a ≥ 0, operation by operation, so that every machine gives the same digits: folded at 1,
// shifted by π/6 past tan(π/12), then 23 terms of the series.
fn arctan(a) {
    let inverted = (1.0 - a).sign() < 0;
    if inverted { a = 1.0 / a; }
    let shifted = (0.2679491924311227 - a).sign() < 0;
    if shifted { a = (a * 1.7320508075688772 - 1.0) / (1.7320508075688772 + a); }
    let z = a * a;
    let p = 0.0;
    let k = 22;
    while k >= 0 {
        p = p * (-z) + 1.0 / (2 * k + 1).to_float();
        k -= 1;
    }
    let r = a * p;
    if shifted { r += 0.5235987755982989; }
    if inverted { 1.5707963267948966 - r } else { r }
}

fn run(input) {
    let first = 0.0;
    let second = 0.0;
    let damping = input.damping;
    let still = input.pulls.len() == 1;
    let steps = [];
    for (x, n) in input.samples {
        let pull = if still { input.pulls[0].to_float() } else { input.pulls[n].to_float() };
        let high = (x - (pull + damping) * first - second) / (1.0 + pull * (pull + damping));
        let band = first + pull * high;
        let low = second + pull * band;
        first = band + pull * high;
        second = low + pull * band;
        steps.push(#{ n: n, share: arctan(pull) / PI(), low: low, band: band, high: high, energy: first * first + second * second });
    }
    #{ steps: steps }
}

// Apart from the run: nothing is solved and no state is kept. The three parts must add up to the sample, each
// integrator's output must be the trapezium sum of what drove it, and the energy must change by what the input
// brings less what the damping takes.
fn check(input, output) {
    if output.steps.len() != input.samples.len() {
        return false;
    }
    let was = #{ low: 0.0, band: 0.0, high: 0.0, energy: 0.0 };
    let before = 0.0;
    let size = 0.0;
    for (s, n) in output.steps {
        let x = input.samples[n].to_float();
        let pull = if input.pulls.len() == 1 { input.pulls[0].to_float() } else { input.pulls[n].to_float() };
        size = max(size, max(x.abs(), max(s.energy.sqrt(), (pull * s.high).abs())));
        let near = 1e-9 * size * (1.0 + input.damping);
        let gained = 4.0 * pull * s.band * (x - input.damping * s.band);
        if s.n != n || (s.high + input.damping * s.band + s.low - x).abs() > near
            || (s.band - pull * s.high - was.band - before * was.high).abs() > near
            || (s.low - pull * s.band - was.low - before * was.band).abs() > near
            || (s.energy - was.energy - gained).abs() > near * size * (1.0 + pull)
            || s.share < 0.0 || s.share >= 0.5 || (tan(s.share * PI()) - pull).abs() > 1e-9 * (1.0 + pull * pull) {
            return false;
        }
        was = s;
        before = pull;
    }
    true
}
