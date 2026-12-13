//! The contract's tests. Reference values come from outside the code under test: a
//! breadth-first search written here without a heap (every move costs 1, so BFS distances are
//! the optimum), counts made by hand on drawn maps, and the bound of Hart, Nilsson and Raphael
//! on which cells A* with a consistent estimate must and may process.
use super::*;
use std::collections::VecDeque;

/// A request from a drawn map: `#` wall, `S` start, `G` goal, `*` both, `.` free.
fn drawn(rows: &[&str], heuristic: Heuristic, detail: Detail) -> CompareRequest {
    let (mut start, mut goal, mut walls) = (Cell(0, 0), Cell(0, 0), Vec::new());
    for (y, row) in rows.iter().enumerate() {
        for (x, ch) in row.chars().enumerate() {
            let c = Cell(x as u32, y as u32);
            match ch {
                '#' => walls.push(c),
                'S' => start = c,
                'G' => goal = c,
                '*' => (start, goal) = (c, c),
                _ => {}
            }
        }
    }
    CompareRequest {
        contract_version: 1,
        grid: GridSpec {
            width: rows[0].len() as u32,
            height: rows.len() as u32,
            walls,
        },
        start,
        goal,
        heuristic,
        detail,
    }
}

/// BFS distances from the start, without a priority queue: the independent optimum.
fn bfs(req: &CompareRequest) -> Vec<Option<u32>> {
    let (w, h) = (req.grid.width as i64, req.grid.height as i64);
    let wall = |x: i64, y: i64| {
        req.grid
            .walls
            .iter()
            .any(|c| c.0 as i64 == x && c.1 as i64 == y)
    };
    let mut d = vec![None; (w * h) as usize];
    let mut q = VecDeque::from([(req.start.0 as i64, req.start.1 as i64)]);
    d[(req.start.1 as i64 * w + req.start.0 as i64) as usize] = Some(0);
    while let Some((x, y)) = q.pop_front() {
        let here = d[(y * w + x) as usize].unwrap();
        for (nx, ny) in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)] {
            if nx < 0 || ny < 0 || nx >= w || ny >= h || wall(nx, ny) {
                continue;
            }
            let k = (ny * w + nx) as usize;
            if d[k].is_none() {
                d[k] = Some(here + 1);
                q.push_back((nx, ny));
            }
        }
    }
    d
}

fn bfs_cost(req: &CompareRequest) -> Option<u32> {
    bfs(req)[(req.goal.1 * req.grid.width + req.goal.0) as usize]
}

/// A seeded generator of maps (a 64-bit LCG), so failures reproduce.
struct Maps(u64);
impl Maps {
    fn next(&mut self) -> u32 {
        self.0 = self
            .0
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        (self.0 >> 33) as u32
    }
    fn map(&mut self) -> CompareRequest {
        let (w, h) = (2 + self.next() % 14, 2 + self.next() % 14);
        let density = self.next() % 40;
        let mut walls = Vec::new();
        for y in 0..h {
            for x in 0..w {
                if self.next() % 100 < density {
                    walls.push(Cell(x, y));
                }
            }
        }
        let start = Cell(self.next() % w, self.next() % h);
        let goal = Cell(self.next() % w, self.next() % h);
        walls.retain(|c| *c != start && *c != goal);
        CompareRequest {
            contract_version: 1,
            grid: GridSpec {
                width: w,
                height: h,
                walls,
            },
            start,
            goal,
            heuristic: Heuristic::Manhattan,
            detail: Detail::Summary,
        }
    }
}

/// A path is legal: it starts and ends where it should, moves one edge at a time, avoids walls.
fn assert_legal(req: &CompareRequest, run: &Run) {
    let Some(cost) = run.cost else {
        assert!(run.path.is_empty());
        return;
    };
    assert_eq!(run.path.first(), Some(&req.start));
    assert_eq!(run.path.last(), Some(&req.goal));
    assert_eq!(cost as usize, run.path.len() - 1);
    for pair in run.path.windows(2) {
        let (a, b) = (pair[0], pair[1]);
        assert_eq!(
            a.0.abs_diff(b.0) + a.1.abs_diff(b.1),
            1,
            "{a:?} -> {b:?} is not one move"
        );
    }
    for c in &run.path {
        assert!(
            !req.grid.walls.contains(c),
            "the path crosses the wall {c:?}"
        );
    }
}

