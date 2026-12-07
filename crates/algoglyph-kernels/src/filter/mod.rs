//! Filters of live signals.
pub mod one_euro;

#[cfg(all(target_arch = "wasm32", feature = "one-euro-capability"))]
pub mod abi;
#[cfg(feature = "one-euro-capability")]
pub mod capability;
