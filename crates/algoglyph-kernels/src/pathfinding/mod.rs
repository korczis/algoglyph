//! Dijkstra and A* on one rectangular grid: the canonical engine of the capability
//! `algoglyph.pathfinding.compare`, contract version 1.
//!
//! Every client runs the same code: the browser through the wasm32 C ABI in `abi.rs`, the
//! command line, the Rhai host, the HTTP host and the MCP server through
//! `algoglyph-runtime`, and another crate by calling [`compare`] directly. The one textual
//! entry point is [`handle`] (size cap, parse, validate, search) and [`respond`] wraps it in
//! the `{ ok, result | error }` envelope the wasm module returns.
//!
//! # The contract of version 1
//!
//! - Cells are `[x, y]`: the origin is the top-left cell, `x` counts columns to the right,
//!   `y` counts rows downwards, both from 0. A cell's index is `y * width + x`.
//! - Movement is to the four edge neighbours, tried in the order north, east, south, west;
//!   every move costs 1, so a path's cost is its number of moves.
//! - Dijkstra's priority is `g`, the cost so far. A*'s priority is `g + h`, with `h` the
//!   Manhattan distance to the goal or zero.
//! - The queue is a binary heap with lazy deletion: a cell is pushed again whenever its `g`
//!   improves. Equal priorities pop in push order (first pushed, first popped).
//! - A processed cell is a pop that is accepted: the cell was not processed before. A pop of
//!   a cell already processed is a stale entry: it is skipped and counted apart
//!   (`stale_skipped`), never as processed. The start and the goal count. The search stops
//!   when it processes the goal or when the queue is empty.
//! - A path's cost is counted from the path it returns, and no path is `cost: null`, never 0.
//! - The start may equal the goal: the cost is then 0 and one cell is processed.

use std::cmp::Reverse;
use std::collections::BinaryHeap;

use serde::{Deserialize, Serialize};

#[cfg(target_arch = "wasm32")]
pub mod abi;

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.pathfinding.compare";
/// The version of the input and output shapes and of the rules above.
pub const CONTRACT_VERSION: u32 = 1;
/// The largest side of the grid, in cells.
pub const MAX_SIDE: u32 = 64;
/// The largest request, in bytes, read before parsing.
pub const MAX_REQUEST_BYTES: usize = 1 << 20;

/// The rules of version 1 in words, for the capability's descriptor; the tests hold the code
/// to each of them.
pub const RULES: [(&str, &str); 6] = [
    ("coordinates", "[x, y] from the top-left cell: x counts columns to the right, y rows downwards, both from 0"),
    ("movement", "four edge neighbours, tried north, east, south, west; every move costs 1"),
    ("priority", "Dijkstra: g, the cost so far; A*: g + h, h Manhattan distance to the goal or 0"),
    ("tie_break", "equal priorities pop in push order (first pushed, first popped); a cell is pushed again when its g improves"),
    ("processed", "an accepted pop: the start and the goal count; a pop of a cell already processed is a stale entry, skipped and counted apart"),
    ("stop", "when the goal is processed or the queue is empty; no path is cost null, never 0; start = goal costs 0 and processes 1 cell"),
];

/// The most events one run's trace can hold on a grid of `cells` cells: each processed cell
/// pushes at most its four neighbours, plus the start's own push, and every push is popped at
/// most once (processed or skipped). A trace is therefore always complete within the limits.
pub const fn max_trace_events(cells: u32) -> u64 {
    let pushes = 1 + 4 * cells as u64;
    pushes + pushes
}

/// A cell, `[x, y]`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Cell(pub u32, pub u32);

/// The grid: its size and its impassable cells (duplicates are allowed and mean the same).
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GridSpec {
    /// Columns, 1 to 64.
    pub width: u32,
    /// Rows, 1 to 64.
    pub height: u32,
    /// Impassable cells, `[x, y]` each.
    #[serde(default)]
    pub walls: Vec<Cell>,
}