#[test]
fn a_drawn_map_has_the_hand_counted_optimum() {
    // Column 2 is a wall on rows 0 to 2, so the path must go down to row 3 to cross it and
    // climb back: 3 down, 5 right, 3 up, 11 moves, counted by hand.
    let req = drawn(
        &[
            "S.#..G", //
            "..#...", //
            "..#...", //
            "......", //
        ],
        Heuristic::Manhattan,
        Detail::Summary,
    );
    let r = compare(&req).unwrap();
    assert_eq!(bfs_cost(&req), Some(11));
    assert_eq!(r.dijkstra.cost, Some(11));
    assert_eq!(r.astar.cost, Some(11));
    assert_legal(&req, &r.dijkstra);
    assert_legal(&req, &r.astar);
}

#[test]
fn both_searches_are_optimal_against_bfs_on_generated_maps() {
    let mut maps = Maps(4242);
    let mut found = 0;
    for _ in 0..3000 {
        let mut req = maps.map();
        let want = bfs_cost(&req);
        for h in [Heuristic::Manhattan, Heuristic::Zero] {
            req.heuristic = h;
            let r = compare(&req).unwrap();
            assert_eq!(r.dijkstra.cost, want, "Dijkstra on {req:?}");
            assert_eq!(r.astar.cost, want, "A* ({h:?}) on {req:?}");
            assert_legal(&req, &r.dijkstra);
            assert_legal(&req, &r.astar);
        }
        found += want.is_some() as u32;
    }
    assert!(
        found > 1000 && found < 3000,
        "the maps mix reachable and unreachable goals: {found}"
    );
}

#[test]
fn processed_cells_lie_within_the_bound_bfs_gives() {
    // A consistent estimate: A* processes every cell with f* = g* + h < C*, none with f* > C*,
    // and some of those at C* (the goal among them). Dijkstra is the case h = 0.
    let mut maps = Maps(7);
    for _ in 0..2000 {
        let req = maps.map();
        let Some(c) = bfs_cost(&req) else { continue };
        let d = bfs(&req);
        let w = req.grid.width;
        let man =
            |k: usize| (k as u32 % w).abs_diff(req.goal.0) + (k as u32 / w).abs_diff(req.goal.1);
        let (mut a_lo, mut a_hi, mut d_lo, mut d_hi) = (1, 0, 1, 0);
        for (k, g) in d.iter().enumerate() {
            let Some(g) = *g else { continue };
            a_lo += (g + man(k) < c) as u32;
            a_hi += (g + man(k) <= c) as u32;
            d_lo += (g < c) as u32;
            d_hi += (g <= c) as u32;
        }
        let r = compare(&req).unwrap();
        assert!(
            (a_lo..=a_hi).contains(&r.astar.processed),
            "A* {} not in [{a_lo}, {a_hi}]",
            r.astar.processed
        );
        assert!(
            (d_lo..=d_hi).contains(&r.dijkstra.processed),
            "Dijkstra {} not in [{d_lo}, {d_hi}]",
            r.dijkstra.processed
        );
    }
}

#[test]
fn no_path_is_a_result_with_a_null_cost() {
    let req = drawn(
        &["S.#..", "..#.G", "..#.."],
        Heuristic::Manhattan,
        Detail::Summary,
    );
    let r = compare(&req).unwrap();
    for run in [&r.dijkstra, &r.astar] {
        assert_eq!(run.status, Status::NoPath);
        assert_eq!(run.cost, None);
        assert!(run.path.is_empty());
        // the queue ran dry: every reachable cell was processed, the six left of the wall
        assert_eq!(run.processed, 6);
    }
    assert!(!r.findings.both_found);
    assert_eq!(r.findings.same_cost, None);
    assert_eq!(r.findings.fewer_processed, Fewer::Equal);
    let json = serde_json::to_value(&r).unwrap();
    assert!(
        json["dijkstra"]["cost"].is_null(),
        "no path is null, never 0"
    );
}

