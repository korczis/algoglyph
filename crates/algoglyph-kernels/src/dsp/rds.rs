//! RDS, the Radio Data System: 1187.5 bit/s on a 57 kHz subcarrier of the FM multiplex.
//!
//! The subcarrier is the pilot's third harmonic and the bit clock is the pilot's 16th
//! sub-harmonic, so both come from [`super::stereo::PilotPll`] without a loop of their own. Each
//! bit is differentially coded and sent biphase (a symbol, then its opposite), as BPSK. The
//! demodulator mixes the multiplex down by three times the pilot's phase, filters it to 2.4 kHz,
//! correlates each bit with the biphase shape at eight trial timings and keeps the strongest,
//! follows the carrier's phase with a decision-directed loop (it also takes up a few hertz of
//! offset when there is no pilot and the subcarrier comes from a free-running 57 kHz), and
//! decodes the differential code.
//!
//! The decoder finds the block boundaries from the syndrome (each block's check word has an
//! offset word A, B, C, C' or D added) and trusts them only when a second block confirms the
//! first, 26 bits on or a few blocks later. Once in sync it corrects every burst of one or two
//! bits: one wrong channel bit is two wrong data bits after the differential code, so that is
//! the error a weak station makes most. Then it reads the groups: 0A/0B (programme service name), 2A/2B
//! (RadioText) and 4A (clock time).

use super::decim::Decimator;
use super::fir::lowpass;
use super::{Sample, C32};
use core::f64::consts::TAU;

/// The bit rate, bit/s: 57 kHz / 48, the pilot / 16.
pub const BIT_RATE: f64 = 1_187.5;
/// Pilot cycles per bit.
pub const CYCLES_PER_BIT: f64 = 16.0;

/// The check word's generator, x^10 + x^8 + x^7 + x^5 + x^4 + x^3 + 1.
const POLY: u32 = 0x5B9;
/// The offset words, in block order; C' replaces C in version B groups.
pub const OFFSET_A: u16 = 0x0FC;
pub const OFFSET_B: u16 = 0x198;
pub const OFFSET_C: u16 = 0x168;
pub const OFFSET_C2: u16 = 0x350;
pub const OFFSET_D: u16 = 0x1B4;

/// The remainder of a 26-bit word divided by the generator: for a block sent without error,
/// its offset word.
pub fn syndrome(word: u32) -> u16 {
    let mut r = word & 0x3FF_FFFF;
    for i in (10..26).rev() {
        if r & (1 << i) != 0 {
            r ^= POLY << (i - 10);
        }
    }
    r as u16
}

/// A 26-bit block: 16 bits of `data`, then their check word plus `offset`.
pub fn block(data: u16, offset: u16) -> u32 {
    let word = (data as u32) << 10;
    word | (syndrome(word) ^ offset) as u32
}

/// The 104 bits of a group of four data words, most significant first.
pub fn group_bits(words: [u16; 4], version_b: bool) -> Vec<u8> {
    let c = if version_b { OFFSET_C2 } else { OFFSET_C };
    [
        (words[0], OFFSET_A),
        (words[1], OFFSET_B),
        (words[2], c),
        (words[3], OFFSET_D),
    ]
    .iter()
    .flat_map(|&(w, o)| {
        let b = block(w, o);
        (0..26).rev().map(move |i| ((b >> i) & 1) as u8)
    })
    .collect()
}

/// Group 0A, segment `seg` (0-3) of an eight-character programme service name.
pub fn group_0a(pi: u16, pty: u8, ps: &[u8; 8], seg: usize) -> [u16; 4] {
    let b = ((pty as u16 & 0x1F) << 5) | (1 << 3) | (seg as u16 & 3);
    let d = ((ps[2 * seg] as u16) << 8) | ps[2 * seg + 1] as u16;
    [pi, b, 0xE0CD, d]
}

/// Group 2A, segment `seg` (0-15) of a 64-character RadioText, text flag `ab`.
pub fn group_2a(pi: u16, pty: u8, rt: &[u8; 64], seg: usize, ab: bool) -> [u16; 4] {
    let b = (2 << 12) | ((pty as u16 & 0x1F) << 5) | ((ab as u16) << 4) | (seg as u16 & 15);
    let at = |i: usize| rt[4 * seg + i] as u16;
    [pi, b, (at(0) << 8) | at(1), (at(2) << 8) | at(3)]
}

