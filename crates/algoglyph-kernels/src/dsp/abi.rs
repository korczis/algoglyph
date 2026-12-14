//! The receiver's C ABI: streaming blocks by handle, raw samples in and out, no JSON, so audio
//! keeps its deadline. The same calls serve the browser (this crate as wasm32, called from an
//! AudioWorklet or a Worker) and a native host (this crate as a cdylib, called through ctypes).
//!
//! ```text
//!   ag_dsp_abi() -> u32                         ABI version (1)
//!   ag_dsp_chan_new(rate, offset, pass, stop)   a Channelizer to 400 kS/s; 0 when refused
//!   ag_dsp_wfm_new(rate, offset, tau_us, pass, stop)
//!                                               a WfmReceiver to 48 kHz audio; 0 when refused
//!   ag_dsp_nfm_new(rate, offset, channel_pass, deviation, audio_cut)
//!                                               an NfmReceiver to 48 kHz audio; 0 when refused
//!   ag_dsp_am_new(rate, offset, bandwidth)      an AmReceiver to 48 kHz audio; 0 when refused
//!   ag_dsp_set_width(h, width)                  a receiver's channel filter width Hz wide from now
//!                                               on, the rest of its state kept; 0 if refused or
//!                                               not a receiver
//!   ag_dsp_wfm_blend(h, on)                     a WFM receiver's high blend on or off; 0 if not WFM
//!   ag_dsp_snr(h)                               a WFM receiver's audio SNR, dB; NaN if not WFM
//!   ag_dsp_cutoff(h)                            its high blend's cutoff, Hz; NaN if not WFM
//!   ag_dsp_wfm_stereo(h, on)                    a WFM receiver's output: left and right
//!                                               interleaved (run then counts floats), or mono
//!   ag_dsp_pilot(h)                             its stereo pilot's level when locked, else 0
//!   ag_dsp_separation(h)                        how much of L-R it mixes in now, 0..1
//!   ag_dsp_rds(h) -> *u8, ag_dsp_rds_len(h)     its RDS state as UTF-8 JSON, valid until the
//!                                               next call on h
//!   ag_dsp_input(h, n) -> *f32                  room for n complex samples (2n floats, I then Q)
//!   ag_dsp_input_i16(h, n) -> *i16              the same as 16-bit integers (full scale 32768)
//!   ag_dsp_run(h, n) / ag_dsp_run_i16(h, n) -> u32
//!                                               process the n samples written; how many came out:
//!                                               audio samples, or complex samples for a channelizer
//!   ag_dsp_output(h) -> *f32                    the output, valid until the next run on h
//!   ag_dsp_level(h) -> f32                      the receiver's channel level, dBFS
//!   ag_dsp_free(h)
//!
//!   ag_dsp_tx_new(rate, modulation, offset, level_db, tone_hz, deviation)
//!                                               a Transmitter (0 WFM, 1 NFM, 2 AM): a station
//!                                               as IQ; run(h, n) makes n complex samples
//!   ag_dsp_tx_stereo(h, right_hz)               its pilot, a right tone and L-R; 0 if not WFM
//!   ag_dsp_text(h, n) -> *u8                    room for n bytes of text for the next call
//!   ag_dsp_tx_rds(h, pi, pty, ps_len, len)      RDS from the text written: the first ps_len
//!                                               bytes name the station, the rest is RadioText
//!   ag_dsp_tx_noise(h, level_db, seed)          the band's noise, dBFS, from a seeded generator
//! ```
//!
//! Handles belong to the thread that made them (a worklet or a radio worker): another thread
//! sees none of them.
use super::fm::{Channelizer, WfmReceiver};
use super::narrow::{AmReceiver, NfmReceiver};
use super::synth::{rds_bits, Modulation, Transmitter};
use super::C32;
use std::cell::RefCell;

/// The ABI's version; a change of meaning raises it.
pub const ABI_VERSION: u32 = 1;

enum Block {
    Chan(Box<Channelizer>),
    Wfm(Box<WfmReceiver>),
    Nfm(Box<NfmReceiver>),
    Am(Box<AmReceiver>),
    Tx(Box<Transmitter>),
}

