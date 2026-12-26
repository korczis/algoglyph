// One target seen by every waveform made for measuring: which of them tell its speed as well.
//
//   just capabilities rhai examples/dsp/what-a-radar-tells.rhai
let seen = #{};
for row in dsp_modulations(#{}).modulations {
    if row.answers == "echo" {
        let r = dsp_modem_echo(#{ modulation: row.id, metres: 60, speed: 14, noise_db: 0, seed: 1, show: 1 });
        seen[row.id] = #{ metres: r.metres, tells_speed: r.speed != (), apart_m: r.metres_apart };
    }
}
seen
