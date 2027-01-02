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
//!   ag_dsp_squelch(h, open_db, close_db, hang_s) -> u32
//!                                               a squelch in an NFM or AM receiver: open at that
//!                                               much quieting, shut below the other, after a hang
//!                                               (6, 4, 0.25 are usual for NFM, 3.5, 2.5, 0.25
//!                                               for AM; 0, 0, 0 takes it out); 0, and nothing changes, if refused
//!   ag_dsp_squelch_force(h, how) -> u32         1 shut or 2 open whatever its rules say, 0 by its
//!                                               rules again; 0 without a squelch
//!   ag_dsp_squelch_open(h) -> u32               whether it is open now
//!   ag_dsp_squelch_noise(h) -> f32              the noise it last read, dB from an empty
//!                                               channel's; NaN without a squelch
//!   ag_dsp_offset(h) -> f32                     how far the carrier lies from where an NFM or AM
//!                                               receiver was tuned, Hz; NaN for another block
//!   ag_dsp_afc(h, reach_hz, time_s) -> u32      follow it that far (2500, 0.2 are usual; needs a
//!                                               squelch; 0, 0 stays where it is); 0 if refused
//!   ag_dsp_correct(h, hz) -> u32                move the channel there, for a host that decides
//!                                               by itself
//!   ag_dsp_correction(h) -> f32                 where it is moved to; NaN for another block
//!   ag_dsp_ctcss(h, on) -> u32                  look for the usual CTCSS tones in an NFM receiver
//!   ag_dsp_ctcss_hz(h) -> f32                   the tone that is there; 0 without one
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
//!                                               (for a spectrum analyser, below, the blocks added).
//!                                               A float sample that is NaN, infinite or past 1e15
//!                                               counts as silence in every receiver, and nothing
//!                                               counts or reports it. A sound receiver is itself
//!                                               again within 0.25 s of one and 1.4 s of 0.2 s of
//!                                               them, points hold again within 0.1 s at 40 000
//!                                               symbols a second. A finite sample far too loud is
//!                                               taken: from 1e15 AM needs 2 s, a sideband's level
//!                                               2.3 s for each power of ten, up to 35 s
//!   ag_dsp_input_i8(h, n) -> *i8, ag_dsp_run_i8(h, n) -> u32
//!                                               the same as signed 8-bit integers (full scale 128)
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
//!
//!   ag_dsp_spectrum_new(size, bins)             a SpectrumAnalyzer: blocks of size samples (a
//!                                               power of two, 64..=65536), reduced to bins; 0
//!                                               when refused (size above bins and not a multiple).
//!                                               run, run_i16 and run_i8 feed it any n samples and
//!                                               answer how many blocks they completed and added;
//!                                               the rest waits for the next run
//!   ag_dsp_spectrum_take(h) -> u32              the spectrum averaged since the last take, and
//!                                               start the next: how many f32 (min(size, bins))
//!                                               lie at ag_dsp_output, dBFS, lowest frequency
//!                                               first, valid until the next take; 0, and nothing
//!                                               changes, while no block is complete
//!   ag_dsp_spectrum_averages(h) -> u32          the blocks averaged in the last take
//!   ag_dsp_spectrum_floor(h) -> f32             its noise floor (the median bin), dBFS; NaN
//!                                               before the first take
//!   ag_dsp_spectrum_local_floor(h, points, reach, rank) -> u32
//!                                               measure the floor of the last take as a curve
//!                                               along the band (0, 0, 0: the usual rules); peaks
//!                                               are then held against it. How many f32 it has, one
//!                                               a bin; 0, and nothing changes, before the first
//!                                               take or when the rules are out of range
//!   ag_dsp_spectrum_floor_data(h) -> *f32       that curve, dBFS, the median everywhere after a
//!                                               take: read it, or write another in its place for
//!                                               the next search; valid until the next take
//!   ag_dsp_spectrum_dropped(h) -> u32           the blocks dropped since new for a sample that is
//!                                               no number or past 1e30, this analyser's own limit
//!                                               (they are in no average)
//!   ag_dsp_spectrum_peaks(h, count, min_separation, margin_db) -> u32
//!                                               find its peaks, strongest first: at most count,
//!                                               margin_db above the floor, min_separation bins
//!                                               apart, 0 Hz and its two neighbours skipped; how many
//!   ag_dsp_spectrum_peaks_data(h) -> *f64       them, 4 f64 each, valid until the next search:
//!                                               the bin; its middle; its level, dBFS; the
//!                                               frequency between bins (NaN at the band's edge).
//!                                               Frequencies are fractions of the sample rate from
//!                                               the centre: Hz = centre + rate * fraction
//!
//!   ag_dsp_mode_s_new(rate, offset)             a ModeSReceiver of aircraft's squitters, for a
//!                                               stream whose 1090 MHz lies offset Hz from its
//!                                               centre; 0 when refused (2 to 24 MS/s). run,
//!                                               run_i16 and run_i8 answer how many frames the
//!                                               samples completed
//!   ag_dsp_mode_s_rows(h) -> *f64               those frames, 20 f64 each, valid until the next
//!                                               run on h; NaN where a frame does not say:
//!                                                0 seconds from the stream's first sample
//!                                                1 downlink format (11, 17, 18)
//!                                                2 address                3 type code, or 0
//!                                                4 bytes (7 or 14)        5 bits repaired
//!                                                6 level, dBFS            7 confidence, 0..1
//!                                                8 kind, 0xA3 for A3      9 altitude, ft
//!                                               10 altitude by satellite 11 latitude, degrees
//!                                               12 longitude, degrees    13 speed, kt
//!                                               14 track or heading, deg 15 climb, ft/min
//!                                               16 speed: 0 over ground, 1 indicated, 2 true
//!                                               17 position report is odd
//!                                               18 its 17-bit latitude   19 its longitude
//!   ag_dsp_mode_s_status(h) -> *f64             what the same frames say beside that, one row each
//!                                               of ag_dsp_mode_s_status_columns() f64, valid
//!                                               until the next run on h; NaN, never 0, where a
//!                                               frame does not say:
//!                                                0 squawk, 7700 as its digits read
//!                                                1 on the ground, 1 or 0
//!                                                2 speed on the ground, kt
//!                                                3 track on the ground, degrees
//!                                                4 emergency: 0 it says none, 1 general (squawk
//!                                                  7700), 2 medical, 3 minimum fuel, 4 no radio
//!                                                  (7600), 5 unlawful interference (7500),
//!                                                  6 downed
//!                                                5 flight status: 0 airborne, 1 on the ground,
//!                                                  2 alert, airborne, 3 alert, on the ground,
//!                                                  4 alert and ident, 5 ident, 6 and 7 unassigned
//!                                                6 alert, 1 or 0 (the squawk was changed lately
//!                                                  or is an emergency's)
//!                                                7 ident, 1 or 0 (the pilot pressed the button)
//!                                                8 altitude selected, ft
//!                                                9 heading selected, degrees
//!   ag_dsp_mode_s_status_columns() -> u32       the f64 in such a row: step by it, for later
//!                                               columns are only ever appended
//!   ag_dsp_mode_s_reference(h, lat, lon) -> u32 where the receiver stands, degrees: a report from
//!                                               the ground then gives its position alone, right
//!                                               within 45 NM of there. 1, or 0 when h is no Mode S
//!                                               receiver or the place is not on Earth or not a
//!                                               number, and nothing changes. It only goes in: no
//!                                               call gives it back. Without it a pair from the
//!                                               ground is placed by the last aircraft placed in the
//!                                               air, and is NaN before there is one
//!   ag_dsp_mode_s_text(h) -> *u8                beside each row 22 bytes: the frame's 14 (a short
//!                                               one's last 7 are 0), then the callsign's 8
//!                                               characters (0 without one)
//!   ag_dsp_mode_s_count(h, what) -> f64         since new: 0 places like a preamble, 1 frames,
//!                                               2 frames with a repaired bit, and those let go:
//!                                               3 replies too unsure, 4 replies of an address nobody
//!                                               proved, 5 answers to one interrogator of an aircraft
//!                                               not heard before, 6 frames too unsure for a
//!                                               repair; NaN otherwise
//!   ag_dsp_mode_s_latency(h) -> u32             the samples after a frame's last until it is out
//!
//!   ag_dsp_modem_new(rate, offset)              a live receiver of any modulation, offset Hz from
//!                                               the centre; it receives nothing until it is told
//!                                               which. Every call below that takes text reads its
//!                                               first len bytes from ag_dsp_text, and answers 0, or
//!                                               why it refused, and then nothing changed: 1 no such
//!                                               modulation, 2 not received live, 3 no such setting,
//!                                               4 not a value it takes, 5 the rate or the offset,
//!                                               6 not such a handle, or told no modulation yet
//!   ag_dsp_modem_open(h, len) -> u32            receive the modulation named, its settings as they
//!                                               start (the list: algoglyph.dsp.modulations)
//!   ag_dsp_modem_set(h, len, value) -> u32      tell the setting named a value
//!   ag_dsp_modem_status(h) -> *f64              6 f64, valid until the next call on h, or null:
//!                                                0 the channel's level, dBFS
//!                                                1 values a moment of ag_dsp_output holds: 1 sound,
//!                                                  2 left and right, or a point's two axes
//!                                                2 moments a second: sound samples, or symbols
//!                                                3 1 when a pilot, or the points at the sender's
//!                                                  symbol rate, look held, else 0; NaN where there
//!                                                  is nothing to hold. A carrier without symbols
//!                                                  reads 0. Of points it is a judgement of the last
//!                                                  symbols: it comes after about 500, or up to 2000
//!                                                  after something 60 dB louder, stays for up to
//!                                                  some 600 once they end, can go and come back with
//!                                                  a small roll-off or in noise, and at a wrong rate
//!                                                  shows for a few symbols now and then, or up to
//!                                                  some 250 if told a roll-off under the sender's
//!                                                4 the error vector's magnitude, or NaN
//!                                                5 the carrier's distance from offset, Hz, or NaN
//!                                               run, run_i16 and run_i8 answer how many moments
//!                                               came out
//!
//!   ag_dsp_sky_new(rate, offset)                a Squitters: aircraft on the air as IQ; run(h, n)
//!                                               makes n complex samples, ag_dsp_tx_noise adds the
//!                                               band's noise; 0 when refused (rates as above)
//!   ag_dsp_sky_add(h, icao, category, lat, lon, altitude_ft, speed_kt, track_deg, vertical_fpm,
//!                  level_db, carrier_hz)        put an aircraft on it whose callsign is the first 8
//!                                               bytes of the text written; it flies on from there
//!                                               and sends its position, velocity and callsign; 0
//!                                               when a value cannot be sent
//!   ag_dsp_sky_sent(h) -> f64                   the frames it has begun to send
//!
//!   ag_dsp_burst_new(rate)                      a BurstReceiver of on-off keyed bursts anywhere in
//!                                               the band; 0 when refused (250 kS/s to 24 MS/s).
//!                                               run, run_i16 and run_i8 answer how many bursts the
//!                                               samples completed. A sender that stays is known as
//!                                               noise no faster than twofold in a second, unless the
//!                                               noise about it rises: that, as after a quiet start, is
//!                                               known 0.2 s later where two of three frames of that time show it,
//!                                               silent ones and those someone is heard in apart, whose
//!                                               time comes on top. A steady signal as flat as noise
//!                                               over 90 kHz or more is taken for noise, too
//!   ag_dsp_burst_rows(h) -> *f64                those bursts, 7 f64 each, valid until the next run
//!                                               on h: 0 seconds from the stream's first sample to
//!                                               the first pulse, 1 Hz from the band's centre,
//!                                               2 height of the pulses, dBFS, 3 how far they stand
//!                                               out of the gaps, dB, 4 cut for its length, 1 or 0,
//!                                               5 the first of its runs, 6 how many runs
//!   ag_dsp_burst_runs(h) -> *f32                the runs of all of them: pulses and gaps in turn,
//!                                               microseconds, each burst a pulse first and last
//!   ag_dsp_burst_count(h, what) -> f64          since new: 0 places that stood out, 1 bursts; NaN
//!                                               otherwise
//!   ag_dsp_burst_latency(h) -> u32              the samples after a last pulse until it is out
//!
//!   ag_dsp_keyers_new(rate)                     a Keyers: a band in which remotes send, as IQ;
//!                                               run(h, n) makes n complex samples, ag_dsp_tx_noise
//!                                               adds noise; 0 when refused (rates as above)
//!   ag_dsp_keyers_add(h, hz, level_db, first_s, every_s, runs)
//!                                               put one on the air whose burst is the first runs
//!                                               floats written at ag_dsp_input: pulses and gaps in
//!                                               microseconds. It sends at first_s and then every
//!                                               every_s seconds, once when that is 0; 0 when it
//!                                               cannot be sent
//! ```
//!
//! Handles belong to the thread that made them (a worklet or a radio worker): another thread
//! sees none of them.
use super::burst::{self, BurstReceiver};
use super::fm::{Channelizer, WfmReceiver};
use super::mode_s::{self, ModeSReceiver};
use super::afc::{Afc, AfcRules};
use super::ctcss::{Ctcss, TONES};
use super::modem::stream::{Status, Stream, StreamError};
use super::narrow::{AmReceiver, NfmReceiver};
use super::floor::{FloorRules, LocalFloor};
use super::spectrum::{PeakRules, SpectrumAnalyzer};
use super::squelch::{Squelch, SquelchRules};
use super::squitter::LONG;
use super::synth::{rds_bits, Aircraft, Keyer, Keyers, Modulation, Squitters, Transmitter};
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
    Spectrum(Box<SpectrumAnalyzer>),
    ModeS(Box<ModeSReceiver>),
    Sky(Box<Squitters>),
    Bursts(Box<BurstReceiver>),
    Keyers(Box<Keyers>),
    Modem { rate: u32, offset: f64, stream: Option<Box<Stream>> },
}

