// The four generators on one 32 by 32 grid: how long the route from corner to corner is, how many
// dead ends stand beside it, and what the two uniform generators walk to carve it.
//   just capabilities rhai examples/maze/compare-generators.rhai
let out = #{};
for algorithm in ["binary", "sidewinder", "aldous-broder", "wilson"] {
    let m = maze_generate(#{ width: 32, height: 32, algorithm: algorithm, seed: 7 });
    out[algorithm] = #{ solution_steps: m.solution_steps, dead_ends: m.dead_ends, walk_steps: m.walk_steps };
}
out.wilson_walks_less = out["wilson"].walk_steps < out["aldous-broder"].walk_steps;
out