/// A*'s estimate of the distance left.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Heuristic {
    /// `|dx| + |dy|` to the goal: never more than the true distance on this grid.
    #[default]
    Manhattan,
    /// `h = 0`: A*'s priority is then `g` alone, Dijkstra's.
    Zero,
}

/// How much of each run the result carries.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Detail {
    /// Status, cost, path and counts: what automation reads.
    #[default]
    Summary,
    /// The same, plus every queue event in order, enough to replay the search.
    Trace,
}

fn default_version() -> u32 {
    CONTRACT_VERSION
}

/// The input of `algoglyph.pathfinding.compare`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct CompareRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    pub grid: GridSpec,
    pub start: Cell,
    pub goal: Cell,
    /// A*'s estimate; `manhattan` when absent.
    #[serde(default)]
    pub heuristic: Heuristic,
    /// `summary` when absent.
    #[serde(default)]
    pub detail: Detail,
}

/// Which search a run is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Algorithm {
    Dijkstra,
    Astar,
}

/// How a search ended. Not finding a path is a valid result, not an error.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Status {
    Found,
    NoPath,
}

/// One queue event of a run, in the order it happened.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Event {
    /// The cell entered the queue (it joins the frontier) with this cost so far and priority.
    Open { cell: Cell, g: u32, priority: u32 },
    /// The cell left the queue and was processed.
    Process { cell: Cell, g: u32, priority: u32 },
    /// A stale entry of an already processed cell left the queue and was skipped.
    Skip { cell: Cell, priority: u32 },
}

/// One search's result.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Run {
    pub algorithm: Algorithm,
    pub status: Status,
    /// Moves along `path`; null when there is no path.
    #[cfg_attr(feature = "schema", schemars(required))]
    pub cost: Option<u32>,
    /// The cells from the start to the goal, both included; empty when there is no path.
    pub path: Vec<Cell>,
    /// Accepted pops: cells taken from the queue and processed, the start and the goal included.
    pub processed: u32,
    /// Pops of cells already processed (stale entries), not counted as processed.
    pub stale_skipped: u32,
    /// Pushes onto the queue, the start's included.
    pub pushed: u32,
    /// Every queue event in order; present only for `detail: trace`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub trace: Option<Vec<Event>>,
}

/// Which search processed fewer cells.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Fewer {
    Dijkstra,
    Astar,
    Equal,
}

/// What follows from the two runs, read off their counts and never assumed.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Findings {
    /// Both searches found a path.
    pub both_found: bool,
    /// Both found a path of the same cost; null unless both found one.
    #[cfg_attr(feature = "schema", schemars(required))]
    pub same_cost: Option<bool>,
    /// Which processed fewer cells on this grid.
    pub fewer_processed: Fewer,
    /// Dijkstra's processed cells minus A*'s.
    pub processed_difference: i64,
}

/// The output of `algoglyph.pathfinding.compare`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct CompareResult {
    pub capability: String,
    pub contract_version: u32,
    pub heuristic: Heuristic,
    pub detail: Detail,
    pub dijkstra: Run,
    pub astar: Run,
    pub findings: Findings,
}

/// The class of a refusal: stable across versions and identical on every interface.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    /// The request is not a valid input of this contract.
    InvalidInput,
    /// The request is valid in shape but larger than the limits allow.
    LimitExceeded,
    /// The request asks for a contract version this build does not implement.
    UnsupportedVersion,
}

