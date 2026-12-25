//! algoglyph's heavy kernels. Each is written once, here; the native tests prove its
//! invariants, and the same code compiled to `wasm32-unknown-unknown` runs in the browser
//! behind the C ABI in [`wasm`] (no binding generator, the module's own memory).
//!
//! Every kernel is behind a feature of its own, and all are on by default. Another crate that
//! wants one takes it alone: with `default-features = false, features = ["one-euro"]` only the
//! filter compiles, with no dependency and no export.

#[cfg(feature = "civil")]
pub mod civil;
#[cfg(feature = "contract")]
pub mod contract;
#[cfg(feature = "components")]
pub mod components;
#[cfg(feature = "dominators")]
pub mod dominators;
#[cfg(feature = "cover")]
pub mod cover;
#[cfg(feature = "dsp")]
pub mod dsp;
#[cfg(feature = "evidence")]
pub mod evidence;
#[cfg(feature = "path-labels")]
pub mod path_labels;
#[cfg(feature = "edits")]
pub mod edits;
#[cfg(feature = "one-euro")]
pub mod filter;
#[cfg(feature = "fluids")]
pub mod fluids;
#[cfg(feature = "geo")]
pub mod geo;
#[cfg(feature = "maze")]
pub mod maze;
#[cfg(feature = "pathfinding")]
pub mod pathfinding;
#[cfg(feature = "pcg")]
pub mod pcg;
#[cfg(feature = "prototypes")]
pub mod prototypes;
#[cfg(feature = "segments")]
pub mod segments;
#[cfg(feature = "sorting")]
pub mod sorting;
#[cfg(feature = "workflow")]
pub mod workflow;

#[cfg(all(target_arch = "wasm32", feature = "sorting-abi"))]
#[path = "sorting/abi.rs"]
pub mod sorting_abi;
#[cfg(all(target_arch = "wasm32", feature = "fluids"))]
pub mod wasm;
#[cfg(feature = "waves")]
pub mod waves;
