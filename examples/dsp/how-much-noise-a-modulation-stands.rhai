// Every modulation of symbols that has a table of 16 points, at the same energy a symbol and in the
// same noise: how the points stand decides how many are read wrong.
//
//   just capabilities rhai examples/dsp/how-much-noise-a-modulation-stands.rhai
let runs = [];
for row in dsp_modulations(#{}).modulations {
    if row.answers == "symbols" && row.order == 16 && row.family != "frequency-shift" {
        let r = dsp_modem_symbols(#{ modulation: row.id, symbols: 4000, noise_db: 16, seed: 1, show: 1 });
        runs.push(#{ id: row.id, wrong: r.symbol_errors.wrong, of: r.symbol_errors.of, theory: r.expected.rate });
    }
}
runs.sort(|a, b| a.wrong - b.wrong);
#{ at_es_n0_db: 16, best_first: runs }