struct Slot {
    block: Block,
    input: Vec<C32>,
    input_i16: Vec<i16>,
    input_i8: Vec<i8>,
    out_c: Vec<C32>,
    out_f: Vec<f32>,
    text: Vec<u8>,
    /// Rows of numbers: a spectrum's peaks, or the frames received.
    rows: Vec<f64>,
    /// Beside the rows of the frames received, what [`mode_s::STATUS`] names.
    status: Vec<f64>,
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
            input_i8: Vec::new(),
            out_c: Vec::new(),
            out_f: Vec::new(),
            text: Vec::new(),
            rows: Vec::new(),
            status: Vec::new(),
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
        text,
        rows,
        status,
        ..
    } = slot;
    match block {
        Block::Tx(t) => {
            out_c.clear();
            t.process(n, out_c);
            return out_c.len() as u32;
        }
        Block::Sky(s) => {
            out_c.clear();
            s.process(n, out_c);
            return out_c.len() as u32;
        }
        Block::Keyers(k) => {
            out_c.clear();
            k.process(n, out_c);
            return out_c.len() as u32;
        }
        _ => {}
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
        Block::Spectrum(a) => a.process(&input[..n]) as u32,
        Block::ModeS(r) => {
            rows.clear();
            status.clear();
            text.clear();
            let frames = r.process(&input[..n]);
            for f in frames {
                rows.extend_from_slice(&f.row());
                status.extend_from_slice(&f.status_row());
                let end = text.len() + LONG;
                text.extend_from_slice(f.bytes());
                text.resize(end, 0);
                text.extend_from_slice(&f.message.callsign.unwrap_or_default());
            }
            frames.len() as u32
        }
        Block::Modem { stream, .. } => {
            out_f.clear();
            let Some(s) = stream else { return 0 };
            s.process(&input[..n], out_f);
            out_f.len() as u32 / s.status().width as u32
        }
        Block::Bursts(r) => {
            rows.clear();
            out_f.clear();
            let bursts = r.process(&input[..n]);
            for b in bursts {
                let (first, runs) = (out_f.len() as f64, b.runs.len() as f64);
                let (level, snr) = (f64::from(b.level_db), f64::from(b.snr_db));
                rows.extend([b.at, b.hz, level, snr, f64::from(u8::from(b.cut)), first, runs]);
                out_f.extend_from_slice(&b.runs);
            }
            bursts.len() as u32
        }
        Block::Tx(_) | Block::Sky(_) | Block::Keyers(_) => 0,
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

#[no_mangle]
pub extern "C" fn ag_dsp_squelch(h: u32, open_db: f32, close_db: f32, hang_s: f32) -> u32 {
    let off = (open_db, close_db, hang_s) == (0.0, 0.0, 0.0);
    let rules = (!off).then_some(SquelchRules { open_db, close_db, hang_s });
    with(h, |s| match &mut s.block {
        Block::Nfm(r) => r.set_squelch(rules),
        Block::Am(r) => r.set_squelch(rules),
        _ => false,
    })
    .map_or(0, u32::from)
}

fn squelch<R>(h: u32, f: impl FnOnce(&mut Squelch) -> R) -> Option<R> {
    with(h, |s| match &mut s.block {
        Block::Nfm(r) => r.squelch_mut().map(f),
        Block::Am(r) => r.squelch_mut().map(f),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_squelch_force(h: u32, how: u32) -> u32 {
    let forced = [None, Some(false), Some(true)].get(how as usize).copied();
    forced.and_then(|to| squelch(h, |s| s.forced = to)).map_or(0, |()| 1)
}

#[no_mangle]
pub extern "C" fn ag_dsp_squelch_open(h: u32) -> u32 {
    squelch(h, |s| u32::from(s.heard().open)).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_squelch_noise(h: u32) -> f32 {
    squelch(h, |s| s.heard().noise_db).unwrap_or(f32::NAN)
}

fn afc<R>(h: u32, f: impl FnOnce(&mut Afc) -> R) -> Option<R> {
    with(h, |s| match &mut s.block {
        Block::Nfm(r) => Some(f(r.afc_mut())),
        Block::Am(r) => Some(f(r.afc_mut())),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_offset(h: u32) -> f32 {
    afc(h, |a| a.offset_hz() as f32).unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_afc(h: u32, reach_hz: f64, time_s: f64) -> u32 {
    let off = (reach_hz, time_s) == (0.0, 0.0);
    let rules = (!off).then_some(AfcRules { reach_hz, time_s });
    afc(h, |a| a.set_rules(rules)).map_or(0, u32::from)
}

#[no_mangle]
pub extern "C" fn ag_dsp_correct(h: u32, hz: f64) -> u32 {
    afc(h, |a| a.correct(hz)).map_or(0, |()| 1)
}

#[no_mangle]
pub extern "C" fn ag_dsp_correction(h: u32) -> f32 {
    afc(h, |a| a.correction_hz() as f32).unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_ctcss(h: u32, on: u32) -> u32 {
    with(h, |s| match &mut s.block {
        Block::Nfm(r) => {
            r.set_ctcss((on != 0).then(|| Ctcss::new(&TONES)).flatten());
            true
        }
        _ => false,
    })
    .map_or(0, u32::from)
}

#[no_mangle]
pub extern "C" fn ag_dsp_ctcss_hz(h: u32) -> f32 {
    with(h, |s| match &s.block {
        Block::Nfm(r) => r.tone_hz(),
        _ => None,
    })
    .flatten()
    .unwrap_or(0.0)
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
pub extern "C" fn ag_dsp_input_i8(h: u32, n: usize) -> *mut i8 {
    with(h, |s| {
        s.input_i8.resize(2 * n, 0);
        s.input_i8.as_mut_ptr()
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
pub extern "C" fn ag_dsp_run_i8(h: u32, n: usize) -> u32 {
    with(h, |s| {
        let n = n.min(s.input_i8.len() / 2);
        s.input.clear();
        s.input.extend(
            s.input_i8[..2 * n]
                .chunks_exact(2)
                .map(|p| C32::new(p[0] as f32 / 128.0, p[1] as f32 / 128.0)),
        );
        run_block(s, n)
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_output(h: u32) -> *const f32 {
    with(h, |s| match &mut s.block {
        Block::Spectrum(a) => a.last().map_or(core::ptr::null(), |l| l.db().as_ptr()),
        Block::Chan(_) | Block::Tx(_) | Block::Sky(_) | Block::Keyers(_) => s.out_c.as_ptr() as *const f32,
        Block::Wfm(_) | Block::Nfm(_) | Block::Am(_) | Block::Modem { .. } => s.out_f.as_ptr(),
        Block::ModeS(_) | Block::Bursts(_) => core::ptr::null(),
    })
    .unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_level(h: u32) -> f32 {
    with(h, |s| match &s.block {
        Block::Wfm(w) => w.level_db,
        Block::Nfm(r) => r.level_db,
        Block::Am(r) => r.level_db,
        Block::Modem { stream: Some(s), .. } => s.status().level_db as f32,
        _ => f32::NAN,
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

/// Refused for the handle itself: the rest are [`StreamError::code`].
const NO_MODEM: u32 = 6;

fn named(text: &[u8], len: u32) -> &str {
    core::str::from_utf8(&text[..(len as usize).min(text.len())]).unwrap_or("")
}

#[no_mangle]
pub extern "C" fn ag_dsp_modem_new(rate: u32, offset: f64) -> u32 {
    add(Block::Modem { rate, offset, stream: None })
}

#[no_mangle]
pub extern "C" fn ag_dsp_modem_open(h: u32, len: u32) -> u32 {
    with(h, |s| match &mut s.block {
        Block::Modem { rate, offset, stream } => match Stream::new(named(&s.text, len), *rate, *offset) {
            Ok(made) => {
                *stream = Some(Box::new(made));
                0
            }
            Err(e) => e.code(),
        },
        _ => NO_MODEM,
    })
    .unwrap_or(NO_MODEM)
}

#[no_mangle]
pub extern "C" fn ag_dsp_modem_set(h: u32, len: u32, value: f64) -> u32 {
    with(h, |s| match &mut s.block {
        Block::Modem { stream: Some(m), .. } => m.set(named(&s.text, len), value).map_or_else(StreamError::code, |()| 0),
        _ => NO_MODEM,
    })
    .unwrap_or(NO_MODEM)
}

#[no_mangle]
pub extern "C" fn ag_dsp_modem_status(h: u32) -> *const f64 {
    with(h, |s| match &s.block {
        Block::Modem { stream: Some(m), .. } => {
            s.rows.clear();
            s.rows.extend_from_slice(&Status::row(&m.status()));
            s.rows.as_ptr()
        }
        _ => core::ptr::null(),
    })
    .unwrap_or(core::ptr::null())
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
    with(h, |s| match &mut s.block {
        Block::Tx(t) => {
            t.set_noise(level_db, u64::from(seed));
            1
        }
        Block::Sky(s) => {
            s.set_noise(level_db, u64::from(seed));
            1
        }
        Block::Keyers(k) => {
            k.set_noise(level_db, u64::from(seed));
            1
        }
        _ => 0,
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_new(size: u32, bins: u32) -> u32 {
    SpectrumAnalyzer::new(size as usize, bins as usize)
        .map_or(0, |a| add(Block::Spectrum(Box::new(a))))
}

fn spectrum<R>(h: u32, f: impl FnOnce(&mut SpectrumAnalyzer, &mut Vec<f64>) -> R) -> Option<R> {
    with(h, |s| match &mut s.block {
        Block::Spectrum(a) => Some(f(a, &mut s.rows)),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_take(h: u32) -> u32 {
    spectrum(h, |a, _| a.take().map_or(0, |s| s.db().len() as u32)).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_averages(h: u32) -> u32 {
    spectrum(h, |a, _| a.last().map_or(0, |s| s.averages())).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_floor(h: u32) -> f32 {
    spectrum(h, |a, _| a.last().map_or(f32::NAN, |s| s.floor_db())).unwrap_or(f32::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_local_floor(h: u32, points: u32, reach: f64, rank: f64) -> u32 {
    let rules = if (points, reach, rank) == (0, 0.0, 0.0) {
        FloorRules::default()
    } else {
        FloorRules { points: points as usize, reach, rank }
    };
    spectrum(h, |a, _| {
        let floor = LocalFloor::new(a.size(), rules);
        a.last().zip(floor).map_or(0, |(s, mut f)| {
            s.refloor(&mut f);
            s.floor().len() as u32
        })
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_floor_data(h: u32) -> *mut f32 {
    spectrum(h, |a, _| a.last().map_or(core::ptr::null_mut(), |s| s.floor_mut().as_mut_ptr()))
        .unwrap_or(core::ptr::null_mut())
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_dropped(h: u32) -> u32 {
    spectrum(h, |a, _| a.dropped().min(u64::from(u32::MAX)) as u32).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_peaks(
    h: u32,
    count: u32,
    min_separation: u32,
    margin_db: f32,
) -> u32 {
    let rules = PeakRules {
        count: count as usize,
        min_separation: min_separation as usize,
        margin_db,
    };
    spectrum(h, |a, out| {
        out.clear();
        if let Some(s) = a.last() {
            s.peaks(rules, |p| {
                let refined = p.refined.unwrap_or(f64::NAN);
                out.extend([p.bin as f64, p.centre, f64::from(p.db), refined]);
            });
        }
        (out.len() / 4) as u32
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_spectrum_peaks_data(h: u32) -> *const f64 {
    spectrum(h, |_, out| out.as_ptr()).unwrap_or(core::ptr::null())
}

/// What a receiver's last run gave its host to read.
struct Rows<'a> {
    rows: &'a [f64],
    status: &'a [f64],
    text: &'a [u8],
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_new(rate: u32, offset: f64) -> u32 {
    ModeSReceiver::new(rate, offset).map_or(0, |r| add(Block::ModeS(Box::new(r))))
}

fn mode_s<R>(h: u32, f: impl FnOnce(&mut ModeSReceiver, &Rows) -> R) -> Option<R> {
    with(h, |s| match &mut s.block {
        Block::ModeS(r) => Some(f(r, &Rows { rows: &s.rows, status: &s.status, text: &s.text })),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_rows(h: u32) -> *const f64 {
    mode_s(h, |_, out| out.rows.as_ptr()).unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_status(h: u32) -> *const f64 {
    mode_s(h, |_, out| out.status.as_ptr()).unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_status_columns() -> u32 {
    mode_s::STATUS.len() as u32
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_reference(h: u32, lat: f64, lon: f64) -> u32 {
    mode_s(h, |r, _| u32::from(r.set_reference(Some((lat, lon))))).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_text(h: u32) -> *const u8 {
    mode_s(h, |_, out| out.text.as_ptr()).unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_count(h: u32, what: u32) -> f64 {
    mode_s(h, |r, _| {
        let c = r.counts();
        match what {
            0 => c.preambles as f64,
            1 => c.frames as f64,
            2 => c.repaired as f64,
            3 => c.doubtful as f64,
            4 => c.unproven as f64,
            5 => c.interrogated as f64,
            6 => c.unmended as f64,
            _ => f64::NAN,
        }
    })
    .unwrap_or(f64::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_mode_s_latency(h: u32) -> u32 {
    mode_s(h, |r, _| r.latency() as u32).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_sky_new(rate: u32, offset: f64) -> u32 {
    let band = f64::from(rate) / 2.0;
    if !(mode_s::RATES.0..=mode_s::RATES.1).contains(&rate) || !(offset.abs() < band) {
        return 0;
    }
    add(Block::Sky(Box::new(Squitters::new(f64::from(rate), offset))))
}

#[no_mangle]
#[allow(clippy::too_many_arguments)] // plain numbers: a C caller has no struct of this crate's
pub extern "C" fn ag_dsp_sky_add(
    h: u32,
    icao: u32,
    category: u32,
    lat: f64,
    lon: f64,
    altitude_ft: f64,
    speed_kt: f64,
    track_deg: f64,
    vertical_fpm: f64,
    level_db: f64,
    carrier_hz: f64,
) -> u32 {
    with(h, |s| {
        let Block::Sky(sky) = &mut s.block else {
            return 0;
        };
        let mut callsign = [b' '; 8];
        for (to, &c) in callsign.iter_mut().zip(&s.text) {
            *to = c;
        }
        let craft = Aircraft {
            icao,
            callsign,
            category: category as u8,
            lat,
            lon,
            altitude_ft,
            speed_kt,
            track_deg,
            vertical_fpm,
            level_db,
            carrier_hz,
        };
        if category > 0xFF || !craft.can_be_sent() {
            return 0;
        }
        sky.add(craft);
        1
    })
    .unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_sky_sent(h: u32) -> f64 {
    with(h, |s| match &s.block {
        Block::Sky(sky) => sky.sent() as f64,
        _ => f64::NAN,
    })
    .unwrap_or(f64::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_burst_new(rate: u32) -> u32 {
    BurstReceiver::new(rate).map_or(0, |r| add(Block::Bursts(Box::new(r))))
}

fn bursts<R>(h: u32, f: impl FnOnce(&BurstReceiver, &[f64], &[f32]) -> R) -> Option<R> {
    with(h, |s| match &s.block {
        Block::Bursts(r) => Some(f(r, &s.rows, &s.out_f)),
        _ => None,
    })
    .flatten()
}

#[no_mangle]
pub extern "C" fn ag_dsp_burst_rows(h: u32) -> *const f64 {
    bursts(h, |_, rows, _| rows.as_ptr()).unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_burst_runs(h: u32) -> *const f32 {
    bursts(h, |_, _, runs| runs.as_ptr()).unwrap_or(core::ptr::null())
}

#[no_mangle]
pub extern "C" fn ag_dsp_burst_count(h: u32, what: u32) -> f64 {
    bursts(h, |r, _, _| match what {
        0 => r.counts().opened as f64,
        1 => r.counts().bursts as f64,
        _ => f64::NAN,
    })
    .unwrap_or(f64::NAN)
}

#[no_mangle]
pub extern "C" fn ag_dsp_burst_latency(h: u32) -> u32 {
    bursts(h, |r, _, _| r.latency() as u32).unwrap_or(0)
}

#[no_mangle]
pub extern "C" fn ag_dsp_keyers_new(rate: u32) -> u32 {
    if !(burst::RATES.0..=burst::RATES.1).contains(&rate) {
        return 0;
    }
    add(Block::Keyers(Box::new(Keyers::new(f64::from(rate)))))
}

#[no_mangle]
pub extern "C" fn ag_dsp_keyers_add(
    h: u32,
    hz: f64,
    level_db: f64,
    first_s: f64,
    every_s: f64,
    runs: u32,
) -> u32 {
    with(h, |s| {
        let Block::Keyers(k) = &mut s.block else {
            return 0;
        };
        let written = s.input.iter().flat_map(|c| [c.re, c.im]);
        let runs: Vec<f32> = written.take(runs as usize).collect();
        u32::from(k.add(Keyer { hz, level_db, runs, first_s, every_s }))
    })
    .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::super::squitter::{crc24, tests::hex};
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

    /// The host's samples come through this door unread, so the door is where it has to hold.
    #[test]
    fn a_bad_sample_from_the_host_silences_no_receiver() {
        let station = |m, deviation| {
            let mut iq = Vec::new();
            synth::Transmitter::new(400_000.0, m, 0.0, -20.0, 1_000.0, deviation).process(400_000, &mut iq);
            iq
        };
        use synth::Modulation::{Am, Nfm, Wfm};
        let receivers = [
            (ag_dsp_wfm_new(400_000, 0.0, 50.0, fm::CHANNEL_PASS, fm::CHANNEL_STOP), station(Wfm, 40_000.0)),
            (ag_dsp_nfm_new(400_000, 0.0, 6_000.0, 5_000.0, 3_000.0), station(Nfm, 2_500.0)),
            (ag_dsp_am_new(400_000, 0.0, 9_000.0), station(Am, 0.5)),
        ];
        for (k, (h, mut iq)) in receivers.into_iter().enumerate() {
            assert_ne!(h, 0);
            iq[100_000] = C32::new(f32::NAN, 0.0);
            iq[100_001] = C32::new(0.0, f32::INFINITY);
            let mut last = 0.0;
            for block in iq.chunks(40_000) {
                write_f32(h, block);
                let n = ag_dsp_run(h, block.len()) as usize;
                assert!(n > 0);
                // SAFETY: the output holds the n samples the run just gave.
                let out = unsafe { core::slice::from_raw_parts(ag_dsp_output(h), n) };
                assert!(out.iter().all(|v| v.is_finite()), "{k}");
                last = out.iter().fold(0f32, |a, v| a.max(v.abs()));
            }
            assert!(last > 0.1 && ag_dsp_level(h).is_finite(), "{k}: {last}");
            ag_dsp_free(h);
        }
    }

    #[test]
    fn a_parameter_that_is_no_number_is_refused() {
        for bad in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            let (p, s) = (fm::CHANNEL_PASS, fm::CHANNEL_STOP);
            assert_eq!(ag_dsp_chan_new(400_000, bad, p, s), 0, "{bad}");
            assert_eq!(ag_dsp_wfm_new(400_000, bad, 50.0, p, s), 0, "{bad}");
            assert_eq!(ag_dsp_wfm_new(400_000, 0.0, bad, p, s), 0, "{bad}");
            assert_eq!(ag_dsp_nfm_new(400_000, bad, 6_000.0, 5_000.0, 3_000.0), 0, "{bad}");
            assert_eq!(ag_dsp_nfm_new(400_000, 0.0, 6_000.0, bad, 3_000.0), 0, "{bad}");
            assert_eq!(ag_dsp_am_new(400_000, bad, 9_000.0), 0, "{bad}");
            // a modem is told what to receive later, and refuses then
            let h = ag_dsp_modem_new(400_000, bad);
            for name in ["am", "usb", "qpsk"] {
                // SAFETY: ag_dsp_text made room for the name's bytes.
                unsafe { core::ptr::copy_nonoverlapping(name.as_ptr(), ag_dsp_text(h, name.len()), name.len()) };
                assert_eq!(ag_dsp_modem_open(h, name.len() as u32), StreamError::Plan.code(), "{name}, {bad}");
            }
            ag_dsp_free(h);
        }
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
    fn an_offset_and_a_tone_through_the_abi() {
        use crate::dsp::synth;
        let sound = synth::tones(&[88.5], 0.3, 4e5, 480_000);
        let iq = synth::fm(&sound, 4e5, 800.0, 2_500.0, -30.0);
        let h = ag_dsp_nfm_new(400_000, 0.0, 6_000.0, 2_500.0, 3_500.0);
        assert_eq!((ag_dsp_squelch(h, 6.0, 4.0, 0.25), ag_dsp_afc(h, 2_500.0, 0.2), ag_dsp_ctcss(h, 1)), (1, 1, 1));
        write_f32(h, &iq);
        ag_dsp_run(h, iq.len());
        assert!((ag_dsp_offset(h) - 800.0).abs() < 30.0 && (ag_dsp_correction(h) - 800.0).abs() < 30.0);
        assert_eq!(ag_dsp_ctcss_hz(h), 88.5);
        assert_eq!((ag_dsp_afc(h, 9_999.0, 0.2), ag_dsp_afc(h, 0.0, 0.0), ag_dsp_ctcss(h, 0)), (0, 1, 1));
        assert_eq!((ag_dsp_correct(h, -200.0), ag_dsp_correction(h), ag_dsp_ctcss_hz(h)), (1, -200.0, 0.0));
        ag_dsp_free(h);
        let w = ag_dsp_wfm_new(2_000_000, 0.0, 50.0, 110_000.0, 170_000.0);
        assert!(ag_dsp_offset(w).is_nan() && ag_dsp_correction(w).is_nan());
        assert_eq!((ag_dsp_afc(w, 1.0, 1.0), ag_dsp_correct(w, 1.0), ag_dsp_ctcss(w, 1)), (0, 0, 0));
        ag_dsp_free(w);
    }

    #[test]
    fn a_squelch_through_the_abi() {
        let mut hiss = vec![C32::default(); 200_000];
        crate::dsp::synth::add_noise(&mut hiss, -50.0, 1);
        let nfm = ag_dsp_nfm_new(2_000_000, 0.0, 6_000.0, 2_500.0, 3_500.0);
        let am = ag_dsp_am_new(2_000_000, 0.0, 10_000.0);
        for h in [nfm, am] {
            let loudest = || {
                write_f32(h, &hiss);
                let n = ag_dsp_run(h, hiss.len()) as usize;
                // SAFETY: the output holds n values until the next run on h.
                let y = unsafe { core::slice::from_raw_parts(ag_dsp_output(h), n) };
                y[n / 2..].iter().fold(0.0f32, |a, v| a.max(v.abs()))
            };
            assert!(ag_dsp_squelch_noise(h).is_nan() && ag_dsp_squelch_force(h, 1) == 0);
            assert!(loudest() > 0.1);
            assert_eq!(ag_dsp_squelch(h, 6.0, 4.0, 0.25), 1);
            assert!(loudest() < 1e-3 && ag_dsp_squelch_open(h) == 0);
            assert!(ag_dsp_squelch_noise(h).abs() < 4.0);
            assert_eq!(ag_dsp_squelch(h, 4.0, 6.0, 0.25), 0, "it would close above where it opens");
            assert_eq!((ag_dsp_squelch_force(h, 3), ag_dsp_squelch_force(h, 2)), (0, 1));
            assert!(loudest() > 0.1 && ag_dsp_squelch_open(h) == 1);
            assert_eq!(ag_dsp_squelch_force(h, 1), 1);
            loudest();
            loudest();
            loudest();
            assert!(loudest() == 0.0 && ag_dsp_squelch_open(h) == 0);
            assert_eq!(ag_dsp_squelch(h, 0.0, 0.0, 0.0), 1);
            assert!(loudest() > 0.1 && ag_dsp_squelch_noise(h).is_nan());
            ag_dsp_free(h);
        }
        let w = ag_dsp_wfm_new(2_000_000, 0.0, 50.0, 110_000.0, 170_000.0);
        for other in [w, 9_999] {
            assert_eq!((ag_dsp_squelch(other, 6.0, 4.0, 0.25), ag_dsp_squelch_open(other)), (0, 0));
        }
        ag_dsp_free(w);
    }

    #[test]
    fn a_spectrum_through_the_abi() {
        let (size, bins) = (4096usize, 1024usize);
        // half of full scale at +1/8 of the rate and a fiftieth at the lowest frequency, on the
        // 8-bit grid all three inputs hold exactly
        let grid: Vec<[i8; 2]> = (0..3 * size)
            .map(|i| {
                let w = core::f64::consts::TAU * i as f64 / 8.0;
                let edge = if i % 2 == 0 { 3.0 } else { -3.0 };
                [(64.0 * w.cos() + edge).round() as i8, (64.0 * w.sin()).round() as i8]
            })
            .collect();
        let iq: Vec<C32> = grid
            .iter()
            .map(|v| C32::new(f32::from(v[0]) / 128.0, f32::from(v[1]) / 128.0))
            .collect();
        let mut want = SpectrumAnalyzer::new(size, bins).unwrap();
        want.process(&iq);
        let want = want.take().unwrap();

        let h = ag_dsp_spectrum_new(size as u32, bins as u32);
        assert_ne!(h, 0);
        // nothing yet
        assert_eq!(ag_dsp_spectrum_take(h), 0);
        assert_eq!(ag_dsp_spectrum_averages(h), 0);
        assert_eq!(ag_dsp_spectrum_peaks(h, 5, 8, 6.0), 0);
        assert!(ag_dsp_spectrum_floor(h).is_nan() && ag_dsp_output(h).is_null());
        assert_eq!(ag_dsp_spectrum_local_floor(h, 0, 0.0, 0.0), 0);
        assert!(ag_dsp_spectrum_floor_data(h).is_null());
        for kind in 0..3 {
            let mut blocks = 0;
            for c in grid.chunks(5000) {
                let n = c.len();
                blocks += match kind {
                    0 => {
                        let p = ag_dsp_input_i8(h, n);
                        // SAFETY: room for n pairs of int8 at p.
                        unsafe { core::ptr::copy_nonoverlapping(c.as_ptr() as *const i8, p, 2 * n) };
                        ag_dsp_run_i8(h, n)
                    }
                    1 => {
                        let p = ag_dsp_input_i16(h, n);
                        // SAFETY: room for 2 * n int16 values at p.
                        let ints = unsafe { core::slice::from_raw_parts_mut(p, 2 * n) };
                        for (to, v) in ints.iter_mut().zip(c.iter().flatten()) {
                            *to = i16::from(*v) * 256;
                        }
                        ag_dsp_run_i16(h, n)
                    }
                    _ => {
                        let c: Vec<C32> = c
                            .iter()
                            .map(|v| C32::new(f32::from(v[0]) / 128.0, f32::from(v[1]) / 128.0))
                            .collect();
                        write_f32(h, &c);
                        ag_dsp_run(h, n)
                    }
                };
            }
            assert_eq!(blocks, 3, "{kind}");
            assert_eq!(ag_dsp_spectrum_take(h) as usize, bins, "{kind}");
            // SAFETY: the output holds `bins` values until the next take on h.
            let got = unsafe { core::slice::from_raw_parts(ag_dsp_output(h), bins) };
            assert_eq!(got, want.db(), "{kind}");
            assert_eq!(ag_dsp_spectrum_averages(h), 3);
            assert_eq!(ag_dsp_spectrum_floor(h), want.floor_db());
        }
        assert_eq!(ag_dsp_spectrum_peaks(h, 2, 8, 6.0), 2);
        // SAFETY: the two peaks found are 4 f64 each, until the next search on h.
        let p = unsafe { core::slice::from_raw_parts(ag_dsp_spectrum_peaks_data(h), 8) };
        assert_eq!((p[0], p[1]), (640.0, 640.5 / 1024.0 - 0.5));
        assert!((p[2] + 6.02).abs() < 0.05 && (p[3] - 0.125).abs() < 1e-6, "{p:?}");
        assert!(p[4] == 0.0 && p[7].is_nan(), "{p:?}");

        // the floor as a curve: flat, then measured, then the host's own
        let floor = |h| {
            // SAFETY: the curve holds `bins` values until the next take on h.
            unsafe { core::slice::from_raw_parts_mut(ag_dsp_spectrum_floor_data(h), bins) }
        };
        assert_eq!(floor(h), vec![want.floor_db(); bins]);
        for (points, reach, rank) in [(1, 0.25, 0.2), (33, 2.0, 0.2), (33, 0.25, 0.9)] {
            assert_eq!(ag_dsp_spectrum_local_floor(h, points, reach, rank), 0);
        }
        assert_eq!(floor(h), vec![want.floor_db(); bins], "refused rules change nothing");
        want.refloor(&mut LocalFloor::new(size, FloorRules::default()).unwrap());
        assert_eq!(ag_dsp_spectrum_local_floor(h, 0, 0.0, 0.0) as usize, bins);
        assert_eq!(floor(h), want.floor());
        want.refloor(&mut LocalFloor::new(size, FloorRules { points: 9, reach: 0.5, rank: 0.3 }).unwrap());
        assert_eq!(ag_dsp_spectrum_local_floor(h, 9, 0.5, 0.3) as usize, bins);
        assert_eq!(floor(h), want.floor());
        floor(h).fill(0.0);
        assert_eq!(ag_dsp_spectrum_peaks(h, 5, 8, 6.0), 0, "nothing stands above full scale");

        write_f32(h, &vec![C32::new(f32::NAN, 0.0); size]);
        assert_eq!((ag_dsp_run(h, size), ag_dsp_spectrum_dropped(h)), (0, 1));
        assert_eq!(ag_dsp_spectrum_take(h), 0);
        assert_eq!(ag_dsp_spectrum_averages(h), 3, "the last take stays readable");
        assert!(ag_dsp_level(h).is_nan() && ag_dsp_set_width(h, 1e5) == 0);
        ag_dsp_free(h);

        for (size, bins) in [(1000, 100), (4096, 1000), (4096, 0), (32, 32)] {
            assert_eq!(ag_dsp_spectrum_new(size, bins), 0, "{size} {bins}");
        }
        let c = ag_dsp_chan_new(2_000_000, 0.0, 110_000.0, 170_000.0);
        for other in [c, 9_999] {
            assert_eq!(ag_dsp_spectrum_take(other), 0);
            assert_eq!(ag_dsp_spectrum_averages(other), 0);
            assert_eq!(ag_dsp_spectrum_dropped(other), 0);
            assert_eq!(ag_dsp_spectrum_peaks(other, 5, 8, 6.0), 0);
            assert!(ag_dsp_spectrum_floor(other).is_nan());
            assert_eq!(ag_dsp_spectrum_local_floor(other, 0, 0.0, 0.0), 0);
            assert!(ag_dsp_spectrum_floor_data(other).is_null());
            assert!(ag_dsp_spectrum_peaks_data(other).is_null());
        }
        ag_dsp_free(c);
        assert!(ag_dsp_input_i8(9_999, 4).is_null());
        assert_eq!(ag_dsp_run_i8(9_999, 4), 0);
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

    #[test]
    fn a_sky_through_the_abi_is_read_by_the_mode_s_receiver() {
        const RATE: u32 = 2_400_000;
        let sky = ag_dsp_sky_new(RATE, 1e5);
        assert_ne!(sky, 0);
        let add = |icao: u32, category: u32, lat: f64, speed: f64| {
            let name = b"sim 42";
            let p = ag_dsp_text(sky, name.len());
            // SAFETY: ag_dsp_text made room for name.len() bytes at p.
            unsafe { core::ptr::copy_nonoverlapping(name.as_ptr(), p, name.len()) };
            ag_dsp_sky_add(sky, icao, category, lat, 14.4, 3_000.0, speed, 90.0, 640.0, -12.0, 0.0)
        };
        assert_eq!(add(0xABCDEF, 0xA1, 50.1, 250.0), 1);
        for (icao, category, lat, speed) in [
            (1 << 24, 0xA1, 50.0, 250.0),
            (1, 0x1A1, 50.0, 250.0),
            (1, 0x91, 50.0, 250.0),
            (1, 0xA1, 90.1, 250.0),
            (1, 0xA1, f64::NAN, 250.0),
            (1, 0xA1, 50.0, 1_500.0),
        ] {
            assert_eq!(add(icao, category, lat, speed), 0, "{icao} {category} {lat} {speed}");
        }
        assert_eq!(ag_dsp_tx_noise(sky, -45.0, 3), 1);

        let rx = ag_dsp_mode_s_new(RATE, 1e5);
        let (mut rows, mut text) = (Vec::new(), Vec::new());
        for _ in 0..14 {
            let n = ag_dsp_run(sky, RATE as usize / 10) as usize;
            assert_eq!(n, RATE as usize / 10);
            // SAFETY: the sky's output holds n complex samples until its next run.
            let iq = unsafe { core::slice::from_raw_parts(ag_dsp_output(sky) as *const C32, n) };
            write_f32(rx, &iq.to_vec());
            let k = ag_dsp_run(rx, n) as usize;
            // SAFETY: k rows of 20 numbers and k times 22 bytes, until the next run on rx.
            unsafe {
                rows.extend_from_slice(core::slice::from_raw_parts(ag_dsp_mode_s_rows(rx), 20 * k));
                text.extend_from_slice(core::slice::from_raw_parts(ag_dsp_mode_s_text(rx), 22 * k));
            }
        }
        let rows: Vec<&[f64]> = rows.chunks_exact(20).collect();
        let text: Vec<&[u8]> = text.chunks_exact(22).collect();
        assert_eq!(rows.len() as f64, ag_dsp_mode_s_count(rx, 1));
        assert!(rows.len() as f64 >= ag_dsp_sky_sent(sky) - 1.0 && rows.len() >= 5, "{}", rows.len());
        assert!(rows.iter().all(|r| r[1] == 17.0 && r[2] == f64::from(0xABCDEF) && r[4] == 14.0));
        assert!(rows.windows(2).all(|w| w[0][0] < w[1][0]), "in the order they were sent");
        assert!(text.iter().all(|t| t[..4] == [0x8D, 0xAB, 0xCD, 0xEF]));
        let of = |tc: f64| (0..rows.len()).rev().find(|&i| rows[i][3] == tc).unwrap();
        let (name, at, speed) = (of(4.0), of(11.0), of(19.0));
        assert_eq!((rows[name][8], &text[name][14..]), (f64::from(0xA1), &b"SIM 42  "[..]));
        assert!(rows[name][9].is_nan() && rows[name][13].is_nan() && rows[name][17].is_nan());
        assert_eq!((rows[at][9], rows[at][10], &text[at][14..]), (3_000.0, 0.0, &[0; 8][..]));
        assert!((rows[at][11] - 50.1).abs() < 1e-4 && (rows[at][12] - 14.4).abs() < 3e-3);
        assert!((rows[speed][13] - 250.0).abs() < 1.0 && (rows[speed][14] - 90.0).abs() < 0.2);
        assert_eq!((rows[speed][15], rows[speed][16]), (640.0, 0.0));
        assert!(ag_dsp_mode_s_count(rx, 0) >= rows.len() as f64);
        assert!(ag_dsp_mode_s_count(rx, 2) <= rows.len() as f64);
        assert!((3..7).all(|what| ag_dsp_mode_s_count(rx, what) >= 0.0));
        assert!(ag_dsp_mode_s_count(rx, 7).is_nan() && ag_dsp_mode_s_latency(rx) > 4096);
        assert!(ag_dsp_output(rx).is_null() && ag_dsp_level(rx).is_nan());

        for other in [sky, 9_999] {
            assert!(ag_dsp_mode_s_rows(other).is_null() && ag_dsp_mode_s_text(other).is_null());
            assert!(ag_dsp_mode_s_count(other, 0).is_nan() && ag_dsp_mode_s_latency(other) == 0);
        }
        for other in [rx, 9_999] {
            assert_eq!(ag_dsp_sky_add(other, 1, 0xA1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0), 0);
            assert!(ag_dsp_sky_sent(other).is_nan() && ag_dsp_tx_noise(other, -40.0, 1) == 0);
        }
        ag_dsp_free(rx);
        ag_dsp_free(sky);
        assert_eq!(ag_dsp_mode_s_new(1_000_000, 0.0), 0);
        assert_eq!(ag_dsp_sky_new(1_000_000, 0.0), 0);
        assert_eq!(ag_dsp_sky_new(RATE, 1.2e6), 0);
    }

    /// Send frames given in hexadecimal to a receiver, a quarter of a millisecond apart: of each its
    /// 20 columns and those of its status, `None` where one is NaN.
    fn heard(rx: u32, frames: &[String]) -> Vec<(Vec<Option<f64>>, Vec<Option<f64>>)> {
        const RATE: f64 = 2_400_000.0;
        let gap = 600;
        let mut iq = vec![C32::default(); gap * (frames.len() + 1) + ag_dsp_mode_s_latency(rx) as usize];
        for (k, f) in frames.iter().enumerate() {
            let bytes = hex(f);
            let mut frame = [0; LONG];
            frame[..bytes.len()].copy_from_slice(&bytes);
            let start = (gap * k) as f64 + 100.3;
            synth::Burst { frame, len: bytes.len(), start, level_db: -10.0, carrier_hz: 0.0, phase: 0.1 }
                .add_to(&mut iq, 0, RATE);
        }
        write_f32(rx, &iq);
        let n = ag_dsp_run(rx, iq.len()) as usize;
        assert_eq!(n, frames.len(), "{frames:?}");
        let columns = ag_dsp_mode_s_status_columns() as usize;
        // SAFETY: n rows of each until the next run on rx.
        let (rows, status) = unsafe {
            (core::slice::from_raw_parts(ag_dsp_mode_s_rows(rx), 20 * n),
                core::slice::from_raw_parts(ag_dsp_mode_s_status(rx), columns * n))
        };
        let said = |row: &[f64]| row.iter().map(|&v| (!v.is_nan()).then_some(v)).collect();
        rows.chunks_exact(20).zip(status.chunks_exact(columns)).map(|(r, s)| (said(r), said(s))).collect()
    }

    const ICAO: u32 = 0xABCDEF;

    fn written(bytes: &[u8]) -> String {
        bytes.iter().map(|b| format!("{b:02X}")).collect()
    }

    /// A squitter of the invented aircraft: fields of so many bits, each with its value, in order.
    fn squitter(fields: &[(u32, u64)]) -> String {
        assert_eq!(fields.iter().map(|f| f.0).sum::<u32>(), 56);
        written(&synth::extended_squitter(ICAO, fields.iter().fold(0, |v, &(len, x)| v << len | x)))
    }

    /// Its reply of format 5 with this flight status and identity code.
    fn reply(status: u8, code: u16) -> String {
        let [a, b] = code.to_be_bytes();
        let data = [5 << 3 | status, 0, a, b];
        written(&data) + &format!("{:06X}", crc24(&data) ^ ICAO)
    }

    #[test]
    fn every_column_of_the_status_is_there_when_it_is_said_and_no_number_when_it_is_not() {
        let rx = ag_dsp_mode_s_new(2_400_000, 0.0);
        assert_eq!(ag_dsp_mode_s_status_columns(), 10);
        let (yes, no) = (Some(1.0), Some(0.0));
        let emergency = |state, squawk| squitter(&[(5, 28), (3, 1), (3, state), (13, squawk), (32, 0)]);
        let surface = |speed, valid, track| squitter(&[(5, 6), (7, speed), (1, valid), (7, track), (1, 0), (35, 0)]);
        let aloft = |status| squitter(&[(5, 11), (2, status), (1, 0), (12, 0xC38), (36, 0)]);
        let target = |altitude, valid, heading| squitter(&[(5, 29), (2, 1), (2, 0), (11, altitude), (9, 0),
            (1, valid), (9, heading), (17, 0)]);
        // squawk, ground, speed, track, emergency, flight status, alert, ident, altitude, heading
        let mut want = vec![
            // a callsign from an aircraft whose transponder says it flies
            ("8D4840D6202CC371C32CE0576098".to_owned(), [None, no, None, None, None, None, None, None, None, None]),
            (surface(39, 1, 32), [None, yes, Some(15.0), Some(90.0), None, None, None, None, None, None]),
            // standing still, and heading north, are numbers
            (surface(1, 1, 0), [None, yes, no, no, None, None, None, None, None, None]),
            (surface(0, 0, 32), [None, yes, None, None, None, None, None, None, None, None]),
            (emergency(5, 0x0AA2), [Some(7500.0), no, None, None, Some(5.0), None, None, None, None, None]),
            (emergency(0, 0), [None, no, None, None, no, None, None, None, None, None]),
            (emergency(7, 0), [None, no, None, None, None, None, None, None, None, None]),
            (aloft(0), [None, no, None, None, None, None, no, no, None, None]),
            (aloft(1), [None, no, None, None, None, None, yes, None, None, None]),
            (aloft(3), [None, no, None, None, None, None, no, yes, None, None]),
            (target(1126, 1, 384), [None, no, None, None, None, None, None, None, Some(36_000.0), Some(270.0)]),
            (target(1, 1, 0), [None, no, None, None, None, None, None, None, no, no]),
            (target(0, 0, 384), [None, no, None, None, None, None, None, None, None, None]),
            // a squawk of 0000 is one
            (reply(0, 0), [no, no, None, None, None, no, no, no, None, None]),
            (reply(0, 0x0AAA), [Some(7700.0), no, None, None, yes, no, no, no, None, None]),
        ];
        for (code, ground, alert, ident) in [(1, yes, no, no), (2, no, yes, no), (3, yes, yes, no),
            (4, None, yes, yes), (5, None, no, yes), (6, None, None, None), (7, None, None, None)] {
            want.push((reply(code, 0), [no, ground, None, None, None, Some(f64::from(code)), alert, ident, None, None]));
        }
        let frames: Vec<String> = want.iter().map(|w| w.0.clone()).collect();
        let got = heard(rx, &frames);
        for ((row, status), (frame, want)) in got.iter().zip(&want) {
            assert_eq!(status, want, "{frame}");
            // the row of 20 has no column for any of it
            assert_eq!(row.len(), 20);
            assert!(row[13].is_none() && row[14].is_none(), "{frame}");
        }
        // the next run's rows take their place
        assert_eq!(heard(rx, &frames[1..2])[0].1, want[1].1);
        ag_dsp_free(rx);
        let sky = ag_dsp_sky_new(2_400_000, 0.0);
        for other in [0, sky, rx, u32::MAX] {
            assert!(ag_dsp_mode_s_status(other).is_null());
        }
        ag_dsp_free(sky);
    }

    #[test]
    fn a_receiver_told_where_it_stands_places_an_aircraft_on_the_ground() {
        const GROUND: &str = "8C4841753A8A35323FAEBDAC702D";
        let rx = ag_dsp_mode_s_new(2_400_000, 0.0);
        let place = || {
            let row = &heard(rx, &[GROUND.to_owned()])[0].0;
            row[11].zip(row[12])
        };
        assert_eq!(place(), None, "eight places fit");
        // refused, and nothing changes
        let bad = [(90.1, 4.0), (-90.1, 4.0), (52.0, 180.1), (52.0, -180.1), (f64::NAN, 4.0), (52.0, f64::NAN),
            (f64::INFINITY, 4.0), (52.0, f64::NEG_INFINITY)];
        assert!(bad.iter().all(|&(lat, lon)| ag_dsp_mode_s_reference(rx, lat, lon) == 0));
        assert_eq!(place(), None);
        assert_eq!(ag_dsp_mode_s_reference(rx, 51.99, 4.375), 1);
        assert!(bad.iter().all(|&(lat, lon)| ag_dsp_mode_s_reference(rx, lat, lon) == 0));
        let (lat, lon) = place().unwrap();
        assert!((lat - 52.320607).abs() < 1e-5 && (lon - 4.734735).abs() < 1e-5, "{lat} {lon}");
        // what it was told is in no row
        let (row, status) = heard(rx, &[GROUND.to_owned()]).remove(0);
        assert!(row.iter().chain(&status).flatten().all(|&v| v != 51.99 && v != 4.375));
        // the ends of the Earth are on it
        assert!([(90.0, 180.0), (-90.0, -180.0)].iter().all(|&(lat, lon)| ag_dsp_mode_s_reference(rx, lat, lon) == 1));
        ag_dsp_free(rx);
        let sky = ag_dsp_sky_new(2_400_000, 0.0);
        for other in [0, sky, rx, u32::MAX] {
            assert_eq!(ag_dsp_mode_s_reference(other, 51.99, 4.375), 0);
        }
        ag_dsp_free(sky);
    }

    #[test]
    fn a_remote_through_the_abi_is_read_by_the_burst_receiver() {
        const RATE: u32 = 1_000_000;
        let air = ag_dsp_keyers_new(RATE);
        let sent: Vec<f32> = (0..61).map(|i| [350.0, 1_050.0, 1_050.0, 350.0][i % 4]).collect();
        let put = |hz: f64, every: f64, runs: usize| {
            let p = ag_dsp_input(air, sent.len().div_ceil(2));
            // SAFETY: ag_dsp_input made room for as many pairs of floats at p.
            unsafe { core::ptr::copy_nonoverlapping(sent.as_ptr(), p, sent.len()) };
            ag_dsp_keyers_add(air, hz, -20.0, 0.02, every, runs as u32)
        };
        assert_eq!(put(1.5e5, 0.1, sent.len()), 1);
        for (hz, every, runs) in [(6e5, 0.1, 61), (0.0, 0.01, 61), (0.0, -1.0, 61), (0.0, 0.1, 0), (f64::NAN, 0.1, 61)] {
            assert_eq!(put(hz, every, runs), 0, "{hz} {every} {runs}");
        }
        assert_eq!(ag_dsp_tx_noise(air, -50.0, 3), 1);
        let rx = ag_dsp_burst_new(RATE);
        let (mut got, mut opened) = (0, 0.0);
        for _ in 0..10 {
            let n = ag_dsp_run(air, RATE as usize / 20) as usize;
            // SAFETY: the band's output holds n complex samples until its next run.
            let iq = unsafe { core::slice::from_raw_parts(ag_dsp_output(air) as *const C32, n) };
            write_f32(rx, &iq.to_vec());
            let k = ag_dsp_run(rx, n) as usize;
            // SAFETY: k rows of 7 numbers, and the runs they count, until the next run on rx.
            let rows = unsafe { core::slice::from_raw_parts(ag_dsp_burst_rows(rx), 7 * k) };
            for r in rows.chunks_exact(7) {
                let runs = unsafe {
                    core::slice::from_raw_parts(ag_dsp_burst_runs(rx).add(r[5] as usize), r[6] as usize)
                };
                assert!((r[0] - 0.02 - 0.1 * f64::from(got)).abs() < 2e-5, "{r:?}");
                assert!((r[1] - 1.5e5).abs() < 60.0 && (r[2] + 20.0).abs() < 1.0 && r[3] > 20.0, "{r:?}");
                assert_eq!((r[4], runs.len()), (0.0, sent.len()));
                assert!(runs.iter().zip(&sent).all(|(a, b)| (a - b).abs() < 8.0));
                got += 1;
            }
            opened = ag_dsp_burst_count(rx, 0);
        }
        assert!(got >= 4 && opened >= f64::from(got));
        assert_eq!(ag_dsp_burst_count(rx, 1), f64::from(got));
        assert!(ag_dsp_burst_count(rx, 2).is_nan() && ag_dsp_burst_latency(rx) > 25_000);
        assert!(ag_dsp_output(rx).is_null() && ag_dsp_level(rx).is_nan());
        for other in [air, 9_999] {
            assert!(ag_dsp_burst_rows(other).is_null() && ag_dsp_burst_runs(other).is_null());
            assert!(ag_dsp_burst_count(other, 0).is_nan() && ag_dsp_burst_latency(other) == 0);
        }
        for other in [rx, 9_999] {
            assert_eq!(ag_dsp_keyers_add(other, 0.0, 0.0, 0.0, 0.0, 1), 0);
        }
        ag_dsp_free(rx);
        ag_dsp_free(air);
        assert_eq!((ag_dsp_burst_new(1_000), ag_dsp_keyers_new(1_000)), (0, 0));
    }

    /// A modulation is named, told and read through the same calls as every other block.
    #[test]
    fn a_modem_receives_what_it_is_told() {
        let write = |h: u32, text: &str| {
            let p = ag_dsp_text(h, text.len());
            unsafe { core::ptr::copy_nonoverlapping(text.as_ptr(), p, text.len()) };
            text.len() as u32
        };
        let open = |h, text| ag_dsp_modem_open(h, write(h, text));
        let set = |h, text, v| ag_dsp_modem_set(h, write(h, text), v);
        let (h, tx) = (ag_dsp_modem_new(2_000_000, 0.0), ag_dsp_tx_new(2_000_000, 0, 0.0, -20.0, 1_000.0, 75_000.0));
        // told nothing yet: nothing comes out and nothing can be set
        ag_dsp_input(h, 1_000);
        assert_eq!((ag_dsp_run(h, 1_000), set(h, "width", 1.0)), (0, NO_MODEM));
        assert!(ag_dsp_modem_status(h).is_null() && ag_dsp_level(h).is_nan());
        assert_eq!([open(h, "no-such-row"), open(h, "ofdm"), open(h, "wfm")], [1, 2, 0]);
        assert_eq!([set(h, "colour", 1.0), set(h, "width", 1.0), set(h, "stereo", 1.0)], [3, 4, 0]);
        let n = 200_000;
        ag_dsp_run(tx, n);
        unsafe { core::ptr::copy_nonoverlapping(ag_dsp_output(tx), ag_dsp_input(h, n), 2 * n) };
        let came = ag_dsp_run(h, n);
        assert!((came as i64 - 4_800).abs() < 10, "{came}");
        let st = unsafe { core::slice::from_raw_parts(ag_dsp_modem_status(h), 6) }.to_vec();
        assert_eq!((st[1], st[2]), (2.0, 48_000.0));
        assert!((st[0] + 20.0).abs() < 1.0 && ag_dsp_level(h) == st[0] as f32, "{st:?}");
        let out = unsafe { core::slice::from_raw_parts(ag_dsp_output(h), 2 * came as usize) };
        assert!(out[4_000..].iter().any(|v| v.abs() > 0.1));
        let slow = ag_dsp_modem_new(1_000, 0.0);
        assert_eq!(open(slow, "am"), 5);
        // another block, and none
        assert_eq!([open(tx, "am"), ag_dsp_modem_open(9_999, 0), ag_dsp_modem_set(9_999, 0, 0.0)], [NO_MODEM; 3]);
        assert!(ag_dsp_modem_status(9_999).is_null());
        for h in [h, tx, slow] {
            ag_dsp_free(h);
        }
    }
}
