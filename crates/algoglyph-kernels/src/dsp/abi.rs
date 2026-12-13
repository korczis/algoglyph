//! The receiver's C ABI: streaming blocks by handle, raw samples in and out, no JSON, so audio
//! keeps its deadline. The same calls serve the browser (this crate as wasm32, called from an
//! AudioWorklet or a Worker) and a native host (this crate as a cdylib, called through ctypes).
//!
//! ```text
//!   ag_dsp_abi() -> u32                         ABI version (1)
//!   ag_dsp_chan_new(rate, offset, pass, stop)   a Channelizer to 400 kS/s; 0 when refused
//!   ag_dsp_wfm_new(rate, offset, tau_us, pass, stop)
//!                                               a WfmReceiver to 48 kHz audio; 0 when refused
//!   ag_dsp_input(h, n) -> *f32                  room for n complex samples (2n floats, I then Q)
//!   ag_dsp_input_i16(h, n) -> *i16              the same as 16-bit integers (full scale 32768)
//!   ag_dsp_run(h, n) / ag_dsp_run_i16(h, n) -> u32
//!                                               process the n samples written; how many came out:
//!                                               audio samples, or complex samples for a channelizer
//!   ag_dsp_output(h) -> *f32                    the output, valid until the next run on h
//!   ag_dsp_level(h) -> f32                      the receiver's channel level, dBFS
//!   ag_dsp_free(h)
//! ```
//!
//! Handles belong to the thread that made them (a worklet or a radio worker): another thread
//! sees none of them.
use super::fm::{Channelizer, WfmReceiver};
use super::C32;
use std::cell::RefCell;

/// The ABI's version; a change of meaning raises it.
pub const ABI_VERSION: u32 = 1;

enum Block {
    Chan(Box<Channelizer>),
    Wfm(Box<WfmReceiver>),
}

struct Slot {
    block: Block,
    input: Vec<C32>,
    input_i16: Vec<i16>,
    out_c: Vec<C32>,
    out_f: Vec<f32>,
}

thread_local! {
    static SLOTS: RefCell<Vec<Option<Slot>>> = const { RefCell::new(Vec::new()) };
}

fn add(block: Block) -> u32 {
    SLOTS.with(|s| {
        let mut s = s.borrow_mut();
        let slot = Some(Slot {
            block,
            input: Vec::new(),
            input_i16: Vec::new(),
            out_c: Vec::new(),
            out_f: Vec::new(),
        });
        match s.iter().position(Option::is_none) {
            Some(i) => {
                s[i] = slot;
                i as u32 + 1
            }
            None => {
                s.push(slot);
                s.len() as u32
            }
        }
    })
}

fn with<R>(h: u32, f: impl FnOnce(&mut Slot) -> R) -> Option<R> {
    SLOTS.with(|s| {
        s.borrow_mut()
            .get_mut((h as usize).wrapping_sub(1))
            .and_then(Option::as_mut)
            .map(f)
    })
}

fn run_block(slot: &mut Slot, n: usize) -> u32 {
    let Slot {
        block,
        input,
        out_c,
        out_f,
        ..
    } = slot;
    let n = n.min(input.len());
    match block {
        Block::Chan(c) => {
            out_c.clear();
            c.process(&input[..n], out_c);
            out_c.len() as u32
        }
        Block::Wfm(w) => {
            out_f.clear();
            w.process(&input[..n], out_f);
            out_f.len() as u32
        }
    }
}

#[no_mangle]
pub extern "C" fn ag_dsp_abi() -> u32 {
    ABI_VERSION
}

#[no_mangle]
pub extern "C" fn ag_dsp_chan_new(rate: u32, offset: f64, pass: f64, stop: f64) -> u32 {
    Channelizer::new(rate, offset, pass, stop).map_or(0, |c| add(Block::Chan(Box::new(c))))
}

#[no_mangle]
pub extern "C" fn ag_dsp_wfm_new(rate: u32, offset: f64, tau_us: f64, pass: f64, stop: f64) -> u32 {
    WfmReceiver::with_channel(rate, offset, tau_us * 1e-6, pass, stop)
        .map_or(0, |w| add(Block::Wfm(Box::new(w))))
}