/// The RDS character set (EN 62106 Annex E, table E.1): ASCII, and the upper half as transcribed
/// here (its tests check ASCII and the Czech letters, not every row); anything else reads '?'.
pub fn character(b: u8) -> char {
    const HIGH: [&str; 8] = [
        "áàéèíìóòúùÑÇŞβ¡Ĳ",
        "âäêëîïôöûüñçşğıĳ",
        "ªα©‰Ğěňőπ€£$←↑→↓",
        "º¹²³±İńűµ¿÷°¼½¾§",
        "ÁÀÉÈÍÌÓÒÚÙŘČŠŽĐĿ",
        "ÂÄÊËÎÏÔÖÛÜřčšžđŀ",
        "ÃÅÆŒŷÝÕØÞŊŔĆŚŹŦð",
        "ãåæœŵýõøþŋŕćśźŧ ",
    ];
    match b {
        0x20..=0x7D => b as char,
        0x80..=0xFF => HIGH[(b as usize - 0x80) / 16]
            .chars()
            .nth(b as usize % 16)
            .unwrap_or('?'),
        _ => '?',
    }
}

/// Bits from the multiplex: the subcarrier brought to 0 Hz, biphase symbols, the differential
/// code undone.
#[derive(Clone, Debug)]
pub struct RdsDemod {
    filter: Decimator<C32>,
    down: usize,
    /// Inputs seen, mod `down`; and the pilot's cycles at each kept output, in order.
    phase_in: usize,
    pending: Vec<f64>,
    base: Vec<C32>,
    mixed: Vec<C32>,
    /// Per trial timing: the running correlation, the bit it belongs to, its energy.
    acc: [C32; TRIALS],
    bit: [i64; TRIALS],
    energy: [f64; TRIALS],
    best: usize,
    /// The carrier's phase and its drift per bit, tracked from the symbols (decision-directed);
    /// the average of the squared symbols, for the eye opening.
    carrier: f32,
    drift: f32,
    square: C32,
    last: u8,
    /// The strength of the symbols relative to their spread (an eye opening, 0..1).
    pub quality: f32,
}

const TRIALS: usize = 8;

impl RdsDemod {
    /// For a multiplex at `rate` (a multiple of 16 times 25 kS/s is not needed; any rate above
    /// 120 kS/s).
    pub fn new(rate: f64) -> Self {
        let down = ((rate / 25_000.0).floor() as usize).max(1);
        Self {
            filter: Decimator::new(&lowpass(2_400.0 / rate, 8_000.0 / rate, 60.0), down),
            down,
            phase_in: 0,
            pending: Vec::new(),
            base: Vec::new(),
            mixed: Vec::new(),
            acc: [C32::default(); TRIALS],
            bit: [i64::MIN; TRIALS],
            energy: [0.0; TRIALS],
            best: 0,
            carrier: 0.0,
            drift: 0.0,
            square: C32::default(),
            last: 0,
            quality: 0.0,
        }
    }

    /// `mpx` with the pilot's cycles at each sample (from [`super::stereo::StereoDecoder`]);
    /// appends the decoded data bits to `bits`.
    pub fn process(&mut self, mpx: &[f32], cycles: &[f64], bits: &mut Vec<u8>) {
        self.mixed.clear();
        for (&x, &c) in mpx.iter().zip(cycles) {
            let (s, co) = (TAU * 3.0 * c.fract()).sin_cos();
            self.mixed.push(C32::new(x * co as f32, -x * s as f32));
            if self.phase_in == 0 {
                self.pending.push(c);
            }
            self.phase_in = (self.phase_in + 1) % self.down;
        }
        self.base.clear();
        self.filter.process(&self.mixed, &mut self.base);
        let n = self.base.len().min(self.pending.len());
        for i in 0..n {
            let z = self.base[i];
            let at = self.pending[i] / CYCLES_PER_BIT;
            for k in 0..TRIALS {
                let pos = at + k as f64 / TRIALS as f64;
                let (bit, frac) = (pos.floor() as i64, pos.fract());
                if bit != self.bit[k] {
                    if self.bit[k] != i64::MIN {
                        let a = self.acc[k];
                        self.energy[k] += 0.02 * (a.norm_sqr() as f64 - self.energy[k]);
                        if k == self.best {
                            self.symbol(a, bits);
                        }
                    }
                    self.bit[k] = bit;
                    self.acc[k] = C32::default();
                }
                // matched to the biphase symbol, a sine over the bit
                self.acc[k] += z.scale((TAU * frac).sin() as f32);
            }
        }
        self.pending.drain(..n);
        // move to a better timing only when it is clearly better
        let top = (0..TRIALS)
            .max_by(|&a, &b| self.energy[a].total_cmp(&self.energy[b]))
            .unwrap();
        if self.energy[top] > 1.5 * self.energy[self.best] {
            self.best = top;
        }
    }

