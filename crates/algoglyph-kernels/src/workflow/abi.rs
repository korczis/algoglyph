//! The workflow capabilities' C ABI, on `wasm32-unknown-unknown` only: the same four calls per
//! capability as every other one (src/core/capability.ts), under the prefixes `wfsearch`,
//! `wfinterp`, `wfplan` and `wfrun`. JSON in, the envelope of `super::respond_*` out.
//!
//! ```text
//!   ag_<prefix>_input(len) -> *u8   room for len bytes of request JSON; null past the cap
//!   ag_<prefix>_run(len) -> u32     answer the request in the first len bytes; the envelope's length
//!   ag_<prefix>_output() -> *u8     the envelope `{"ok":…}`, valid until the next run
//!   ag_<prefix>_contract() -> u32   CONTRACT_VERSION
//! ```
use super::CONTRACT_VERSION;
use crate::contract::Buffers;

macro_rules! capability_abi {
    ($io:ident, $input:ident, $run:ident, $output:ident, $contract:ident, $respond:path) => {
        thread_local! {
            static $io: Buffers = const { Buffers::new() };
        }

        #[no_mangle]
        pub extern "C" fn $input(len: usize) -> *mut u8 {
            $io.with(|io| io.input(len))
        }

        #[no_mangle]
        pub extern "C" fn $run(len: usize) -> usize {
            $io.with(|io| io.run(len, $respond))
        }

        #[no_mangle]
        pub extern "C" fn $output() -> *const u8 {
            $io.with(|io| io.output())
        }

        #[no_mangle]
        pub extern "C" fn $contract() -> u32 {
            CONTRACT_VERSION
        }
    };
}

capability_abi!(
    SEARCH,
    ag_wfsearch_input,
    ag_wfsearch_run,
    ag_wfsearch_output,
    ag_wfsearch_contract,
    super::respond_search
);
capability_abi!(
    INTERP,
    ag_wfinterp_input,
    ag_wfinterp_run,
    ag_wfinterp_output,
    ag_wfinterp_contract,
    super::respond_interpret
);
capability_abi!(
    PLAN,
    ag_wfplan_input,
    ag_wfplan_run,
    ag_wfplan_output,
    ag_wfplan_contract,
    super::respond_plan
);
capability_abi!(
    RUN,
    ag_wfrun_input,
    ag_wfrun_run,
    ag_wfrun_output,
    ag_wfrun_contract,
    super::respond_run
);