#[test]
fn a_stale_entry_is_skipped_and_never_counted() {
    // Found by searching generated maps for a stale pop. The goal (0,0) is walled in, so the
    // search empties the queue: every reachable cell is processed exactly once, although one
    // cell is pushed twice (its g improved after its first push).
    let req = drawn(
        &["G#...", "##.#S", ".#..."],
        Heuristic::Manhattan,
        Detail::Trace,
    );
    let r = compare(&req).unwrap();
    let a = &r.astar;
    let reachable = bfs(&req).iter().filter(|d| d.is_some()).count() as u32;
    assert_eq!(reachable, 8);
    assert_eq!(a.processed, 8, "processed counts accepted pops only");
    assert_eq!(a.stale_skipped, 1);
    assert_eq!(
        a.pushed,
        a.processed + a.stale_skipped,
        "every push popped exactly once"
    );
    let trace = a.trace.as_ref().unwrap();
    let processes = trace
        .iter()
        .filter(|e| matches!(e, Event::Process { .. }))
        .count() as u32;
    let skips = trace
        .iter()
        .filter(|e| matches!(e, Event::Skip { .. }))
        .count() as u32;
    assert_eq!((processes, skips), (a.processed, a.stale_skipped));
    let mut seen = std::collections::HashSet::new();
    for e in trace {
        if let Event::Process { cell, .. } = e {
            assert!(seen.insert(*cell), "{cell:?} processed twice");
        }
    }
}

#[test]
fn h_zero_is_dijkstra_event_for_event() {
    // The same neighbour order and the same tie rule: A* with h = 0 is Dijkstra, trace and all.
    let mut maps = Maps(99);
    for _ in 0..500 {
        let mut req = maps.map();
        req.heuristic = Heuristic::Zero;
        req.detail = Detail::Trace;
        let r = compare(&req).unwrap();
        assert_eq!(r.dijkstra.trace, r.astar.trace);
        assert_eq!(r.dijkstra.path, r.astar.path);
        assert_eq!(r.findings.fewer_processed, Fewer::Equal);
    }
}

#[test]
fn ties_pop_in_push_order_and_neighbours_go_north_east_south_west() {
    // From the centre of an open 3 x 3 grid: the start, then its neighbours pushed north, east,
    // south, west, all at priority 1, and the first pushed is the first processed.
    let req = drawn(&["...", ".S.", "..G"], Heuristic::Zero, Detail::Trace);
    let r = compare(&req).unwrap();
    let t = r.dijkstra.trace.unwrap();
    let cells: Vec<(char, Cell)> = t
        .iter()
        .take(7)
        .map(|e| match e {
            Event::Open { cell, .. } => ('o', *cell),
            Event::Process { cell, .. } => ('p', *cell),
            Event::Skip { cell, .. } => ('s', *cell),
        })
        .collect();
    assert_eq!(
        cells,
        vec![
            ('o', Cell(1, 1)),
            ('p', Cell(1, 1)),
            ('o', Cell(1, 0)),
            ('o', Cell(2, 1)),
            ('o', Cell(1, 2)),
            ('o', Cell(0, 1)),
            ('p', Cell(1, 0)),
        ]
    );
}

#[test]
fn start_equal_to_goal_costs_nothing_and_processes_one_cell() {
    let req = drawn(
        &["...", ".*.", "..."],
        Heuristic::Manhattan,
        Detail::Summary,
    );
    let r = compare(&req).unwrap();
    for run in [&r.dijkstra, &r.astar] {
        assert_eq!(run.status, Status::Found);
        assert_eq!(run.cost, Some(0));
        assert_eq!(run.path, vec![Cell(1, 1)]);
        assert_eq!(run.processed, 1);
    }
}