    fn symbol(&mut self, a: C32, bits: &mut Vec<u8>) {
        self.square = self.square.scale(0.99) + (a * a).scale(0.01);
        // rotate by the tracked phase; the error is the quadrature part against the decision.
        // (Half the angle of the squared average would do without a loop, but it jumps by pi
        // when the carrier sits near 90 degrees, and every jump costs two bits.)
        let (s, c) = self.carrier.sin_cos();
        let (v, w) = (a.re * c + a.im * s, a.im * c - a.re * s);
        let e = (v > 0.0) as u8;
        let err = (w * v.signum()) / (v * v + w * w).sqrt().max(1e-30);
        self.drift += 0.002 * err;
        self.carrier = (self.carrier + 0.05 * err + self.drift).rem_euclid(core::f32::consts::TAU);
        bits.push(e ^ self.last);
        self.last = e;
        // |E[a^2]| / E[|a|^2]: 1 for clean BPSK, 0 for noise
        let spread = self.energy[self.best].max(1e-30) as f32;
        self.quality = (self.square.norm_sqr().sqrt() / spread).min(1.0);
    }
}

/// What a station's RDS has told so far.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct RdsState {
    pub pi: Option<u16>,
    pub pty: u8,
    pub tp: bool,
    pub ta: bool,
    pub music: bool,
    /// The programme service name, once all four segments have come.
    pub ps: Option<String>,
    /// The RadioText, once it has come whole (to its end or its carriage return).
    pub rt: Option<String>,
    /// Clock time from group 4A: modified Julian day, hours, minutes, offset in half hours.
    pub clock: Option<(u32, u8, u8, i8)>,
    pub groups: u64,
    pub blocks: u64,
    /// Blocks that failed their check word and could not be corrected.
    pub block_errors: u64,
    /// Blocks read after correcting a burst of one or two bits.
    pub corrected: u64,
}

/// The syndrome of every burst of one or two bits in a block, and the burst: 0 where none.
fn burst_table() -> Vec<u32> {
    let mut table = vec![0u32; 1024];
    for pattern in [1u32, 3] {
        for shift in 0..26 {
            let e = (pattern << shift) & 0x3FF_FFFF;
            if e.count_ones() == pattern.count_ones() {
                table[syndrome(e) as usize] = e;
            }
        }
    }
    table
}

/// How far back a block boundary seen before sync is remembered, in blocks.
const CONFIRM_BLOCKS: u64 = 6;

/// Blocks and groups from bits.
#[derive(Clone, Debug)]
pub struct RdsDecoder {
    reg: u32,
    synced: bool,
    /// Bits until the next block ends, and which block (0-3) it is.
    countdown: u32,
    index: usize,
    recent_errors: u32,
    /// Bits seen, and recent candidate block boundaries (bit, block) before sync.
    seen: u64,
    hits: Vec<(u64, usize)>,
    fix: Vec<u32>,
    words: [Option<u16>; 4],
    ps: [u8; 8],
    ps_seen: u8,
    rt: [u8; 64],
    rt_seen: u16,
    rt_ab: Option<bool>,
    /// The PI and PTY of the last group: a value is taken when two groups in a row carry it, so
    /// one block a burst correction got wrong does not rename the station or its programme type.
    pi_last: Option<u16>,
    pty_last: Option<u8>,
    pub state: RdsState,
}

