// The same recording through the One Euro filter twice, with its beta and with beta = 0, and how
// far each output strays from the first channel's input at worst: in a fast move that is the lag.
//
//   just capabilities rhai examples/one-euro/beta-against-lag.rhai \
//     --input crates/algoglyph-kernels/fixtures/one-euro/reference.json
fn worst(raw, smooth) {
    let w = 0.0;
    for k in 0..raw.len() {
        let d = (raw[k] - smooth[k]).abs();
        if d > w { w = d; }
    }
    w
}

let quick = filter_one_euro(input).channels[0];
let plain_input = input;
plain_input.beta = 0;
let plain = filter_one_euro(plain_input).channels[0];
let raw = input.channels[0];
let errors = #{ beta: worst(raw, quick), beta_zero: worst(raw, plain) };

#{
    filtered: quick,
    worst_error: errors,
    beta_follows_closer: errors.beta < errors.beta_zero,
}