#[no_mangle]
pub extern "C" fn ag_dsp_input(h: u32, n: usize) -> *mut f32 {
    with(h, |s| {
        s.input.resize(n, C32::default());
        s.input.as_mut_ptr() as *mut f32
    })
    .unwrap_or(core::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn ag_dsp_input_i16(h: u32, n: usize) -> *mut i16 {
    with(h, |s| {
        s.input_i16.resize(2 * n, 0);
        s.input_i16.as_mut_ptr()
    })
    .unwrap_or(core::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn ag_dsp_run(h: u32, n: usize) -> u32 {
    with(h, |s| run_block(s, n)).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_run_i16(h: u32, n: usize) -> u32 {
    with(h, |s| {
        let n = n.min(s.input_i16.len() / 2);
        s.input.clear();
        s.input.extend(
            s.input_i16[..2 * n]
                .chunks_exact(2)
                .map(|p| C32::new(p[0] as f32 / 32768.0, p[1] as f32 / 32768.0)),
        );
        run_block(s, n)
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_output(h: u32) -> *const f32 {
    with(h, |s| match s.block {
        Block::Chan(_) => s.out_c.as_ptr() as *const f32,
        Block::Wfm(_) => s.out_f.as_ptr(),
    })
    .unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_level(h: u32) -> f32 {
    with(h, |s| match &s.block {
        Block::Wfm(w) => w.level_db,
        Block::Chan(_) => f32::NAN,
    })
    .unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_free(h: u32) {
    SLOTS.with(|s| {
        if let Some(slot) = s.borrow_mut().get_mut((h as usize).wrapping_sub(1)) {
            *slot = None;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::super::{fm, synth};
    use super::*;

    fn scene() -> Vec<C32> {
        let m = synth::multiplex(&[1_000.0], &[1_000.0], 2_000_000.0, 0.05, 50e-6, false);
        synth::fm(&m, 2_000_000.0, -300_000.0, fm::WFM_DEVIATION, -10.0)
    }

    fn write_f32(h: u32, iq: &[C32]) {
        let p = ag_dsp_input(h, iq.len());
        assert!(!p.is_null());
        // SAFETY: ag_dsp_input made room for iq.len() complex samples at p.
        unsafe { core::ptr::copy_nonoverlapping(iq.as_ptr() as *const f32, p, 2 * iq.len()) };
    }

    #[test]
    fn the_abi_gives_what_the_receiver_gives() {
        let iq = scene();
        let mut want = Vec::new();
        WfmReceiver::new(2_000_000, -300_000.0, 50e-6)
            .unwrap()
            .process(&iq, &mut want);
        let h = ag_dsp_wfm_new(
            2_000_000,
            -300_000.0,
            50.0,
            fm::CHANNEL_PASS,
            fm::CHANNEL_STOP,
        );
        assert_ne!(h, 0);
        assert_eq!(ag_dsp_abi(), 1);
        write_f32(h, &iq);
        let n = ag_dsp_run(h, iq.len()) as usize;
        // SAFETY: the output holds n samples until the next run on h.
        let got = unsafe { core::slice::from_raw_parts(ag_dsp_output(h), n) };
        assert_eq!(got, &want[..]);
        assert!((ag_dsp_level(h) + 10.0).abs() < 1.0);
        ag_dsp_free(h);
        assert_eq!(ag_dsp_run(h, 10), 0);
        assert!(
            ag_dsp_input(h, 10).is_null() && ag_dsp_output(h).is_null() && ag_dsp_level(h).is_nan()
        );
    }

    #[test]
    fn int16_input_and_the_channelizer() {
        let iq = scene();
        let c = ag_dsp_chan_new(2_000_000, -300_000.0, fm::CHANNEL_PASS, fm::CHANNEL_STOP);
        let p = ag_dsp_input_i16(c, iq.len());
        // SAFETY: room for 2 * iq.len() int16 values at p.
        let ints = unsafe { core::slice::from_raw_parts_mut(p, 2 * iq.len()) };
        for (k, v) in iq.iter().enumerate() {
            ints[2 * k] = (v.re * 32767.0) as i16;
            ints[2 * k + 1] = (v.im * 32767.0) as i16;
        }
        let n = ag_dsp_run_i16(c, iq.len()) as usize;
        assert_eq!(n, iq.len() / 5);
        assert!(ag_dsp_level(c).is_nan() && !ag_dsp_output(c).is_null());
        // A slot freed is reused.
        ag_dsp_free(c);
        let again = ag_dsp_chan_new(2_000_000, 0.0, fm::CHANNEL_PASS, fm::CHANNEL_STOP);
        assert_eq!(again, c);
        ag_dsp_free(again);
        assert_eq!(ag_dsp_chan_new(2_500_000, 0.0, 1.0, 2.0), 0);
        assert_eq!(
            ag_dsp_wfm_new(
                2_000_000,
                950_000.0,
                50.0,
                fm::CHANNEL_PASS,
                fm::CHANNEL_STOP
            ),
            0
        );
    }
}