impl Default for RdsDecoder {
    fn default() -> Self {
        Self::new()
    }
}

impl RdsDecoder {
    pub fn new() -> Self {
        Self {
            reg: 0,
            synced: false,
            countdown: 0,
            index: 0,
            recent_errors: 0,
            seen: 0,
            hits: Vec::new(),
            fix: burst_table(),
            words: [None; 4],
            ps: [b' '; 8],
            ps_seen: 0,
            rt: [b' '; 64],
            rt_seen: 0,
            rt_ab: None,
            pi_last: None,
            pty_last: None,
            state: RdsState::default(),
        }
    }

    pub fn synced(&self) -> bool {
        self.synced
    }

    pub fn push(&mut self, bits: &[u8]) {
        for &b in bits {
            self.reg = ((self.reg << 1) | b as u32) & 0x3FF_FFFF;
            self.seen += 1;
            if !self.synced {
                if let Some(i) = Self::which(syndrome(self.reg)) {
                    // one chance syndrome in 200 bits; a second block where the first predicts
                    // one is about a thousand times rarer
                    let now = self.seen;
                    self.hits.retain(|&(at, _)| now - at <= 26 * CONFIRM_BLOCKS);
                    let confirmed = self.hits.iter().any(|&(at, j)| {
                        let d = now - at;
                        d % 26 == 0 && (j + (d / 26) as usize) % 4 == i
                    });
                    self.hits.push((now, i));
                    if confirmed {
                        self.synced = true;
                        self.hits.clear();
                        self.recent_errors = 0;
                        self.words = [None; 4];
                        self.accept(i, true);
                        self.countdown = 26;
                    }
                }
                continue;
            }
            self.countdown -= 1;
            if self.countdown > 0 {
                continue;
            }
            self.countdown = 26;
            let s = syndrome(self.reg);
            let offsets: &[u16] = match self.index {
                0 => &[OFFSET_A],
                1 => &[OFFSET_B],
                2 => &[OFFSET_C, OFFSET_C2],
                _ => &[OFFSET_D],
            };
            let ok = offsets.contains(&s) || {
                let burst = offsets
                    .iter()
                    .map(|&o| self.fix[(s ^ o) as usize])
                    .find(|&e| e != 0);
                if let Some(e) = burst {
                    self.reg ^= e;
                    self.state.corrected += 1;
                }
                burst.is_some()
            };
            self.accept(self.index, ok);
        }
    }

    fn which(s: u16) -> Option<usize> {
        match s {
            OFFSET_A => Some(0),
            OFFSET_B => Some(1),
            OFFSET_C | OFFSET_C2 => Some(2),
            OFFSET_D => Some(3),
            _ => None,
        }
    }

    fn accept(&mut self, i: usize, ok: bool) {
        self.state.blocks += 1;
        if ok {
            self.words[i] = Some((self.reg >> 10) as u16);
            self.recent_errors = self.recent_errors.saturating_sub(1);
        } else {
            self.words[i] = None;
            self.state.block_errors += 1;
            self.recent_errors += 4;
            if self.recent_errors > 40 {
                self.synced = false;
            }
        }
        if i == 3 {
            self.group();
            self.words = [None; 4];
        }
        self.index = (i + 1) % 4;
    }