/// Why, within the class: also stable.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    /// Not JSON, or JSON of the wrong shape (a missing field, a negative or unknown value).
    MalformedRequest,
    /// A side of the grid is 0.
    EmptyGrid,
    /// A side of the grid is larger than `MAX_SIDE`.
    GridTooLarge,
    /// The request is larger than `MAX_REQUEST_BYTES`.
    RequestTooLarge,
    /// A cell lies outside the grid.
    OutOfBounds,
    /// The start is a wall.
    StartOnWall,
    /// The goal is a wall.
    GoalOnWall,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 8] = [
        Reason::MalformedRequest,
        Reason::EmptyGrid,
        Reason::GridTooLarge,
        Reason::RequestTooLarge,
        Reason::OutOfBounds,
        Reason::StartOnWall,
        Reason::GoalOnWall,
        Reason::UnsupportedVersion,
    ];

    /// The class a reason belongs to.
    pub fn code(self) -> ErrorCode {
        match self {
            Reason::GridTooLarge | Reason::RequestTooLarge => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal: the class, the reason, the field it concerns and a sentence for a person.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ContractError {
    pub code: ErrorCode,
    pub reason: Reason,
    /// The input field at fault, as a path such as `grid.walls[3]`; null when it is the whole.
    #[cfg_attr(feature = "schema", schemars(required))]
    pub field: Option<String>,
    pub message: String,
}

impl ContractError {
    pub fn new(reason: Reason, field: Option<&str>, message: impl Into<String>) -> Self {
        ContractError {
            code: reason.code(),
            reason,
            field: field.map(str::to_owned),
            message: message.into(),
        }
    }
}

impl std::fmt::Display for ContractError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let code = serde_json::to_value(self.code).unwrap_or_default();
        let code = code.as_str().unwrap_or("error");
        match &self.field {
            Some(field) => write!(f, "{code}: {field}: {}", self.message),
            None => write!(f, "{code}: {}", self.message),
        }
    }
}

impl std::error::Error for ContractError {}

/// A validated problem: the grid as a wall mask, with the start and goal inside it and free.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Problem {
    pub width: u32,
    pub height: u32,
    wall: Vec<bool>,
    pub start: Cell,
    pub goal: Cell,
}

impl Problem {
    /// Whether the cell `[x, y]` (inside the grid) is a wall.
    pub fn is_wall(&self, c: Cell) -> bool {
        self.wall[self.index(c)]
    }

    fn index(&self, c: Cell) -> usize {
        (c.1 * self.width + c.0) as usize
    }

    fn cell(&self, i: usize) -> Cell {
        Cell(i as u32 % self.width, i as u32 / self.width)
    }

    fn manhattan(&self, i: usize) -> u32 {
        let c = self.cell(i);
        c.0.abs_diff(self.goal.0) + c.1.abs_diff(self.goal.1)
    }

    /// The four neighbours of cell `i` in contract order (north, east, south, west), passable.
    fn neighbours(&self, i: usize) -> impl Iterator<Item = usize> + '_ {
        let Cell(x, y) = self.cell(i);
        let w = self.width as usize;
        let n = [
            (y > 0).then(|| i - w),
            (x + 1 < self.width).then(|| i + 1),
            (y + 1 < self.height).then(|| i + w),
            (x > 0).then(|| i - 1),
        ];
        n.into_iter().flatten().filter(move |&j| !self.wall[j])
    }
}

fn inside(c: Cell, width: u32, height: u32) -> bool {
    c.0 < width && c.1 < height
}

