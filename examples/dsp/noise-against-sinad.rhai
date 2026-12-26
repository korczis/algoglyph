// The reference station received twice, as it is sent and with the band 30 dB noisier, and the
// receiver's own audio filter designed again: what noise takes from the tone, and what the
// filter that keeps the pilot out of the audio looks like.
//
//   just capabilities rhai examples/dsp/noise-against-sinad.rhai \
//     --input crates/algoglyph-kernels/fixtures/dsp-fm-receive/reference.json
let clean = dsp_fm_receive(input);
let noisy_input = input;
noisy_input.noise_dbfs = input.noise_dbfs + 30;
let noisy = dsp_fm_receive(noisy_input);
// 400 kS/s down to the audio: pass 15 kHz, stop where 80 kS/s folds the pilot back (61 kHz)
let filter = dsp_fir_design(#{ rate_hz: 400000, pass_hz: 15000, stop_hz: 61000, atten_db: 80, points: 2 });

#{
    sinad_db: #{ clean: clean.left.sinad_db, noisy: noisy.left.sinad_db },
    noise_costs_sinad: noisy.left.sinad_db < clean.left.sinad_db,
    station: clean.rds.ps,
    audio_filter_taps: filter.taps,
    audio_filter_stopband_db: filter.worst_stopband_db,
}