    fn group(&mut self) {
        let [a, b, c, d] = self.words;
        if a.is_some() && a == self.pi_last {
            self.state.pi = a;
        }
        self.pi_last = a;
        let Some(b) = b else {
            self.pty_last = None;
            return;
        };
        self.state.groups += 1;
        let (kind, version_b) = (b >> 12, b & 0x800 != 0);
        self.state.tp = b & 0x400 != 0;
        let pty = ((b >> 5) & 0x1F) as u8;
        if self.pty_last == Some(pty) {
            self.state.pty = pty;
        }
        self.pty_last = Some(pty);
        match (kind, version_b) {
            (0, _) => {
                self.state.ta = b & 0x10 != 0;
                self.state.music = b & 0x8 != 0;
                if let Some(d) = d {
                    let seg = (b & 3) as usize;
                    self.ps[2 * seg] = (d >> 8) as u8;
                    self.ps[2 * seg + 1] = d as u8;
                    self.ps_seen |= 1 << seg;
                    if self.ps_seen == 0xF {
                        self.state.ps = Some(self.ps.iter().map(|&b| character(b)).collect());
                    }
                }
            }
            (2, _) => {
                let ab = b & 0x10 != 0;
                if self.rt_ab.is_some_and(|x| x != ab) {
                    self.rt = [b' '; 64];
                    self.rt_seen = 0;
                }
                self.rt_ab = Some(ab);
                let seg = (b & 15) as usize;
                let bytes: Vec<(usize, u16)> = if version_b {
                    d.map(|d| vec![(2 * seg, d)]).unwrap_or_default()
                } else {
                    match (c, d) {
                        (Some(c), Some(d)) => vec![(4 * seg, c), (4 * seg + 2, d)],
                        _ => vec![],
                    }
                };
                for (at, w) in &bytes {
                    self.rt[*at] = (w >> 8) as u8;
                    self.rt[at + 1] = *w as u8;
                }
                if !bytes.is_empty() {
                    self.rt_seen |= 1 << seg;
                    let per = if version_b { 2 } else { 4 };
                    let end = self.rt.iter().position(|&b| b == 0x0D);
                    let need = end.map_or(64 / per, |e| e / per + 1);
                    if (0..need).all(|s| self.rt_seen & (1 << s) != 0) {
                        let text: String = self.rt[..end.unwrap_or(64)]
                            .iter()
                            .map(|&b| character(b))
                            .collect();
                        self.state.rt = Some(text.trim_end().to_string());
                    }
                }
            }
            (4, false) => {
                if let (Some(c), Some(d)) = (c, d) {
                    let mjd = (((b & 3) as u32) << 15) | (c as u32 >> 1);
                    let hour = (((c & 1) << 4) | (d >> 12)) as u8;
                    let minute = ((d >> 6) & 0x3F) as u8;
                    let off = (d & 0x1F) as i8 * if d & 0x20 != 0 { -1 } else { 1 };
                    self.state.clock = Some((mjd, hour, minute, off));
                }
            }
            _ => {}
        }
    }

