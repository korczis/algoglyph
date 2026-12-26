// The noise floor, measured and then overruled: the reference band is read with its local floor,
// the script lifts that curve over one stretch it does not trust, and the band is read again
// against the script's curve. Any rule you can write here can stand in the place of the floor.
//
//   just capabilities rhai examples/dsp/a-floor-of-your-own.rhai \
//     --input crates/algoglyph-kernels/fixtures/dsp-spectrum/reference.json
let ask = input;
ask.local_floor = #{ reach: 0.5 };
let measured = dsp_spectrum(ask);

// no station is believed in the upper half of the band
let floor = measured.local_floor_db;
for k in (floor.len() / 2)..floor.len() { floor[k] += 60; }

ask.remove("local_floor");
ask.given_floor_db = floor;
let mine = dsp_spectrum(ask);

#{
    measured: measured.peaks.map(|p| p.hz),
    mine: mine.peaks.map(|p| p.hz),
    overruled: measured.peaks.len() - mine.peaks.len(),
}
