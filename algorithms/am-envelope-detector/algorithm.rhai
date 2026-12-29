//! # AM envelope detection
//!
//! The sound of an amplitude-modulated station from its IQ samples: the length of every sample is
//! the envelope, its running average is the carrier, and what is left, divided by the carrier, is
//! the message.
//!
//! The envelope is √(i² + q²). It does not change when the sample turns, so the receiver may be
//! tuned a little beside the carrier and need not know its phase. The carrier follows the envelope
//! by 1/`average` of the difference at every sample, starting at the first envelope above zero.
//! `audio` is (envelope − carrier)/carrier: a station twice as strong sounds the same, because the
//! carrier is its own volume control. `depth` = (`peak` − `valley`)/(`peak` + `valley`) reads how
//! deeply the station is modulated, as long as it is not over-modulated: past a depth of 1 the
//! envelope folds back at zero and the message is lost, not only distorted. `steps` holds the
//! envelope, the carrier and the audio of every sample.

fn example() {
    #{ i: [4.0, 6.0, 8.0, 6.0, 4.0, 2.0, 0.0, 2.0, 4.0], q: [3.0, 8.0, 15.0, 8.0, 3.0, 0.0, 1.0, 0.0, 3.0], average: 4 }
}

fn meta() {
    #{
        entry: "am-envelope-detector",
        params: #{
            i: #{ max_items: 512, help: "the in-phase part of every sample, 1 to 512 values within ±1e6" },
            q: #{ max_items: 512, help: "the quadrature part, one value for every in-phase one" },
            average: #{ min: 1, max: 4096, help: "over how many samples the carrier is averaged; 1 follows every sample and leaves no sound" },
        },
        examples: #{
            // a carrier alone, turning because the receiver is tuned beside it: silence
            carrier: #{ i: [5.0, 4.0, 3.0, 0.0, -3.0, -4.0, -5.0], q: [0.0, 3.0, 4.0, 5.0, 4.0, 3.0, 0.0], average: 8 },
            // nothing on the air, then a station
            arrival: #{ i: [0.0, 0.0, 3.0, 6.0, 3.0], q: [0.0, 0.0, 4.0, 8.0, 4.0], average: 2 },
        },
    }
}

// a < b, exactly: Rhai's own `<` and `==` on fractions take two for equal that lie within about 2e-16, and a
// carrier may be weaker than that.
fn less(a, b) { (a - b).sign() < 0 }

fn run(input) {
    if input.i.len() == 0 || input.i.len() != input.q.len() {
        throw "every sample needs its in-phase and its quadrature part";
    }
    // the step to the envelope, written as a mean: nothing is taken away, so a sudden silence costs no digits
    let part = 1.0 / input.average;
    let keep = 1.0 - part;
    let carrier = 0.0;
    let peak = 0.0;
    let valley = 1.0 / 0.0;
    let steps = [];
    for n in 0..input.i.len() {
        let re = input.i[n].to_float();
        let im = input.q[n].to_float();
        let envelope = (re * re + im * im).sqrt();
        if !less(0.0, carrier) {
            carrier = envelope;
        }
        carrier = keep * carrier + part * envelope;
        let audio = if less(0.0, carrier) { (envelope - carrier) / carrier } else { 0.0 };
        steps.push(#{ n: n, envelope: envelope, carrier: carrier, audio: audio });
        peak = max(peak, envelope);
        valley = min(valley, envelope);
    }
    #{
        carrier: carrier,
        peak: peak,
        valley: valley,
        depth: if less(0.0, peak) { (peak - valley) / (peak + valley) } else { 0.0 },
        steps: steps,
    }
}

// Every envelope by its square, every carrier by its own step from the one before, and all of them
// together by what has been left over so far, whose sum is average − 1 times the way the carrier has come.
// What a step is off by is held against its own numbers, not against the loudest sample.
fn check(input, output) {
    let steps = output.steps;
    if steps.len() != input.i.len() {
        return false;
    }
    let loudest = 0.0;
    let quietest = steps[0].envelope;
    for step in steps {
        loudest = max(loudest, step.envelope);
        quietest = min(quietest, step.envelope);
    }
    let slack = 1e-12 * loudest;
    let start = 0.0;
    let left = 0.0;
    let before = 0.0;
    for (step, n) in steps {
        let square = input.i[n].to_float() * input.i[n] + input.q[n].to_float() * input.q[n];
        if step.n != n || less(step.envelope, 0.0) || less(1e-12 * square, (step.envelope * step.envelope - square).abs()) {
            return false;
        }
        if !less(0.0, start) {
            start = step.envelope;
        }
        let from = if !less(0.0, before) { step.envelope } else { before };
        let wanted = (from * (input.average - 1) + step.envelope) / input.average;
        let above = step.envelope - step.carrier;
        left += above;
        if less(input.average * slack, (left - (input.average - 1) * (step.carrier - start)).abs())
            || less(1e-12 * wanted, (step.carrier - wanted).abs())
            || less(1e-12 * max(step.carrier, step.envelope), (step.audio * step.carrier - above).abs())
            || (!less(0.0, step.carrier) && step.audio != 0.0) {
            return false;
        }
        before = step.carrier;
    }
    output.carrier == steps[steps.len() - 1].carrier
        && output.peak == loudest
        && output.valley == quietest
        && !less(slack, (output.depth * (loudest + quietest) - (loudest - quietest)).abs())
        && (less(0.0, loudest) || output.depth == 0.0)
}
