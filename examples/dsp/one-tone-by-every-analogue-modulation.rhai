// The same tone sent by every modulation that carries audio, through the same noise: wide FM buys a
// cleaner tone with its width, and an amplitude modulation gives back what the channel left.
//
//   just capabilities rhai examples/dsp/one-tone-by-every-analogue-modulation.rhai
let heard = #{};
for row in dsp_modulations(#{}).modulations {
    if row.answers == "audio" {
        heard[row.id] = dsp_modem_audio(#{ modulation: row.id, tone_hz: 1000, noise_db: 25, seed: 1, show: 1 }).heard.sinad_db;
    }
}
heard