/// Check a request against the contract and the limits, and build its problem. Every client
/// passes here: a direct call from Rust as much as a request through any transport.
pub fn validate(req: &CompareRequest) -> Result<Problem, ContractError> {
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::new(
            Reason::UnsupportedVersion,
            Some("contract_version"),
            format!(
                "contract version {} is not implemented; this build implements {CONTRACT_VERSION}",
                req.contract_version
            ),
        ));
    }
    let GridSpec { width, height, walls } = &req.grid;
    let (width, height) = (*width, *height);
    if width == 0 || height == 0 {
        return Err(ContractError::new(
            Reason::EmptyGrid,
            Some(if width == 0 { "grid.width" } else { "grid.height" }),
            "a grid needs at least one row and one column",
        ));
    }
    if width > MAX_SIDE || height > MAX_SIDE {
        return Err(ContractError::new(
            Reason::GridTooLarge,
            Some(if width > MAX_SIDE { "grid.width" } else { "grid.height" }),
            format!("the grid is {width} x {height}; each side may be at most {MAX_SIDE}"),
        ));
    }
    for (name, c) in [("start", req.start), ("goal", req.goal)] {
        if !inside(c, width, height) {
            return Err(ContractError::new(
                Reason::OutOfBounds,
                Some(name),
                format!("[{}, {}] lies outside the {width} x {height} grid", c.0, c.1),
            ));
        }
    }
    let mut wall = vec![false; (width * height) as usize];
    for (k, c) in walls.iter().enumerate() {
        if !inside(*c, width, height) {
            return Err(ContractError::new(
                Reason::OutOfBounds,
                Some(&format!("grid.walls[{k}]")),
                format!("[{}, {}] lies outside the {width} x {height} grid", c.0, c.1),
            ));
        }
        wall[(c.1 * width + c.0) as usize] = true;
    }
    let p = Problem { width, height, wall, start: req.start, goal: req.goal };
    if p.is_wall(p.start) {
        return Err(ContractError::new(Reason::StartOnWall, Some("start"), "the start is a wall"));
    }
    if p.is_wall(p.goal) {
        return Err(ContractError::new(Reason::GoalOnWall, Some("goal"), "the goal is a wall"));
    }
    Ok(p)
}

/// Best-first search under the contract: Dijkstra, or A* with the given estimate.
pub fn search(p: &Problem, algorithm: Algorithm, heuristic: Heuristic, trace: bool) -> Run {
    let n = (p.width * p.height) as usize;
    let h = |i: usize| match (algorithm, heuristic) {
        (Algorithm::Astar, Heuristic::Manhattan) => p.manhattan(i),
        _ => 0,
    };
    let mut g = vec![u32::MAX; n];
    let mut parent = vec![usize::MAX; n];
    let mut done = vec![false; n];
    // (priority, push sequence, cell): the smallest priority first, then the earliest push
    let mut heap: BinaryHeap<Reverse<(u32, u32, usize)>> = BinaryHeap::new();
    let mut events = trace.then(Vec::new);
    let (start, goal) = (p.index(p.start), p.index(p.goal));
    let (mut pushed, mut processed, mut stale) = (0u32, 0u32, 0u32);
    let mut push = |heap: &mut BinaryHeap<_>, events: &mut Option<Vec<Event>>, i: usize, gi: u32| {
        let priority = gi + h(i);
        heap.push(Reverse((priority, pushed, i)));
        pushed += 1;
        if let Some(e) = events {
            e.push(Event::Open { cell: p.cell(i), g: gi, priority });
        }
    };
    g[start] = 0;
    push(&mut heap, &mut events, start, 0);
    let mut found = false;
    while let Some(Reverse((priority, _, i))) = heap.pop() {
        if done[i] {
            stale += 1;
            if let Some(e) = &mut events {
                e.push(Event::Skip { cell: p.cell(i), priority });
            }
            continue;
        }
        done[i] = true;
        processed += 1;
        if let Some(e) = &mut events {
            e.push(Event::Process { cell: p.cell(i), g: g[i], priority });
        }
        if i == goal {
            found = true;
            break;
        }
        for j in p.neighbours(i) {
            let gj = g[i] + 1;
            if !done[j] && gj < g[j] {
                g[j] = gj;
                parent[j] = i;
                push(&mut heap, &mut events, j, gj);
            }
        }
    }
    let path = if found {
        let mut out = vec![goal];
        while *out.last().unwrap() != start {
            out.push(parent[*out.last().unwrap()]);
        }
        out.reverse();
        out.into_iter().map(|i| p.cell(i)).collect()
    } else {
        Vec::new()
    };
    Run {
        algorithm,
        status: if found { Status::Found } else { Status::NoPath },
        // counted from the path itself: its moves, never the number of cells drawn
        cost: found.then(|| path.len() as u32 - 1),
        path,
        processed,
        stale_skipped: stale,
        pushed,
        trace: events,
    }
}

