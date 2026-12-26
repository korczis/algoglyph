//! `IqBalance` allocates when it is made and never again, so an audio thread may run it: this
//! binary's allocator counts, which needs a test binary of its own.
#![cfg(feature = "dsp")]
use algoglyph_kernels::dsp::iq::{IqBalance, IqRules, IqSettings};
use algoglyph_kernels::dsp::synth::{am, unbalance};
use std::alloc::{GlobalAlloc, Layout, System};
use std::cell::Cell;

struct Counting;

thread_local!(static MADE: Cell<usize> = const { Cell::new(0) });

// SAFETY: every call goes to the system allocator as it came.
unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        MADE.with(|m| m.set(m.get() + 1));
        System.alloc(layout)
    }
    unsafe fn dealloc(&self, at: *mut u8, layout: Layout) {
        System.dealloc(at, layout)
    }
}

#[global_allocator]
static ALLOCATOR: Counting = Counting;

#[test]
fn a_running_correction_allocates_nothing() {
    let mut iq = am(&vec![0.0; 1 << 19], 1e6, 100_000.0, 0.0, -10.0);
    unbalance(&mut iq, 1.0, 3.0, 0.02, 0.0);
    let made = MADE.with(Cell::get);
    assert!(made > 0, "the counter counts");
    let mut balance = IqBalance::new(IqSettings::default(), IqRules::default()).unwrap();
    let ready = MADE.with(Cell::get);
    assert!(ready > made);
    for part in iq.chunks_mut(1000) {
        balance.process(part);
    }
    assert!(balance.fit().is_some() && balance.set(balance.correction()));
    assert_eq!(MADE.with(Cell::get), ready);
}
