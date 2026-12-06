//! Call the pathfinding kernel directly from another crate, with no server and no JSON:
//!
//!   cargo run -q -p algoglyph-runtime --example compare
//!
//! It reads the reference scenario (the web experiment's default map), runs Dijkstra and A* with
//! both estimates through the kernel's typed API, and prints what the metrics say.
use algoglyph_kernels::pathfinding::{self as pf, CompareRequest, Heuristic};

fn main() -> Result<(), pf::ContractError> {
    let mut req: CompareRequest =
        serde_json::from_str(algoglyph_runtime::pathfinding::REFERENCE).expect("the fixture is a request");
    for heuristic in [Heuristic::Manhattan, Heuristic::Zero] {
        req.heuristic = heuristic;
        let r = pf::compare(&req)?;
        println!(
            "{heuristic:?}: Dijkstra cost {:?} processed {} | A* cost {:?} processed {} | fewer: {:?}",
            r.dijkstra.cost, r.dijkstra.processed, r.astar.cost, r.astar.processed, r.findings.fewer_processed
        );
    }
    // a refusal is a typed error with a stable code, the same one every transport returns
    req.grid.width = pf::MAX_SIDE + 1;
    let e = pf::compare(&req).unwrap_err();
    println!("refused: {e}");
    Ok(())
}
