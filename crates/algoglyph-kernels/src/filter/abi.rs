//! The One Euro capability's C ABI, on `wasm32-unknown-unknown` only, the same four calls as the
//! pathfinding capability's: JSON in, the envelope [`super::capability::respond`] returns out.
//!
//! ```text
//!   ag_euro_input(len) -> *u8     room for len bytes of request JSON (UTF-8); null past the cap,
//!                                 and ag_euro_run(len) then refuses it as request_too_large
//!   ag_euro_run(len) -> u32       run the request in the first len bytes; the envelope's length
//!   ag_euro_output() -> *u8       the envelope `{"ok":…}`, valid until the next ag_euro_run
//!   ag_euro_contract() -> u32     CONTRACT_VERSION
//! ```
use super::capability::{respond_bytes, CONTRACT_VERSION};
use crate::contract::Buffers;

thread_local! {
    static IO: Buffers = const { Buffers::new() };
}

#[no_mangle]
pub extern "C" fn ag_euro_input(len: usize) -> *mut u8 {
    IO.with(|io| io.input(len))
}

#[no_mangle]
pub extern "C" fn ag_euro_run(len: usize) -> usize {
    IO.with(|io| io.run(len, respond_bytes))
}

#[no_mangle]
pub extern "C" fn ag_euro_output() -> *const u8 {
    IO.with(|io| io.output())
}

#[no_mangle]
pub extern "C" fn ag_euro_contract() -> u32 {
    CONTRACT_VERSION
}
