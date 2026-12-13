//! `algoglyph.maze.generate`, contract version 1: one seeded maze, its solution, and the maze in
//! one of four forms, as JSON. The carving is [`Maze`]'s; this module holds the request's shape,
//! its limits and its refusals.
use base64::Engine;
use serde::{Deserialize, Serialize};

use super::{render, Algorithm, Maze};
use crate::contract::{self, Refusal};
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.maze.generate";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The most cells on one side.
pub const MAX_SIDE: u32 = 1000;
/// The most cells of a maze a transport may ask for.
pub const MAX_CELLS: u32 = 65_536;
/// The most cells of a maze a native caller may ask for ([`generate_within`]): maze-rs's largest
/// benchmark, 1000 by 1000.
pub const MAX_NATIVE_CELLS: u32 = 1_000_000;
/// The most pixels of a PNG.
pub const MAX_PIXELS: u64 = 1 << 25;
/// The largest seed: every integer up to it is exact in a JSON number.
pub const MAX_SEED: u64 = (1 << 53) - 1;

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 7] = [
    ("maze", "a spanning tree of the grid: cells - 1 passages, one route between any two cells"),
    ("coordinates", "[x, y], x to the right and y downwards from 0; a cell's index is y * width + x"),
    ("binary", "each cell opens right or down by a coin; the last column only down, the last row only right"),
    ("sidewinder", "each row is cut into runs by a coin, each run opens down from one random cell; the last row is one run"),
    ("aldous-broder", "a random walk opens a passage into every cell it enters for the first time"),
    ("wilson", "loop-erased random walks from random cells outside the maze until each meets it"),
    ("randomness", "SplitMix64 from the seed; the same request gives the same maze on every target"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}
fn five() -> u32 {
    5
}
fn default_algorithm() -> Algorithm {
    Algorithm::AldousBroder
}
fn default_cell_size() -> u32 {
    80
}
fn default_wall_size() -> u32 {
    20
}
fn white() -> String {
    "#fff".into()
}
fn black() -> String {
    "#000".into()
}

/// The form the maze is answered in.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "kebab-case")]
pub enum Format {
    /// Text, `+---+` art.
    #[default]
    Ascii,
    /// Passages per cell, the order they were carved in, distances and the route.
    Cells,
    /// Every passage both ways as coordinate pairs.
    Links,
    /// A picture of two colours, base64.
    Png,
}

/// The input of `algoglyph.maze.generate`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct MazeRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// Cells across, 1 to 1000; 5 when absent.
    #[serde(default = "five")]
    pub width: u32,
    /// Cells down, 1 to 1000; 5 when absent.
    #[serde(default = "five")]
    pub height: u32,
    /// aldous-broder when absent.
    #[serde(default = "default_algorithm")]
    pub algorithm: Algorithm,
    /// 0 when absent.
    #[serde(default)]
    pub seed: u64,
    /// Where distances are measured from; [0, 0] when absent.
    #[serde(default)]
    pub start: [u32; 2],
    /// Where the solution ends; the last cell when absent.
    #[serde(default)]
    pub goal: Option<[u32; 2]>,
    /// ascii when absent.
    #[serde(default)]
    pub format: Format,
    /// Mark the solution in the text (ascii only).
    #[serde(default)]
    pub solution: bool,
    /// Pixels of a cell's side (png only); 80 when absent.
    #[serde(default = "default_cell_size")]
    pub cell_size: u32,
    /// Pixels of a wall's thickness (png only); 20 when absent.
    #[serde(default = "default_wall_size")]
    pub wall_size: u32,
    /// Any CSS colour (png only); #fff when absent.
    #[serde(default = "white")]
    pub color_cell: String,
    /// Any CSS colour (png only); #000 when absent.
    #[serde(default = "black")]
    pub color_wall: String,
}

impl Default for MazeRequest {
    fn default() -> Self {
        serde_json::from_str("{}").expect("every field has a default")
    }
}

/// The maze in the form asked for.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(tag = "format", rename_all = "kebab-case")]
pub enum Output {
    Ascii {
        text: String,
    },
    Cells {
        /// Per cell: 1 a passage right, 2 a passage down, 3 both.
        open: Vec<u8>,
        /// The passages in the order they were carved, as two cell indices.
        carved: Vec<[u32; 2]>,
        /// Steps from the start, per cell.
        distance: Vec<u32>,
        /// The cell indices from the start to the goal, both included.
        route: Vec<u32>,
    },
    Links {
        x: u32,
        y: u32,
        links: Vec<[[u32; 2]; 2]>,
    },
    Png {
        width: u32,
        height: u32,
        base64: String,
    },
}

/// The output of `algoglyph.maze.generate`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MazeResult {
    pub capability: String,
    pub contract_version: u32,
    pub width: u32,
    pub height: u32,
    pub algorithm: Algorithm,
    pub seed: u64,
    /// Always the cells minus one.
    pub passages: u32,
    /// Cells with one passage.
    pub dead_ends: u32,
    /// Steps the generator's random walks took; 0 for binary and sidewinder.
    pub walk_steps: u64,
    /// Steps from the start to the goal along the only route.
    pub solution_steps: u32,
    pub output: Output,
}

