//! Signed distance to a geofence, the same bits on every machine.
//!
//! A position is a pair of integers, degrees times 10^7. [`margin`] gives its signed distance in
//! metres to the boundary of a circle, a polygon with holes or a corridor, positive inside, and
//! turns that number into inside, outside or unknown given a hysteresis and the fix's accuracy.
//! Everything below it is here too: the trigonometry ([`trig`]), the great-circle distance
//! ([`point`]), the local planar frame and the planar primitives ([`plane`]), and the test of
//! whether a shape lies where those frames hold ([`domain`]).
//!
//! The results are bit-identical in native code and in `wasm32`, because only IEEE basic
//! operations and `sqrt` are used, in a fixed order. That lets a caller sign a decision and replay
//! it elsewhere. `fixtures/geo/reference.json` holds the bits.
//!
//! The module has no dependency, allocates nothing and exports nothing. It was first written for
//! Grand Finale (github.com/korczis/grand-finale, same author, MIT) and moved here.

pub mod domain;
pub mod margin;
pub mod plane;
pub mod point;
pub mod trig;

#[cfg(test)]
mod tests;

pub use domain::{check_circle, check_corridor, check_polygon, DomainError};
pub use margin::{circle_margin_m, classify, corridor_margin_m, polygon_margin_m, whole_m, Side};
pub use plane::{bbox_centre, open_ring, polygon_contains, segment_distance, Frame};
pub use point::{distance_m, distance_whole_m, dlon_e7, Point};