#[test]
fn refusals_carry_stable_codes_and_fields() {
    let ok = drawn(&["S..", "..G"], Heuristic::Manhattan, Detail::Summary);
    let case = |f: &dyn Fn(&mut CompareRequest)| {
        let mut r = ok.clone();
        f(&mut r);
        compare(&r).unwrap_err()
    };
    let e = case(&|r| r.grid.width = 65);
    assert_eq!(
        (e.code, e.reason, e.field.as_deref()),
        (
            ErrorCode::LimitExceeded,
            Reason::GridTooLarge,
            Some("grid.width")
        )
    );
    let e = case(&|r| r.grid.height = 0);
    assert_eq!(
        (e.code, e.reason),
        (ErrorCode::InvalidInput, Reason::EmptyGrid)
    );
    let e = case(&|r| r.goal = Cell(3, 0));
    assert_eq!(
        (e.code, e.reason, e.field.as_deref()),
        (ErrorCode::InvalidInput, Reason::OutOfBounds, Some("goal"))
    );
    let e = case(&|r| r.grid.walls.push(Cell(0, 9)));
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::OutOfBounds, Some("grid.walls[0]"))
    );
    let e = case(&|r| r.grid.walls.push(Cell(0, 0)));
    assert_eq!(
        (e.code, e.reason),
        (ErrorCode::InvalidInput, Reason::StartOnWall)
    );
    let e = case(&|r| r.grid.walls.push(Cell(2, 1)));
    assert_eq!(e.reason, Reason::GoalOnWall);
    let e = case(&|r| r.contract_version = 2);
    assert_eq!(
        (e.code, e.reason),
        (ErrorCode::UnsupportedVersion, Reason::UnsupportedVersion)
    );
    // the textual entry point refuses what the parser cannot read, and anything past the cap
    for bad in [
        "",
        "{",
        "[]",
        r#"{"grid":{"width":3,"height":3},"start":[0,0]}"#,
        r#"{"grid":{"width":3,"height":3},"start":[-1,0],"goal":[0,0]}"#,
        r#"{"grid":{"width":3,"height":3},"start":[0,0],"goal":[0,0],"heuristic":"euclid"}"#,
        r#"{"grid":{"width":3,"height":3},"start":[0,0],"goal":[0,0],"extra":1}"#,
    ] {
        let e = handle(bad).unwrap_err();
        assert_eq!(
            (e.code, e.reason),
            (ErrorCode::InvalidInput, Reason::MalformedRequest),
            "{bad}"
        );
    }
    let huge = " ".repeat(MAX_REQUEST_BYTES + 1);
    assert_eq!(handle(&huge).unwrap_err().reason, Reason::RequestTooLarge);
    assert_eq!(Reason::RequestTooLarge.code(), ErrorCode::LimitExceeded);
}

#[test]
fn a_request_of_another_version_is_refused_as_unsupported_even_with_fields_this_one_lacks() {
    let v2 = r#"{"contract_version":2,"grid":{"width":3,"height":3,"walls":[]},"start":[0,0],"goal":[2,2],"diagonal":true}"#;
    let e = handle(v2).unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::UnsupportedVersion, Some("contract_version"))
    );
    // the same unknown field under this version is a malformed request
    let v1 = v2.replace("\"contract_version\":2", "\"contract_version\":1");
    assert_eq!(handle(&v1).unwrap_err().reason, Reason::MalformedRequest);
    // a version that is not a number is the shape's to refuse
    let text = v1.replace("\"contract_version\":1", "\"contract_version\":\"1\"");
    assert_eq!(handle(&text).unwrap_err().reason, Reason::MalformedRequest);
}

#[test]
fn bytes_are_refused_by_length_before_they_are_decoded() {
    let reason = |text: &str| {
        serde_json::from_str::<serde_json::Value>(text).unwrap()["error"]["reason"].clone()
    };
    // a cut inside a character past the cap is still a request past the cap
    let mut cut = vec![b' '; MAX_REQUEST_BYTES];
    cut.push(0xC3);
    assert_eq!(reason(&respond_bytes(&cut, cut.len())), "request_too_large");
    // the wasm ABI gives no buffer past the cap and passes the length alone
    assert_eq!(
        reason(&respond_bytes(&[], MAX_REQUEST_BYTES + 1)),
        "request_too_large"
    );
    assert_eq!(
        reason(&respond_bytes(&[0xFF, b'{'], 2)),
        "malformed_request"
    );
    let ok = with_detail("summary");
    assert_eq!(respond_bytes(ok.as_bytes(), ok.len()), respond(&ok));
}

