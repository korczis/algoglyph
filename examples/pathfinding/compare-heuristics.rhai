// Run one map with A*'s Manhattan estimate and with h = 0, and say what changed.
//
//   just capabilities rhai examples/pathfinding/compare-heuristics.rhai \
//     --input crates/algoglyph-kernels/fixtures/pathfinding/reference.json
//
// `input` is the request read from --input; pathfinding_compare() is the capability
// algoglyph.pathfinding.compare, registered by the host from the runtime's registry.
let request = input;

request.heuristic = "manhattan";
let m = pathfinding_compare(request);

request.heuristic = "zero";
let z = pathfinding_compare(request);

#{
    capability: m.capability,
    contract_version: m.contract_version,
    same_cost: m.astar.cost == z.astar.cost,
    cost: m.astar.cost,
    manhattan: #{ processed: m.astar.processed, status: m.astar.status },
    zero: #{ processed: z.astar.processed, status: z.astar.status },
    // h = 0 is Dijkstra's priority, so A* at h = 0 processes what Dijkstra does
    zero_matches_dijkstra: z.astar.processed == z.dijkstra.processed,
    cells_saved_by_manhattan: z.astar.processed - m.astar.processed,
}
