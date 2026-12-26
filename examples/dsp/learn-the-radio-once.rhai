// Two bare carriers that face each other across the centre look exactly like one station and its
// mirror image, and a blind correction takes them for that. The radio's mismatch, though, does not
// depend on what is received: this script learns it from the band it was given and uses it, by
// hand, on the band where the look at the samples is fooled.
//
//   just capabilities rhai examples/dsp/learn-the-radio-once.rhai \
//     --input crates/algoglyph-kernels/fixtures/dsp-iq-correction/reference.json
let learnt = dsp_iq_correction(input);

let facing = input;
facing.stations = [
  #{ offset_hz: 300000, level_dbfs: -10, deviation_hz: 0 },
  #{ offset_hz: -300000, level_dbfs: -40, deviation_hz: 0 },
];
let fooled = dsp_iq_correction(facing);
facing.given = learnt.correction;
let told = dsp_iq_correction(facing);

#{
  image_db: #{ radio: learnt.image_before_db, learnt: learnt.image_after_db, fooled: fooled.image_after_db, told: told.image_after_db },
  worth_it: told.image_after_db < fooled.image_after_db - 10,
}