struct Slot {
    block: Block,
    input: Vec<C32>,
    input_i16: Vec<i16>,
    out_c: Vec<C32>,
    out_f: Vec<f32>,
    text: Vec<u8>,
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
            text: Vec::new(),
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
    if let Block::Tx(t) = block {
        out_c.clear();
        t.process(n, out_c);
        return out_c.len() as u32;
    }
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
        Block::Nfm(r) => {
            out_f.clear();
            r.process(&input[..n], out_f);
            out_f.len() as u32
        }
        Block::Am(r) => {
            out_f.clear();
            r.process(&input[..n], out_f);
            out_f.len() as u32
        }
        Block::Tx(_) => 0,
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
pub extern "C" fn ag_dsp_nfm_new(
    rate: u32,
    offset: f64,
    channel_pass: f64,
    deviation: f64,
    audio_cut: f64,
) -> u32 {
    NfmReceiver::new(rate, offset, channel_pass, deviation, audio_cut)
        .map_or(0, |r| add(Block::Nfm(Box::new(r))))
}

#[no_mangle]
pub extern "C" fn ag_dsp_am_new(rate: u32, offset: f64, bandwidth: f64) -> u32 {
    AmReceiver::new(rate, offset, bandwidth).map_or(0, |r| add(Block::Am(Box::new(r))))
}

#[no_mangle]
pub extern "C" fn ag_dsp_set_width(h: u32, width: f64) -> u32 {
    with(h, |s| match &mut s.block {
        Block::Wfm(w) => w.set_width(width).is_ok(),
        Block::Nfm(r) => r.set_width(width).is_ok(),
        Block::Am(r) => r.set_width(width).is_ok(),
        _ => false,
    })
    .map_or(0, u32::from)
}

fn wfm<R>(h: u32, f: impl FnOnce(&mut WfmReceiver) -> R) -> Option<R> {
    with(h, |s| match &mut s.block {
        Block::Wfm(w) => Some(f(w)),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_wfm_blend(h: u32, on: u32) -> u32 {
    wfm(h, |w| w.blend.enabled = on != 0).map_or(0, |_| 1)
}

#[no_mangle]
pub extern "C" fn ag_dsp_snr(h: u32) -> f32 {
    wfm(h, |w| w.blend.snr_db).unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_cutoff(h: u32) -> f32 {
    wfm(h, |w| w.blend.cutoff_hz()).unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_wfm_stereo(h: u32, on: u32) -> u32 {
    wfm(h, |w| w.stereo_out = on != 0).map_or(0, |_| 1)
}

#[no_mangle]
pub extern "C" fn ag_dsp_pilot(h: u32) -> f32 {
    wfm(h, |w| {
        if w.pilot_locked() {
            w.stereo.pll.level() as f32
        } else {
            0.0
        }
    })
    .unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_separation(h: u32) -> f32 {
    wfm(h, |w| w.separation).unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_rds(h: u32) -> *const u8 {
    with(h, |s| {
        s.text = match &s.block {
            Block::Wfm(w) => w.rds.json().into_bytes(),
            _ => Vec::new(),
        };
        s.text.as_ptr()
    })
    .unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_rds_len(h: u32) -> u32 {
    with(h, |s| s.text.len() as u32).unwrap_or(0)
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
        Block::Chan(_) | Block::Tx(_) => s.out_c.as_ptr() as *const f32,
        Block::Wfm(_) | Block::Nfm(_) | Block::Am(_) => s.out_f.as_ptr(),
    })
    .unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_level(h: u32) -> f32 {
    with(h, |s| match &s.block {
        Block::Wfm(w) => w.level_db,
        Block::Nfm(r) => r.level_db,
        Block::Am(r) => r.level_db,
        Block::Chan(_) | Block::Tx(_) => f32::NAN,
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

#[no_mangle]
pub extern "C" fn ag_dsp_tx_new(
    rate: u32,
    modulation: u32,
    offset: f64,
    level_db: f64,
    tone_hz: f64,
    deviation: f64,
) -> u32 {
    let m = match modulation {
        0 => Modulation::Wfm,
        1 => Modulation::Nfm,
        2 => Modulation::Am,
        _ => return 0,
    };
    if rate == 0 || offset.abs() >= rate as f64 / 2.0 {
        return 0;
    }
    add(Block::Tx(Box::new(Transmitter::new(
        rate as f64,
        m,
        offset,
        level_db,
        tone_hz,
        deviation,
    ))))
}

fn tx<R>(h: u32, f: impl FnOnce(&mut Transmitter, &[u8]) -> R) -> Option<R> {
    with(h, |s| match &mut s.block {
        Block::Tx(t) => Some(f(t, &s.text)),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_tx_stereo(h: u32, right_hz: f64) -> u32 {
    tx(h, |t, _| {
        t.set_stereo(right_hz);
        1
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_text(h: u32, n: usize) -> *mut u8 {
    with(h, |s| {
        s.text.clear();
        s.text.resize(n, 0);
        s.text.as_mut_ptr()
    })
    .unwrap_or(core::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn ag_dsp_tx_rds(h: u32, pi: u32, pty: u32, ps_len: u32, len: u32) -> u32 {
    tx(h, |t, text| {
        let len = (len as usize).min(text.len());
        let cut = (ps_len as usize).min(len);
        let (ps, rt) = (
            String::from_utf8_lossy(&text[..cut]),
            String::from_utf8_lossy(&text[cut..len]),
        );
        t.set_rds(rds_bits(pi as u16, pty as u8, &ps, &rt));
        1
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_tx_noise(h: u32, level_db: f64, seed: u32) -> u32 {
    tx(h, |t, _| {
        t.set_noise(level_db, seed as u64);
        1
    })
    .unwrap_or(0)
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
    fn stereo_and_rds_through_the_abi() {
        let fs = 400_000.0;
        let ps = *b"ABI TEST";
        let bits: Vec<u8> = (0..4)
            .flat_map(|s| {
                crate::dsp::rds::group_bits(crate::dsp::rds::group_0a(0x1234, 3, &ps, s), false)
            })
            .collect();
        let mut m = synth::multiplex(&[1_000.0], &[3_000.0], fs, 1.5, 50e-6, true);
        let rds = synth::rds(&bits, fs, m.len(), 0.04);
        for (v, r) in m.iter_mut().zip(rds) {
            *v += r;
        }
        let iq = synth::fm(&m, fs, 0.0, 75_000.0, -20.0);
        let h = ag_dsp_wfm_new(400_000, 0.0, 50.0, 110_000.0, 170_000.0);
        assert_eq!(ag_dsp_wfm_stereo(h, 1), 1);
        let mut floats = 0;
        for c in iq.chunks(40_000) {
            write_f32(h, c);
            floats += ag_dsp_run(h, c.len()) as usize;
        }
        assert!((floats as i64 - 2 * 72_000).abs() < 100, "{floats}");
        assert!(ag_dsp_pilot(h) > 0.05, "{}", ag_dsp_pilot(h));
        assert!(ag_dsp_separation(h) > 0.9, "{}", ag_dsp_separation(h));
        let p = ag_dsp_rds(h);
        let json = unsafe { core::slice::from_raw_parts(p, ag_dsp_rds_len(h) as usize) };
        let json = core::str::from_utf8(json).unwrap();
        assert!(json.contains("\"ps\":\"ABI TEST\""), "{json}");
        assert_eq!(ag_dsp_wfm_stereo(h, 0), 1);
        ag_dsp_free(h);
        let c = ag_dsp_chan_new(2_000_000, 0.0, 110_000.0, 170_000.0);
        assert_eq!(ag_dsp_wfm_stereo(c, 1), 0);
        assert!(ag_dsp_pilot(c).is_nan() && ag_dsp_separation(c).is_nan());
        assert!(!ag_dsp_rds(c).is_null());
        assert_eq!(ag_dsp_rds_len(c), 0);
        ag_dsp_free(c);
        assert!(ag_dsp_rds(9_999).is_null());
        assert_eq!(ag_dsp_rds_len(9_999), 0);
    }

    #[test]
    fn the_blend_through_the_abi() {
        let h = ag_dsp_wfm_new(2_000_000, 0.0, 50.0, 110_000.0, 170_000.0);
        assert_eq!(ag_dsp_wfm_blend(h, 1), 1);
        let tone = synth::tones(&[1_000.0], 0.5, 2_000_000.0, 200_000);
        let iq = synth::fm(&tone, 2_000_000.0, 0.0, 75_000.0, -20.0);
        write_f32(h, &iq);
        ag_dsp_run(h, iq.len());
        assert!(ag_dsp_snr(h) > 45.0, "{}", ag_dsp_snr(h));
        assert_eq!(ag_dsp_cutoff(h), 15_000.0);
        assert_eq!(ag_dsp_wfm_blend(h, 0), 1);
        ag_dsp_free(h);
        let c = ag_dsp_chan_new(2_000_000, 0.0, 110_000.0, 170_000.0);
        assert_eq!(ag_dsp_wfm_blend(c, 1), 0);
        assert!(ag_dsp_snr(c).is_nan() && ag_dsp_cutoff(c).is_nan());
        ag_dsp_free(c);
        assert_eq!(ag_dsp_wfm_blend(9_999, 1), 0);
    }

    #[test]
    fn narrow_receivers_through_the_abi() {
        let fs = 2_000_000.0;
        let tone = synth::tones(&[1_000.0], 1.0, fs, 100_000);
        for (h, iq) in [
            (
                ag_dsp_nfm_new(2_000_000, 100_000.0, 6_000.0, 2_500.0, 3_500.0),
                synth::fm(&tone, fs, 100_000.0, 2_500.0, -20.0),
            ),
            (
                ag_dsp_am_new(2_000_000, 100_000.0, 10_000.0),
                synth::am(&tone, fs, 100_000.0, 0.5, -20.0),
            ),
        ] {
            assert_ne!(h, 0);
            write_f32(h, &iq);
            let n = ag_dsp_run(h, iq.len()) as usize;
            assert!((n as i64 - 2_400).abs() <= 2, "{n}");
            assert!(!ag_dsp_output(h).is_null());
            assert!((ag_dsp_level(h) + 20.0).abs() < 1.5, "{}", ag_dsp_level(h));
            ag_dsp_free(h);
        }
        assert_eq!(ag_dsp_nfm_new(2_000_000, 0.0, 100.0, 2_500.0, 3_500.0), 0);
        assert_eq!(ag_dsp_am_new(2_000_000, 0.0, 1.0), 0);
    }

    #[test]
    fn a_width_through_the_abi() {
        let wfm = ag_dsp_wfm_new(2_000_000, 0.0, 50.0, 110_000.0, 170_000.0);
        let nfm = ag_dsp_nfm_new(2_000_000, 0.0, 6_000.0, 2_500.0, 3_500.0);
        let am = ag_dsp_am_new(2_000_000, 0.0, 10_000.0);
        let chan = ag_dsp_chan_new(2_000_000, 0.0, 110_000.0, 170_000.0);
        for (h, ok, bad) in [
            (wfm, 150_000.0, 400_000.0),
            (nfm, 8_000.0, 40_000.0),
            (am, 6_000.0, 1_000.0),
        ] {
            assert_eq!(ag_dsp_set_width(h, ok), 1);
            assert_eq!(ag_dsp_set_width(h, bad), 0);
            ag_dsp_free(h);
        }
        assert_eq!(ag_dsp_set_width(chan, 150_000.0), 0);
        ag_dsp_free(chan);
        assert_eq!(ag_dsp_set_width(9_999, 150_000.0), 0);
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

    #[test]
    fn a_transmitter_through_the_abi_is_heard_by_the_receiver() {
        let t = ag_dsp_tx_new(400_000, 0, 0.0, -20.0, 880.0, 20_000.0);
        assert_ne!(t, 0);
        assert_eq!(ag_dsp_tx_stereo(t, 880.0), 1);
        let text = b"SIM FM 3RDS by algoglyph";
        let p = ag_dsp_text(t, text.len());
        // SAFETY: ag_dsp_text made room for text.len() bytes at p.
        unsafe { core::ptr::copy_nonoverlapping(text.as_ptr(), p, text.len()) };
        assert_eq!(ag_dsp_tx_rds(t, 0xC0DE, 10, 8, text.len() as u32), 1);
        assert_eq!(ag_dsp_tx_noise(t, -60.0, 5), 1);
        let rx = ag_dsp_wfm_new(400_000, 0.0, 50.0, fm::CHANNEL_PASS, fm::CHANNEL_STOP);
        ag_dsp_wfm_stereo(rx, 1);
        let mut audio = 0;
        for _ in 0..40 {
            let n = ag_dsp_run(t, 40_000) as usize;
            assert_eq!(n, 40_000);
            // SAFETY: the transmitter's output holds n complex samples until its next run.
            let iq =
                unsafe { core::slice::from_raw_parts(ag_dsp_output(t) as *const C32, n) }.to_vec();
            write_f32(rx, &iq);
            audio += ag_dsp_run(rx, n) as usize;
        }
        // 4 s of stereo audio at 48 kHz, give or take the filters' delay
        assert!((audio as i64 - 2 * 48_000 * 4).abs() < 2_000, "{audio}");
        assert!((ag_dsp_level(rx) + 20.0).abs() < 1.0);
        assert!(ag_dsp_pilot(rx) > 0.05);
        let json = unsafe {
            core::str::from_utf8(core::slice::from_raw_parts(
                ag_dsp_rds(rx),
                ag_dsp_rds_len(rx) as usize,
            ))
        }
        .unwrap()
        .to_string();
        assert!(json.contains("\"ps\":\"SIM FM 3\""), "{json}");
        assert!(json.contains("\"rt\":\"RDS by algoglyph\""), "{json}");
        assert!(json.contains("\"pi\":\"C0DE\""), "{json}");
        assert!(ag_dsp_snr(rx) > 30.0);
        assert_eq!(ag_dsp_tx_new(400_000, 7, 0.0, 0.0, 1.0, 1.0), 0);
        assert_eq!(ag_dsp_tx_stereo(rx, 1.0), 0);
        assert!(ag_dsp_level(t).is_nan());
        ag_dsp_free(t);
        ag_dsp_free(rx);
    }
}