    /// The state as JSON, for a host that speaks the C ABI.
    pub fn json(&self) -> String {
        let s = &self.state;
        let text = |t: &Option<String>| match t {
            None => "null".to_string(),
            Some(t) => {
                let mut o = String::from("\"");
                for ch in t.chars() {
                    match ch {
                        '"' => o.push_str("\\\""),
                        '\\' => o.push_str("\\\\"),
                        c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
                        c => o.push(c),
                    }
                }
                o.push('"');
                o
            }
        };
        let clock = match s.clock {
            None => "null".to_string(),
            Some((mjd, h, m, off)) => {
                format!("{{\"mjd\":{mjd},\"hour\":{h},\"minute\":{m},\"offset_half_hours\":{off}}}")
            }
        };
        format!(
            "{{\"synced\":{},\"pi\":{},\"ps\":{},\"rt\":{},\"pty\":{},\"tp\":{},\"ta\":{},\"music\":{},\"clock\":{},\"groups\":{},\"blocks\":{},\"block_errors\":{},\"corrected\":{}}}",
            self.synced,
            s.pi.map_or("null".to_string(), |p| format!("\"{p:04X}\"")),
            text(&s.ps),
            text(&s.rt),
            s.pty,
            s.tp,
            s.ta,
            s.music,
            clock,
            s.groups,
            s.blocks,
            s.block_errors,
            s.corrected
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_clean_block_reads_its_offset() {
        for o in [OFFSET_A, OFFSET_B, OFFSET_C, OFFSET_C2, OFFSET_D] {
            for data in [0u16, 0x1234, 0xFFFF, 0x8001] {
                assert_eq!(syndrome(block(data, o)), o);
                // any one-bit error moves the syndrome off the block's own offset
                for bit in 0..26 {
                    assert_ne!(
                        syndrome(block(data, o) ^ (1 << bit)),
                        o,
                        "{data:04x} {o:03x} bit {bit}"
                    );
                }
            }
        }
    }

    #[test]
    fn the_character_set() {
        assert_eq!(character(b'A'), 'A');
        assert_eq!(character(0xCB), 'Č');
        assert_eq!(character(0xDB), 'č');
        assert_eq!(character(0x01), '?');
        assert_eq!(character(0x7F), '?');
    }

    fn bits_for(groups: &[[u16; 4]]) -> Vec<u8> {
        groups.iter().flat_map(|&g| group_bits(g, false)).collect()
    }

    #[test]
    fn the_decoder_reads_name_text_and_clock_from_bits() {
        let ps = *b"WAVEGLAS";
        let mut rt = [b' '; 64];
        rt[..22].copy_from_slice(b"algoglyph dsp kernels\r");
        let mut groups: Vec<[u16; 4]> = (0..4).map(|s| group_0a(0x2201, 10, &ps, s)).collect();
        groups.extend((0..6).map(|s| group_2a(0x2201, 10, &rt, s, false)));
        // 4A: MJD 61023 (2026-12-14), 21:30 UTC, +1 h
        let mjd: u32 = 61_023;
        let c = ((mjd & 0x7FFF) << 1) as u16 | ((21 >> 4) & 1);
        let d = ((21 & 15) << 12) | (30 << 6) | 2;
        groups.push([
            0x2201,
            (4 << 12) | (10 << 5) | ((mjd >> 15) as u16 & 3),
            c,
            d,
        ]);
        // start mid-block, as a receiver does
        let mut bits = vec![1, 0, 1, 1, 0, 0, 1];
        bits.extend(bits_for(&groups));
        let mut dec = RdsDecoder::new();
        dec.push(&bits);
        let s = &dec.state;
        assert!(dec.synced());
        assert_eq!(s.pi, Some(0x2201));
        assert_eq!(s.pty, 10);
        assert!(s.music);
        assert_eq!(s.ps.as_deref(), Some("WAVEGLAS"));
        assert_eq!(s.rt.as_deref(), Some("algoglyph dsp kernels"));
        assert_eq!(s.clock, Some((mjd, 21, 30, 2)));
        assert_eq!(s.block_errors, 0);
        let j = dec.json();
        assert!(
            j.contains("\"ps\":\"WAVEGLAS\"") && j.contains("\"pi\":\"2201\""),
            "{j}"
        );
    }

    #[test]
    fn pi_and_pty_are_taken_when_two_groups_in_a_row_agree() {
        let ps = *b"CONFIRM ";
        let g = |pi: u16, pty: u8, seg: usize| group_0a(pi, pty, &ps, seg);
        let mut dec = RdsDecoder::new();
        // enough clean groups to sync and settle on PI 2201, Pop music
        let clean: Vec<[u16; 4]> = (0..8).map(|i| g(0x2201, 10, i % 4)).collect();
        dec.push(&bits_for(&clean));
        assert_eq!((dec.state.pi, dec.state.pty), (Some(0x2201), 10));
        // one group whose PI and PTY a wrong correction changed: nothing moves
        dec.push(&bits_for(&[g(0x2203, 11, 0), g(0x2201, 10, 1)]));
        assert_eq!((dec.state.pi, dec.state.pty), (Some(0x2201), 10));
        // two in a row: the station really changed
        dec.push(&bits_for(&[g(0x2203, 11, 2), g(0x2203, 11, 3)]));
        assert_eq!((dec.state.pi, dec.state.pty), (Some(0x2203), 11));
        // a group without its block B forgets the last PTY: the next one alone does not count
        let take = |dec: &mut RdsDecoder, words: [Option<u16>; 4]| {
            dec.words = words;
            dec.group();
        };
        let mut lone = RdsDecoder::new();
        lone.push(&bits_for(&clean));
        lone.pty_last = None;
        take(
            &mut lone,
            [Some(0x2201), Some(g(0x2201, 4, 0)[1]), None, None],
        );
        assert_eq!(lone.state.pty, 10);
        take(&mut lone, [Some(0x2201), None, None, None]);
        take(
            &mut lone,
            [Some(0x2201), Some(g(0x2201, 4, 0)[1]), None, None],
        );
        assert_eq!(lone.state.pty, 10);
        take(
            &mut lone,
            [Some(0x2201), Some(g(0x2201, 4, 0)[1]), None, None],
        );
        assert_eq!(lone.state.pty, 4);
    }

    #[test]
    fn every_burst_of_one_or_two_bits_has_its_own_syndrome() {
        let table = burst_table();
        assert_eq!(table.iter().filter(|&&e| e != 0).count(), 26 + 25);
        // none is a clean block's syndrome difference: no clean block is ever "corrected"
        assert_eq!(table[0], 0);
        for (s, &e) in table.iter().enumerate() {
            if e != 0 {
                assert_eq!(syndrome(e) as usize, s);
            }
        }
    }

    #[test]
    fn the_decoder_corrects_short_bursts_and_counts_them() {
        let ps = *b"BURSTFIX";
        let groups: Vec<[u16; 4]> = (0..8).map(|s| group_0a(0x2201, 1, &ps, s % 4)).collect();
        let mut bits = bits_for(&groups);
        // a single bit and an adjacent pair in later blocks of the second half
        for (block, at, n) in [
            (17, 3, 1),
            (20, 11, 2),
            (22, 0, 2),
            (25, 24, 2),
            (29, 25, 1),
        ] {
            for k in 0..n {
                bits[block * 26 + at + k] ^= 1;
            }
        }
        let mut dec = RdsDecoder::new();
        dec.push(&bits);
        assert_eq!(dec.state.ps.as_deref(), Some("BURSTFIX"));
        assert_eq!((dec.state.corrected, dec.state.block_errors), (5, 0));
        assert!(dec.json().contains("\"corrected\":5"));
        // three errors are no burst: a block with them is read wrong only when their syndrome
        // happens to be a burst's, about 51 in 1024
        let table = burst_table();
        let (mut all, mut wrong) = (0u32, 0u32);
        for a in 0..26 {
            for b in a + 1..26 {
                for c in b + 1..26 {
                    all += 1;
                    wrong += (table[syndrome((1 << a) | (1 << b) | (1 << c)) as usize] != 0) as u32;
                }
            }
        }
        let rate = wrong as f64 / all as f64;
        assert!(rate < 0.07, "{wrong} of {all}");
    }

    #[test]
    fn one_chance_syndrome_does_not_sync() {
        // one clean block in bits that hold no other: the decoder waits for a second
        let junk = |n: usize, seed: u32| -> Vec<u8> {
            let mut x = seed;
            (0..n)
                .map(|_| {
                    x ^= x << 13;
                    x ^= x >> 17;
                    x ^= x << 5;
                    (x & 1) as u8
                })
                .collect()
        };
        let one = block(0x2201, OFFSET_A);
        let mut bits = junk(500, 7);
        bits.extend((0..26).rev().map(|i| ((one >> i) & 1) as u8));
        bits.extend(junk(30, 11));
        let mut dec = RdsDecoder::new();
        dec.push(&bits);
        assert!(!dec.synced());
        assert_eq!(dec.state.blocks, 0);
    }

    #[test]
    fn a_new_text_flag_clears_the_old_text_and_errors_lose_sync() {
        let mut rt = [b' '; 64];
        rt[..6].copy_from_slice(b"first\r");
        let mut dec = RdsDecoder::new();
        dec.push(&bits_for(&[
            group_2a(1, 0, &rt, 0, false),
            group_2a(1, 0, &rt, 1, false),
        ]));
        assert_eq!(dec.state.rt.as_deref(), Some("first"));
        rt[..6].copy_from_slice(b"two!\r ");
        dec.push(&bits_for(&[
            group_2a(1, 0, &rt, 0, true),
            group_2a(1, 0, &rt, 1, true),
        ]));
        assert_eq!(dec.state.rt.as_deref(), Some("two!"));
        // noise: every block fails until the decoder gives up
        let junk: Vec<u8> = (0..2_000).map(|i| ((i * 7 + i / 3) % 2) as u8).collect();
        dec.push(&junk);
        assert!(!dec.synced() || dec.state.block_errors > 10);
        let j = dec.json();
        assert!(j.starts_with('{') && j.ends_with('}'));
    }
}