/// Dijkstra on a validated problem.
pub fn dijkstra(p: &Problem, trace: bool) -> Run {
    search(p, Algorithm::Dijkstra, Heuristic::Zero, trace)
}

/// A* on a validated problem.
pub fn astar(p: &Problem, heuristic: Heuristic, trace: bool) -> Run {
    search(p, Algorithm::Astar, heuristic, trace)
}

/// What the two runs say, from their own counts.
pub fn findings(d: &Run, a: &Run) -> Findings {
    let both = d.status == Status::Found && a.status == Status::Found;
    let diff = d.processed as i64 - a.processed as i64;
    Findings {
        both_found: both,
        same_cost: both.then(|| d.cost == a.cost),
        fewer_processed: match diff {
            0 => Fewer::Equal,
            x if x > 0 => Fewer::Astar,
            _ => Fewer::Dijkstra,
        },
        processed_difference: diff,
    }
}

/// Run both searches on one validated request.
pub fn compare(req: &CompareRequest) -> Result<CompareResult, ContractError> {
    let p = validate(req)?;
    let trace = req.detail == Detail::Trace;
    let d = dijkstra(&p, trace);
    let a = astar(&p, req.heuristic, trace);
    Ok(CompareResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        heuristic: req.heuristic,
        detail: req.detail,
        findings: findings(&d, &a),
        dijkstra: d,
        astar: a,
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<CompareResult, ContractError> {
    if input.len() > MAX_REQUEST_BYTES {
        return Err(too_large(input.len()));
    }
    let malformed = |e: serde_json::Error| ContractError::new(Reason::MalformedRequest, None, e.to_string());
    let value: serde_json::Value = serde_json::from_str(input).map_err(malformed)?;
    // the version is read before the shape: a request of another version may carry fields this
    // one does not know, and is refused as unsupported_version, not as malformed
    if let Some(v) = value.get("contract_version") {
        if v.as_u64() != Some(u64::from(CONTRACT_VERSION)) && v.is_number() {
            return Err(ContractError::new(
                Reason::UnsupportedVersion,
                Some("contract_version"),
                format!("contract version {v} is not implemented; this build implements {CONTRACT_VERSION}"),
            ));
        }
    }
    let req: CompareRequest = serde_json::from_value(value).map_err(malformed)?;
    compare(&req)
}

/// The refusal of a request of `len` bytes past [`MAX_REQUEST_BYTES`], whoever measured it: the
/// kernel on a string, a transport on bytes it would not decode (HTTP, the wasm ABI, the CLI).
pub fn too_large(len: usize) -> ContractError {
    ContractError::new(
        Reason::RequestTooLarge,
        None,
        format!("the request is {len} bytes; at most {MAX_REQUEST_BYTES} are read"),
    )
}

/// [`respond`] for raw bytes: past the cap refused as too large before any decoding, then
/// refused as malformed when not UTF-8, so where a transport cuts a body never changes the code.
pub fn respond_bytes(bytes: &[u8], len: usize) -> String {
    if len > MAX_REQUEST_BYTES {
        return envelope(Err(too_large(len)));
    }
    match std::str::from_utf8(bytes) {
        Ok(text) => respond(text),
        Err(e) => envelope(Err(ContractError::new(Reason::MalformedRequest, None, format!("the request is not UTF-8: {e}")))),
    }
}

/// The result envelope every in-process client can read: `{"ok":true,"result":…}` or
/// `{"ok":false,"error":…}`. The wasm module returns exactly this text.
#[derive(Serialize)]
#[serde(untagged)]
enum Envelope {
    Ok { ok: bool, result: CompareResult },
    Err { ok: bool, error: ContractError },
}

pub fn respond(input: &str) -> String {
    envelope(handle(input))
}

fn envelope(r: Result<CompareResult, ContractError>) -> String {
    let env = match r {
        Ok(result) => Envelope::Ok { ok: true, result },
        Err(error) => Envelope::Err { ok: false, error },
    };
    serde_json::to_string(&env).expect("the result types always serialise")
}

#[cfg(test)]
mod tests;