#[test]
fn the_largest_grid_runs_and_its_trace_stays_within_the_bound() {
    let side = MAX_SIDE;
    let req = CompareRequest {
        contract_version: 1,
        grid: GridSpec {
            width: side,
            height: side,
            walls: vec![],
        },
        start: Cell(0, 0),
        goal: Cell(side - 1, side - 1),
        heuristic: Heuristic::Zero,
        detail: Detail::Trace,
    };
    let r = compare(&req).unwrap();
    let bound = max_trace_events(side * side);
    for run in [&r.dijkstra, &r.astar] {
        assert_eq!(run.cost, Some(2 * (side - 1)));
        let n = run.trace.as_ref().unwrap().len() as u64;
        assert!(n <= bound, "{n} events exceed the bound {bound}");
        assert_eq!(
            n,
            (run.pushed + run.processed + run.stale_skipped) as u64,
            "complete"
        );
    }
}

#[test]
fn defaults_fill_the_optional_fields() {
    let r = handle(r#"{"grid":{"width":2,"height":1},"start":[0,0],"goal":[1,0]}"#).unwrap();
    assert_eq!(
        (r.contract_version, r.heuristic, r.detail),
        (1, Heuristic::Manhattan, Detail::Summary)
    );
    assert!(r.dijkstra.trace.is_none(), "summary carries no trace");
}

#[test]
fn the_envelope_wraps_results_and_refusals() {
    let ok: serde_json::Value = serde_json::from_str(&respond(
        r#"{"grid":{"width":2,"height":1},"start":[0,0],"goal":[1,0]}"#,
    ))
    .unwrap();
    assert_eq!(ok["ok"], true);
    assert_eq!(ok["result"]["astar"]["cost"], 1);
    let err: serde_json::Value = serde_json::from_str(&respond("nope")).unwrap();
    assert_eq!(err["ok"], false);
    assert_eq!(err["error"]["code"], "invalid_input");
    assert_eq!(err["error"]["reason"], "malformed_request");
}

/// The reference scenario every interface runs (fixtures/pathfinding/): the web experiment's
/// default map. Its expected outputs are this build's, committed so that the wasm module, the
/// Rhai host, HTTP and MCP are each held to them; a change of the engine shows up as a diff.
const REFERENCE: &str = include_str!("../../fixtures/pathfinding/reference.json");
const SUMMARY: &str = include_str!("../../fixtures/pathfinding/reference.summary.json");
const TRACE: &str = include_str!("../../fixtures/pathfinding/reference.trace.json");

fn with_detail(detail: &str) -> String {
    let mut v: serde_json::Value = serde_json::from_str(REFERENCE).unwrap();
    v["detail"] = detail.into();
    v.to_string()
}

#[test]
fn the_reference_scenario_matches_its_committed_outputs() {
    for (detail, want) in [("summary", SUMMARY), ("trace", TRACE)] {
        let got = respond(&with_detail(detail));
        assert_eq!(
            got.trim(),
            want.trim(),
            "stale fixture for {detail}: run `just pathfinding-fixtures`"
        );
    }
    // and the outputs say what the experiment teaches on its default map, against BFS
    let req: CompareRequest = serde_json::from_str(REFERENCE).unwrap();
    let r = compare(&req).unwrap();
    assert_eq!(r.dijkstra.cost, bfs_cost(&req));
    assert_eq!(r.astar.cost, bfs_cost(&req));
    assert_eq!(
        (r.dijkstra.cost, r.dijkstra.processed, r.astar.processed),
        (Some(24), 219, 125)
    );
    assert_eq!(r.findings.fewer_processed, Fewer::Astar);
}

#[test]
#[ignore = "writes the fixtures; run with --ignored after changing the engine (just pathfinding-fixtures)"]
fn write_fixtures() {
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/pathfinding");
    std::fs::write(
        format!("{dir}/reference.summary.json"),
        respond(&with_detail("summary")) + "\n",
    )
    .unwrap();
    std::fs::write(
        format!("{dir}/reference.trace.json"),
        respond(&with_detail("trace")) + "\n",
    )
    .unwrap();
}
