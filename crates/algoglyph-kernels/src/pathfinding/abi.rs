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
use std::cell::RefCell;

use super::{respond_bytes, CONTRACT_VERSION, MAX_REQUEST_BYTES, MAX_SIDE};

thread_local! {
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<String> = const { RefCell::new(String::new()) };
}

#[no_mangle]
pub extern "C" fn ag_path_input(len: usize) -> *mut u8 {
    if len > MAX_REQUEST_BYTES {
        return std::ptr::null_mut();
    }
    INPUT.with(|b| {
        let mut b = b.borrow_mut();
        b.clear();
        b.resize(len, 0);
        b.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn ag_path_run(len: usize) -> usize {
    let out = INPUT.with(|b| {
        let b = b.borrow();
        // len past the cap was given no buffer: refused by its length, as every native client is
        respond_bytes(&b[..len.min(b.len())], len)
    });
    OUTPUT.with(|o| {
        *o.borrow_mut() = out;
        o.borrow().len()
    })
}

#[no_mangle]
pub extern "C" fn ag_path_output() -> *const u8 {
    OUTPUT.with(|o| o.borrow().as_ptr())
}

#[no_mangle]
pub extern "C" fn ag_path_contract() -> u32 {
    CONTRACT_VERSION
}

#[no_mangle]
pub extern "C" fn ag_path_max_side() -> u32 {
    MAX_SIDE
}
