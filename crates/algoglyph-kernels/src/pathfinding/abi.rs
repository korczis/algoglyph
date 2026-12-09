//! The pathfinding capability's C ABI, on `wasm32-unknown-unknown` only. The browser writes
//! the request's JSON into a buffer the module owns, runs it, and reads the envelope
//! [`super::respond`] returns: the same entry point, limits and refusals as every native client.
//!
//! ```text
//!   ag_path_input(len) -> *u8     room for len bytes of request JSON (UTF-8); null past the cap,
//!                                 and ag_path_run(len) then refuses it as request_too_large
//!   ag_path_run(len) -> u32       run the request in the first len bytes; the envelope's length
//!   ag_path_output() -> *u8       the envelope `{"ok":…}`, valid until the next ag_path_run
//!   ag_path_contract() -> u32     CONTRACT_VERSION
//!   ag_path_max_side() -> u32     MAX_SIDE
//! ```
use super::{respond_bytes, CONTRACT_VERSION, MAX_SIDE};
use crate::contract::Buffers;

thread_local! {
    static IO: Buffers = const { Buffers::new() };
}

#[no_mangle]
pub extern "C" fn ag_path_input(len: usize) -> *mut u8 {
    IO.with(|io| io.input(len))
}

#[no_mangle]
pub extern "C" fn ag_path_run(len: usize) -> usize {
    IO.with(|io| io.run(len, respond_bytes))
}

#[no_mangle]
pub extern "C" fn ag_path_output() -> *const u8 {
    IO.with(|io| io.output())
}

#[no_mangle]
pub extern "C" fn ag_path_contract() -> u32 {
    CONTRACT_VERSION
}

#[no_mangle]
pub extern "C" fn ag_path_max_side() -> u32 {
    MAX_SIDE
}