/// Why a request is refused: stable, like its class.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    /// Not JSON, or JSON of the wrong shape.
    MalformedRequest,
    /// The request is larger than `MAX_REQUEST_BYTES`.
    RequestTooLarge,
    /// A side of 0 cells.
    EmptyMaze,
    /// A side longer than `MAX_SIDE`, or more than `MAX_CELLS` cells.
    MazeTooLarge,
    /// The seed is larger than `MAX_SEED`.
    InvalidSeed,
    /// The start or the goal lies outside the maze.
    CellOutside,
    /// A cell or wall of 0 pixels.
    InvalidSize,
    /// More than `MAX_PIXELS` pixels.
    PictureTooLarge,
    /// Not a CSS colour.
    InvalidColor,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 10] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::EmptyMaze,
        Reason::MazeTooLarge,
        Reason::InvalidSeed,
        Reason::CellOutside,
        Reason::InvalidSize,
        Reason::PictureTooLarge,
        Reason::InvalidColor,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::MazeTooLarge | Reason::PictureTooLarge => {
                ErrorCode::LimitExceeded
            }
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

fn refuse<T>(reason: Reason, field: &str, message: String) -> Result<T, ContractError> {
    Err(ContractError::new(reason, Some(field), message))
}

/// Check a request against the contract, with at most `max_cells` cells. The sizes and colours of
/// a picture are read only when one is asked for; the style is returned then.
fn validate(req: &MazeRequest, max_cells: u32) -> Result<Option<render::Style>, ContractError> {
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(
            req.contract_version,
            CONTRACT_VERSION,
        ));
    }
    for (field, n) in [("width", req.width), ("height", req.height)] {
        if n == 0 {
            return refuse(
                Reason::EmptyMaze,
                field,
                "a maze has at least one cell".into(),
            );
        }
        if n > MAX_SIDE {
            return refuse(
                Reason::MazeTooLarge,
                field,
                format!("{n} cells; at most {MAX_SIDE} on a side"),
            );
        }
    }
    if req.width * req.height > max_cells {
        let message = format!("{} cells; at most {max_cells}", req.width * req.height);
        return refuse(Reason::MazeTooLarge, "width", message);
    }
    if req.seed > MAX_SEED {
        return refuse(
            Reason::InvalidSeed,
            "seed",
            format!("{} is larger than {MAX_SEED}", req.seed),
        );
    }
    for (field, at) in [("start", Some(req.start)), ("goal", req.goal)] {
        if let Some([x, y]) = at.filter(|[x, y]| *x >= req.width || *y >= req.height) {
            return refuse(
                Reason::CellOutside,
                field,
                format!(
                    "[{x}, {y}] is outside {} by {} cells",
                    req.width, req.height
                ),
            );
        }
    }
    if req.format != Format::Png {
        return Ok(None);
    }
    for (field, n) in [("cell_size", req.cell_size), ("wall_size", req.wall_size)] {
        if n == 0 {
            return refuse(Reason::InvalidSize, field, "at least one pixel".into());
        }
    }
    let (w, h) = render::size(
        req.width as usize,
        req.height as usize,
        req.cell_size,
        req.wall_size,
    );
    if w.saturating_mul(h) > MAX_PIXELS {
        return refuse(
            Reason::PictureTooLarge,
            "cell_size",
            format!("{w} by {h} pixels; at most {MAX_PIXELS} in all"),
        );
    }
    let color = |field: &str, text: &str| match csscolorparser::parse(text) {
        Ok(c) => {
            let [r, g, b, _] = c.to_rgba8();
            Ok([r, g, b])
        }
        Err(e) => refuse(Reason::InvalidColor, field, e.to_string()),
    };
    Ok(Some(render::Style {
        cell: req.cell_size,
        wall: req.wall_size,
        cell_rgb: color("color_cell", &req.color_cell)?,
        wall_rgb: color("color_wall", &req.color_wall)?,
    }))
}

/// Carve one maze within the limits of every transport.
pub fn generate(req: &MazeRequest) -> Result<MazeResult, ContractError> {
    generate_within(req, MAX_CELLS)
}

/// [`generate`] for a native caller that takes the answer in process, up to `max_cells` cells.
pub fn generate_within(req: &MazeRequest, max_cells: u32) -> Result<MazeResult, ContractError> {
    let style = validate(req, max_cells)?;
    let (w, h) = (req.width as usize, req.height as usize);
    let m = Maze::generate(w, h, req.algorithm, req.seed);
    let at = |[x, y]: [u32; 2]| y as usize * w + x as usize;
    let distance = m.distances(at(req.start));
    let route = m.route(&distance, req.goal.map_or(m.cells() - 1, at));
    let (passages, dead_ends, walk_steps) =
        (m.carved.len() as u32, m.dead_ends() as u32, m.walk_steps);
    let solution_steps = route.len() as u32 - 1;
    let output = match (req.format, style) {
        (Format::Png, Some(style)) => {
            let (width, height) = render::size(w, h, style.cell, style.wall);
            Output::Png {
                width: width as u32,
                height: height as u32,
                base64: base64::engine::general_purpose::STANDARD.encode(render::png(&m, &style)),
            }
        }
        (Format::Links, _) => Output::Links {
            x: req.width,
            y: req.height,
            links: render::links(&m),
        },
        (Format::Cells, _) => Output::Cells {
            route: route.iter().map(|&c| c as u32).collect(),
            open: m.open,
            carved: m.carved,
            distance,
        },
        _ => Output::Ascii {
            text: render::ascii(&m, if req.solution { &route } else { &[] }),
        },
    };
    Ok(MazeResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        width: req.width,
        height: req.height,
        algorithm: req.algorithm,
        seed: req.seed,
        passages,
        dead_ends,
        walk_steps,
        solution_steps,
        output,
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<MazeResult, ContractError> {
    generate(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope the wasm module returns.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

/// [`respond`] for raw bytes ([`contract::respond_bytes`]).
pub fn respond_bytes(bytes: &[u8], len: usize) -> String {
    contract::respond_bytes(bytes, len, handle)
}
