//! # Schroeder reverberator
//!
//! A hall made of delay lines: combs side by side make the tail, allpass filters in a row fill it in.
//!
//! Each comb adds to the sample its own value of `delay` samples ago, times a gain. The gain is `decay` to the
//! power of the delay, so that all combs lose the same share in every sample and die away together, however
//! long they are. `ring` is the mean of the combs. It goes through the allpass filters one after another: each
//! turns every echo into a row of echoes with the same energy. `value` is what comes out in the end, the hall,
//! to be mixed with the dry sound to taste. `gains` holds the gain of every comb, `tail` the number of samples
//! after which the echoes have a thousandth of their strength, 60 dB less.

fn example() {
    #{ samples: [16.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], combs: [3, 4], allpasses: [1], decay: 0.8, gain: 0.5 }
}

fn meta() {
    #{
        entry: "schroeder-reverb",
        params: #{
            samples: #{ max_items: 4096, help: "the dry sound, 1 to 4096 values within ±1e6" },
            combs: #{ max_items: 8, help: "the delays of the combs in samples, 1 to 8 whole numbers from 1 to 2048" },
            allpasses: #{ max_items: 4, help: "the delays of the allpass filters, none to 4 whole numbers from 1 to 2048" },
            decay: #{ min: 0.0, max: 0.99999, help: "what is left of an echo after one sample, 0 to 0.99999" },
            gain: #{ min: -0.99, max: 0.99, help: "the gain of the allpass filters, -0.99 to 0.99" },
        },
        examples: #{
            // the combs alone: one can count which of them sounds when
            combs_alone: #{ samples: [6.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], combs: [2, 3], allpasses: [], decay: 0.9, gain: 0.0 },
            // four combs and two allpass filters, as Schroeder drew it
            classic: #{ samples: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], combs: [5, 6, 7, 9], allpasses: [3, 1], decay: 0.95, gain: 0.7 },
        },
    }
}

fn empty(delay) {
    let line = [];
    line.pad(delay, 0.0);
    line
}

fn run(input) {
    let decay = input.decay.to_float();
    let gains = input.combs.map(|d| decay ** d);
    let rings = input.combs.map(|d| empty(d));
    let lines = input.allpasses.map(|d| empty(d));
    let count = input.combs.len();
    let steps = [];
    for (x, n) in input.samples {
        let sum = 0.0;
        for (delay, i) in input.combs {
            let place = n % delay;
            let y = x + gains[i] * rings[i][place];
            rings[i][place] = y;
            sum += y;
        }
        let ring = sum / count;
        let value = ring;
        for (delay, i) in input.allpasses {
            let place = n % delay;
            let end = lines[i][place];
            let fed = value + input.gain * end;
            lines[i][place] = fed;
            value = end - input.gain * fed;
        }
        steps.push(#{ n: n, ring: ring, value: value });
    }
    let thousandth = 0.001;
    let tail = if decay > 0.0 { thousandth.ln() / decay.ln() } else { 0.0 };
    #{ steps: steps, gains: gains, tail: tail }
}

// Apart from the run: filter by filter over the whole signal instead of sample by sample, and with no line; each
// filter's output is its recursion on the signals themselves.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count || output.gains.len() != input.combs.len() {
        return false;
    }
    let sum = empty(count);
    let loudest = 0.0;
    for (delay, i) in input.combs {
        let gain = output.gains[i];
        // the gain taken apart again: `delay` samples of `decay`. Its logarithm is compared, for `<` on two tiny
        // fractions allows a tolerance larger than they are; past the smallest fraction there is the gain is nothing
        let fall = if input.decay > 0.0 { delay * input.decay.to_float().ln() } else { -1000.0 };
        let found = gain.to_float().ln();
        if !((found - fall).abs() <= 1e-9 * (1.0 + fall.abs()) || (fall < -690.0 && gain.abs() < 1e-10)) {
            return false;
        }
        let y = [];
        for (x, n) in input.samples {
            let v = if n < delay { x.to_float() } else { x + gain * y[n - delay] };
            y.push(v);
            sum[n] += v / input.combs.len();
            loudest = max(loudest, v.abs());
        }
    }
    let now = sum;
    for (s, n) in output.steps {
        if s.n != n || (s.ring - now[n]).abs() > 1e-9 * loudest {
            return false;
        }
    }
    for delay in input.allpasses {
        let y = [];
        for (x, n) in now {
            let v = if n < delay { -input.gain * x } else { now[n - delay] - input.gain * x + input.gain * y[n - delay] };
            y.push(v);
            loudest = max(loudest, v.abs());
        }
        now = y;
    }
    for (s, n) in output.steps {
        if (s.value - now[n]).abs() > 1e-8 * loudest {
            return false;
        }
    }
    if input.decay == 0.0 {
        return output.tail == 0.0;
    }
    (output.tail * input.decay.to_float().ln() - 0.001.ln()).abs() < 1e-9
}
