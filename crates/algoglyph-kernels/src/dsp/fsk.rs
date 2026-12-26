//! Short bursts of binary frequency keying anywhere in a band, as thermometers and meters send
//! them near 433.92, 868.3 and 915 MHz: [`FskReceiver`] finds each, says where it lies and gives how
//! long it kept to each of its two tones, which is all a decoder of such a device needs. The sibling
//! of [`super::burst`], for keying that leaves the amplitude alone.
//!
//! The receiver
//!
//! 1. watches the band through the same gate as [`super::burst`]: a bin that stands out of its
//!    noise opens a place at its frequency, which is one of the tones or near it;
//! 2. records a channel wide enough for the other tone on either side, from eight frames
//!    before, and sums the spectrum of the frames in which it is heard;
//! 3. closes the place when it has been quiet for [`QUIET_S`], filters the record to the band its
//!    spectrum filled, finds where the carrier was on, and reads the two tones and the runs from
//!    its frequency. The tones are the burst's own, so a carrier may lie anywhere.
//!
//! What does not keep to two tones (a carrier, on-off keying, speech in FM, noise) is refused.
//!
//! The stream is worked through in frames counted from its first sample, so it gives the same
//! bursts cut into pieces of any length.

use super::decim::Decimator;
use super::fir;
use super::gate::{power_of, Gate};
use super::nco::Nco;
use super::two_tone::{Keyed, Record};
use super::C32;

pub use super::gate::{Counts, AT_ONCE, OPENS_DB, RATES};

/// A place is closed when it has been quiet this long, in seconds. Bursts nearer to each other are
/// told apart by their power.
pub const QUIET_S: f64 = 0.008;
/// The longest a place is recorded, in seconds. A longer burst is given in parts, each marked as
/// cut.
pub const LONGEST_S: f64 = 0.5;
/// The fewest runs that make a burst.
pub const FEWEST_RUNS: usize = 8;
/// A second transmitter is only looked for further than this, in Hz, from where the first was
/// heard, which is near one of its tones.
pub const APART_HZ: f64 = 200_000.0;

/// How far from where a place was opened its other tone may lie, in Hz, with its sidebands.
const REACH_HZ: f64 = 180_000.0;
/// The channel's rate is at least this, in Hz, where the stream's is.
const CHANNEL_HZ: f64 = 500_000.0;
/// The channel's stopband, dB.
const ATTENUATION_DB: f64 = 50.0;
/// Frames recorded from before the one that opened a place: a weak burst is not heard at once.
const BEFORE: usize = 8;
/// A place is heard while a bin holds this share of what opens one: keying moves its power about.
const STAYS: f32 = 0.7;
/// A bin belongs to the burst when it holds this share of what the strongest does.
const SHARE: f32 = 0.03;
/// How far outside its tones a burst may have opened its place, in Hz: its sidebands reach there.
/// Up to 80 kHz of deviation this is no more than [`APART_HZ`] across, so only one place reads a
/// burst (proved in `proofs/dsp-bursts.lean`).
const ASTRAY_HZ: f64 = 20_000.0;

/// A burst received.
#[derive(Clone, Debug, PartialEq)]
pub struct Burst {
    /// Seconds from the stream's first sample to the first run. The carrier came `lead_us` before.
    pub at: f64,
    /// Its carrier, the middle of its tones, in Hz from the band's centre.
    pub hz: f64,
    /// How far each tone lies from the carrier, in Hz.
    pub deviation_hz: f32,
    /// Its level, dBFS.
    pub level_db: f32,
    /// How far it stands out of the noise in the band it fills, dB.
    pub snr_db: f32,
    /// It was longer than [`LONGEST_S`]: this is a part.
    pub cut: bool,
    /// How long it kept to the lower tone before it first took the higher, in microseconds.
    pub lead_us: f32,
    /// How long it kept to the higher tone (mark), the lower (space) and so on in turn, in
    /// microseconds, a mark first. The last ends with the carrier, a mark or a space.
    pub runs: Vec<f32>,
}

/// A place in the band being recorded.
#[derive(Clone, Debug)]
struct Place {
    hz: f64,
    nco: Nco,
    channel: Decimator<C32>,
    iq: Vec<C32>,
    /// The stream's sample at which `iq` begins.
    from: i64,
    /// The noise of a bin when it was opened, the mean of the channel's.
    noise: f32,
    /// What the frames in which it was heard held over their noise, bin by bin from `low` on.
    over: Vec<f32>,
    low: usize,
    heard: u32,
    /// The frames since it was last heard.
    quiet: usize,
}

/// A receiver of frequency-keyed bursts from a stream of IQ.
#[derive(Clone, Debug)]
pub struct FskReceiver {
    gate: Gate,
    /// The channel's filter, and the stream's samples in one of the channel's.
    taps: Vec<f32>,
    down: usize,
    quiet: usize,
    longest: usize,
    places: Vec<Place>,
    mixed: Vec<C32>,
    bursts: Vec<Burst>,
    counts: Counts,
}

impl FskReceiver {
    /// A receiver for a stream at `rate`, within [`RATES`]. `None` for another rate.
    pub fn new(rate: u32) -> Option<Self> {
        let gate = Gate::new(rate, BEFORE)?;
        let down = ((gate.rate / CHANNEL_HZ) as usize).max(1);
        let pass = REACH_HZ / gate.rate;
        let taps = match down {
            1 => vec![1.0],
            // what folds into the passband is stopped
            _ => fir::lowpass(pass, 1.0 / down as f64 - pass, ATTENUATION_DB),
        };
        Some(Self {
            taps,
            down,
            quiet: (QUIET_S / gate.frame_s()).ceil() as usize,
            longest: (LONGEST_S * gate.rate) as usize / down,
            places: Vec::with_capacity(AT_ONCE),
            mixed: vec![C32::default(); gate.size()],
            bursts: Vec::new(),
            counts: Counts::default(),
            gate,
        })
    }

    /// Open a place where a bin stands `db` out of its noise instead of [`OPENS_DB`]. Lower hears
    /// weaker bursts and follows more noise, at most [`AT_ONCE`] places of it.
    pub fn set_opening(&mut self, db: f64) {
        self.gate.opens = power_of(db);
    }

    /// The samples after a burst's end that may pass before it is out.
    pub fn latency(&self) -> usize {
        (self.quiet + 2) * self.gate.size()
    }

    /// What it has met since it was made.
    pub fn counts(&self) -> Counts {
        self.counts
    }

    /// The bursts of the last [`FskReceiver::process`], in the order their places closed.
    pub fn bursts(&self) -> &[Burst] {
        &self.bursts
    }

    /// Feed `iq`, of any length; the bursts it completed.
    pub fn process(&mut self, mut iq: &[C32]) -> &[Burst] {
        self.bursts.clear();
        while !iq.is_empty() {
            let (whole, later) = self.gate.fill(iq);
            if whole {
                self.frame();
            }
            iq = later;
        }
        &self.bursts
    }

    /// The gate holds a whole frame.
    fn frame(&mut self) {
        self.gate.look();
        for i in (0..self.places.len()).rev() {
            let p = &mut self.places[i];
            p.hear(&self.gate);
            p.take(self.gate.frame(), &mut self.mixed);
            let full = p.iq.len() >= self.longest;
            if full || p.quiet >= self.quiet {
                let p = self.places.swap_remove(i);
                self.close(&p, full);
            }
        }
        while self.places.len() < AT_ONCE {
            let open = self.places.iter().map(|p| p.hz);
            let Some(hz) = self.gate.find(open, APART_HZ) else { break };
            let mut p = Place::new(hz, &self.gate, &self.taps, self.down);
            p.hear(&self.gate);
            for frame in self.gate.record().chunks_exact(self.gate.size()) {
                p.take(frame, &mut self.mixed);
            }
            self.places.push(p);
            self.counts.opened += 1;
        }
        self.gate.learn(self.places.iter().map(|p| p.hz), APART_HZ);
    }

    /// Read what a place recorded.
    fn close(&mut self, p: &Place, full: bool) {
        let rate = self.gate.rate / self.down as f64;
        // the window's squares sum to 3/8 of its length
        let noise = f64::from(p.noise) / (0.375 * self.gate.size() as f64) / self.gate.rate;
        let record = Record { iq: &p.iq, rate, band: p.band(&self.gate), noise };
        // sample `n` of the channel stands for the middle of the taps that made it
        let late = (self.taps.len() - 1) as f64 / 2.0;
        let time = |n: f64| (p.from as f64 + n * self.down as f64 - late) / self.gate.rate;
        for k in record.keyed() {
            // what is outside its tones was opened by its sidebands: the place at a tone reads it
            let own = (k.space - ASTRAY_HZ..=k.mark + ASTRAY_HZ).contains(&0.0);
            if own && k.runs.len() >= FEWEST_RUNS {
                let cut = full && k.off as usize >= p.iq.len();
                self.bursts.push(burst(&k, p.hz, time(k.on + k.lead), rate, cut));
                self.counts.bursts += 1;
            }
        }
    }
}

fn burst(k: &Keyed, hz: f64, at: f64, rate: f64, cut: bool) -> Burst {
    let us = |n: f64| (n / rate * 1e6) as f32;
    Burst {
        at,
        hz: hz + (k.mark + k.space) / 2.0,
        deviation_hz: ((k.mark - k.space) / 2.0) as f32,
        level_db: 10.0 * k.power.log10() as f32,
        snr_db: 10.0 * (k.power / k.noise).log10() as f32,
        cut,
        lead_us: us(k.lead),
        runs: k.runs.iter().map(|&n| us(n)).collect(),
    }
}

impl Place {
    fn new(hz: f64, gate: &Gate, taps: &[f32], down: usize) -> Self {
        let bins = gate.about(hz, REACH_HZ);
        let noise = &gate.noise[bins.clone()];
        Self {
            hz,
            nco: Nco::new(hz, gate.rate),
            channel: Decimator::new(taps, down),
            iq: Vec::new(),
            from: gate.base,
            noise: noise.iter().sum::<f32>() / noise.len() as f32,
            over: vec![0.0; noise.len()],
            low: *bins.start(),
            heard: 0,
            quiet: 0,
        }
    }

    /// Note whether the gate's frame holds it, and what of it.
    fn hear(&mut self, gate: &Gate) {
        if !gate.heard(self.hz, REACH_HZ, STAYS * gate.opens) {
            self.quiet += 1;
            return;
        }
        (self.quiet, self.heard) = (0, self.heard + 1);
        for (i, over) in self.over.iter_mut().enumerate() {
            *over += gate.power[self.low + i] - gate.noise[self.low + i];
        }
    }

    /// Mix a frame to zero and keep its channel.
    fn take(&mut self, frame: &[C32], mixed: &mut [C32]) {
        mixed.copy_from_slice(frame);
        self.nco.mix(mixed);
        self.channel.process(mixed, &mut self.iq);
    }

    /// The band it filled, in Hz from its own frequency.
    fn band(&self, gate: &Gate) -> (f64, f64) {
        let most = self.over.iter().fold(0f32, |m, &v| m.max(v));
        // four times what the noise's sum strays by, and what its mean is known to
        let stray = self.noise * (4.0 * (self.heard as f32).sqrt() + 0.35 * self.heard as f32);
        let bar = (SHARE * most).max(stray);
        let strong = |v: &f32| *v >= bar.min(most);
        let first = self.over.iter().position(strong).unwrap_or(0);
        let last = self.over.iter().rposition(strong).unwrap_or(0);
        let hz = |i: usize| {
            (self.low + i) as f64 * gate.rate / gate.size() as f64 - gate.rate / 2.0 - self.hz
        };
        (hz(first), hz(last))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use core::f64::consts::TAU;
    use crate::dsp::synth::{add_noise, FskKeyer, Keyer, Keyers};

    const RATE: u32 = 2_000_000;

    /// Seeded numbers in 0 to 1.
    fn chance(seed: u64) -> impl FnMut() -> f64 {
        let mut s = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1;
        move || {
            s ^= s << 13;
            s ^= s >> 7;
            s ^= s << 17;
            (s >> 11) as f64 / (1u64 << 53) as f64
        }
    }

    /// What a transmitter sends: a preamble of 16 ones and zeros in turn, then random bits.
    #[derive(Clone, Copy, Debug)]
    struct Sent {
        deviation: f64,
        bit_rate: f64,
        bits: usize,
        manchester: bool,
    }

    impl Sent {
        const fn new(deviation: f64, bit_rate: f64, bits: usize, manchester: bool) -> Self {
            Self { deviation, bit_rate, bits, manchester }
        }

        /// The runs, and the length of the shortest there may be, in microseconds.
        fn runs(&self, seed: u64) -> (Vec<f32>, f32) {
            let mut chance = chance(seed);
            let bits = (0..16).map(|i| i % 2 == 0).collect::<Vec<_>>().into_iter();
            let bits = bits.chain((0..self.bits).map(|_| chance() > 0.5));
            let chips: Vec<bool> = match self.manchester {
                true => bits.flat_map(|b| [b, !b]).collect(),
                false => bits.collect(),
            };
            let unit = (1e6 / self.bit_rate / if self.manchester { 2.0 } else { 1.0 }) as f32;
            let runs = chips.chunk_by(|a, b| a == b).map(|c| c.len() as f32 * unit).collect();
            (runs, unit)
        }

        /// The power of the noise, over the whole of `rate`, that leaves `snr` dB in the band it
        /// fills by Carson's rule, twice the deviation and the rate of its shortest runs.
        fn noise(&self, level_db: f64, snr: f64, rate: u32) -> f64 {
            let chips = self.bit_rate * if self.manchester { 2.0 } else { 1.0 };
            let own = 2.0 * (self.deviation + chips / 2.0);
            level_db - snr + 10.0 * (f64::from(rate) / own).log10()
        }
    }

    const NRZ: Sent = Sent::new(35_000.0, 10_000.0, 160, false);

    fn keyer(hz: f64, deviation_hz: f64, level_db: f64, first_s: f64, runs: Vec<f32>) -> FskKeyer {
        FskKeyer { hz, deviation_hz, level_db, runs, first_s }
    }

    fn band(rate: u32, sent: &[FskKeyer], noise_db: f64, seconds: f64, seed: u64) -> Vec<C32> {
        let mut iq = vec![C32::default(); (seconds * f64::from(rate)) as usize];
        for k in sent {
            k.add_to(&mut iq, 0, f64::from(rate));
        }
        add_noise(&mut iq, noise_db, seed);
        iq
    }

    fn receive(rate: u32, iq: &[C32]) -> Vec<Burst> {
        let mut r = FskReceiver::new(rate).unwrap();
        iq.chunks(65_536).flat_map(|c| r.process(c).to_vec()).collect()
    }

    /// The worst run's error, in microseconds, or `None` when their number differs.
    fn worst(b: &Burst, sent: &[f32]) -> Option<f32> {
        (b.runs.len() == sent.len())
            .then(|| b.runs.iter().zip(sent).fold(0f32, |m, (a, b)| m.max((a - b).abs())))
    }

    /// The share of `tries` bursts at `snr` dB, each elsewhere in the band, that come out once with
    /// every run within a quarter of the shortest.
    fn read(s: Sent, snr: f64, tries: u64) -> f64 {
        let good = (0..tries).filter(|&seed| {
            let (runs, unit) = s.runs(seed + 1);
            let long = runs.iter().sum::<f32>() as f64 * 1e-6;
            let mut chance = chance(seed + 77);
            let hz = [-1.0, 1.0][seed as usize % 2] * (150e3 + 650e3 * chance());
            let first = 0.012 + 1e-3 * chance();
            let k = keyer(hz, s.deviation, -40.0, first, runs.clone());
            let noise = s.noise(-40.0, snr, RATE);
            let got = receive(RATE, &band(RATE, &[k], noise, long + 0.03, 100 + seed));
            got.len() == 1 && worst(&got[0], &runs).is_some_and(|w| w < unit / 4.0)
        });
        good.count() as f64 / tries as f64
    }

    #[test]
    fn a_burst_is_found_where_it_lies_with_every_run_as_long_as_it_was() {
        for rate in [250_000, 1_024_000, RATE, 2_400_000, 8_000_000] {
            let (runs, _) = NRZ.runs(3);
            let hz = (0.3 * f64::from(rate)).min(6e5) - 20_000.0 + 1_234.0;
            let k = keyer(hz, 35_000.0, -20.0, 0.03, runs.clone());
            let got = receive(rate, &band(rate, &[k], -50.0, 0.08, 7));
            assert_eq!(got.len(), 1, "{rate}: {got:?}");
            let b = &got[0];
            assert!(worst(b, &runs).unwrap() < 8.0, "{rate}: {:?}", worst(b, &runs));
            assert!((b.hz - hz).abs() < 500.0, "{rate}: {} for {hz}", b.hz);
            assert!((b.deviation_hz - 35e3).abs() < 500.0, "{rate}: {}", b.deviation_hz);
            assert!((b.at - 0.03).abs() < 5e-6 && b.lead_us == 0.0, "{rate}: {}", b.at);
            assert!((b.level_db + 20.0).abs() < 0.5, "{rate}: {}", b.level_db);
            assert!(b.snr_db > 25.0 && !b.cut, "{rate}: {}", b.snr_db);
        }
    }

    /// At 15 dB over the noise in its own band, and at 25 dB with a carrier up to 50 kHz off.
    #[test]
    fn every_kind_of_keying_is_read_over_the_noise() {
        for s in KINDS {
            let share = read(s, 15.0, 20);
            assert!(share >= 0.95, "{s:?}: {share}");
            for (i, off) in [-50e3, -20e3, 7e3, 50e3].into_iter().enumerate() {
                let (runs, unit) = s.runs(40 + i as u64);
                let long = f64::from(runs.iter().sum::<f32>()) * 1e-6;
                let k = keyer(3e5 + off, s.deviation, -30.0, 0.012, runs.clone());
                let noise = s.noise(-30.0, 25.0, RATE);
                let got = receive(RATE, &band(RATE, &[k], noise, long + 0.03, 9));
                assert_eq!(got.len(), 1, "{s:?} {off}");
                let b = &got[0];
                let w = worst(b, &runs);
                assert!(w.unwrap() < unit / 5.0, "{s:?} {off}: {w:?}");
                assert!((b.hz - 3e5 - off).abs() < 0.1 * s.deviation, "{s:?} {off}: {}", b.hz);
                let dev = f64::from(b.deviation_hz) / s.deviation;
                assert!((dev - 1.0).abs() < 0.15, "{s:?} {off}: {dev}");
            }
        }
    }

    #[test]
    fn a_stream_cut_into_pieces_gives_the_same_bursts() {
        let sent = [
            keyer(5e5, 35e3, -25.0, 0.012, NRZ.runs(1).0),
            keyer(-4e5, 20e3, -30.0, 0.02, KINDS[2].runs(2).0),
            keyer(5e5, 35e3, -25.0, 0.045, NRZ.runs(1).0),
        ];
        let iq = band(RATE, &sent, -45.0, 0.09, 3);
        let whole = receive(RATE, &iq);
        assert_eq!(whole.len(), 3);
        for piece in [97, 1_000, 4_097, 50_001, iq.len()] {
            let mut r = FskReceiver::new(RATE).unwrap();
            let got: Vec<Burst> = iq.chunks(piece).flat_map(|c| r.process(c).to_vec()).collect();
            assert_eq!(got, whole, "{piece}");
            assert_eq!(r.counts().bursts, 3);
        }
    }

    #[test]
    fn two_that_send_at_once_are_both_read() {
        let (a, b) = (NRZ.runs(5).0, KINDS[4].runs(6).0);
        for (down, up) in [(-15.0, -35.0), (-30.0, -30.0)] {
            let sent =
                [keyer(-2e5, 35e3, down, 0.012, a.clone()), keyer(2e5, 35e3, up, 0.013, b.clone())];
            let mut got = receive(RATE, &band(RATE, &sent, -50.0, 0.05, 11));
            got.sort_by(|x, y| x.hz.total_cmp(&y.hz));
            assert_eq!(got.len(), 2, "{got:?}");
            for (g, sent) in got.iter().zip([&a, &b]) {
                assert!(worst(g, sent).unwrap() < 13.0, "{}: {:?}", g.hz, worst(g, sent));
            }
        }
    }

    /// Repeats nearer than the quiet that closes a place, as many sensors send them.
    #[test]
    fn repeats_two_milliseconds_apart_are_told_apart() {
        let runs = KINDS[5].runs(8).0;
        let long = f64::from(runs.iter().sum::<f32>()) * 1e-6;
        let sent: Vec<FskKeyer> = (0..3)
            .map(|i| keyer(3e5, 35e3, -30.0, 0.012 + (long + 0.002) * i as f64, runs.clone()))
            .collect();
        let got = receive(RATE, &band(RATE, &sent, -50.0, 0.03 + 3.0 * (long + 0.002), 4));
        assert_eq!(got.len(), 3);
        assert!(got.iter().all(|b| worst(b, &runs).unwrap() < 8.0));
    }

    #[test]
    fn a_burst_that_begins_with_a_space_says_how_long_and_starts_with_its_mark() {
        // to key a space first, the tones change places: a negative deviation
        let runs = NRZ.runs(5).0;
        let k = keyer(3e5, -35e3, -30.0, 0.012, runs.clone());
        let got = receive(RATE, &band(RATE, &[k], -50.0, 0.05, 4));
        assert_eq!(got.len(), 1);
        let b = &got[0];
        assert!((b.lead_us - runs[0]).abs() < 8.0, "{}", b.lead_us);
        assert!((b.at - 0.012 - f64::from(runs[0]) * 1e-6).abs() < 8e-6, "{}", b.at);
        assert!(worst(b, &runs[1..]).unwrap() < 8.0);
    }

    /// `n` samples of a carrier at 300 kHz whose frequency strays by `hz` of each sample.
    fn modulated(n: usize, mut hz: impl FnMut(usize) -> f64) -> Vec<C32> {
        let mut turn = 0f64;
        let mut iq: Vec<C32> = (0..n)
            .map(|i| {
                turn = (turn + (3e5 + hz(i)) / f64::from(RATE)).fract();
                let (s, c) = (TAU * turn).sin_cos();
                C32::new(0.03 * c as f32, 0.03 * s as f32)
            })
            .collect();
        // it comes after the noise is learnt and goes before the end
        iq[..30_000].fill(C32::default());
        iq[n - 30_000..].fill(C32::default());
        add_noise(&mut iq, -50.0, 5);
        iq
    }

    #[test]
    fn what_does_not_keep_to_two_tones_is_no_burst() {
        let refused = |what: &str, iq: &[C32], opens: bool| {
            let mut r = FskReceiver::new(RATE).unwrap();
            assert_eq!(r.process(iq).to_vec(), vec![], "{what}");
            assert_eq!(r.counts().opened > 0, opens, "{what}");
        };
        let noise = |seed| band(RATE, &[], -30.0, 2.0, seed);
        refused("noise", &noise(9), false);
        refused("a carrier", &modulated(400_000, |_| 0.0), true);
        refused("a drifting carrier", &modulated(400_000, |i| 0.2 * i as f64 - 4e4), true);
        for hz in [300.0, 1_000.0, 3_000.0] {
            let tone = |i: usize| 4e4 * (TAU * hz * i as f64 / f64::from(RATE)).sin();
            refused("a tone in FM", &modulated(400_000, tone), true);
        }
        for deviation in [3_000.0, 15_000.0, 60_000.0] {
            for seed in 0..4 {
                // speech stood in for by noise below about 3 kHz
                let mut chance = chance(seed + 3);
                let mut low = [0f64; 2];
                let voice = |_| {
                    low[0] += (chance() - 0.5 - low[0]) / 100.0;
                    low[1] += (low[0] - low[1]) / 100.0;
                    deviation * low[1] / 0.0145
                };
                refused("speech in FM", &modulated(400_000, voice), true);
            }
        }
    }

    #[test]
    fn on_off_keying_is_no_burst() {
        for unit in [60.0, 130.0, 200.0, 350.0, 1_200.0] {
            for level_db in [-10.0, -40.0] {
                let mut air = Keyers::new(f64::from(RATE));
                let mut chance = chance(unit as u64);
                let runs = (0..81).map(|_| if chance() > 0.5 { unit } else { 3.0 * unit });
                let runs = runs.collect();
                assert!(air.add(Keyer { hz: 3e5, level_db, runs, first_s: 0.012, every_s: 0.0 }));
                air.set_noise(-50.0, 6);
                let mut iq = Vec::new();
                air.process(600_000, &mut iq);
                let mut r = FskReceiver::new(RATE).unwrap();
                assert_eq!(r.process(&iq).to_vec(), vec![], "{unit} {level_db}");
                assert!(r.counts().opened > 0);
            }
        }
    }

    #[test]
    fn neither_the_radios_dc_nor_a_carrier_known_as_noise_opens_a_place_or_hides_a_burst() {
        let runs = NRZ.runs(2).0;
        let mut iq = band(RATE, &[keyer(3e5, 35e3, -45.0, 0.1, runs.clone())], -60.0, 0.14, 3);
        for v in &mut iq {
            v.re += 0.316;
        }
        let mut r = FskReceiver::new(RATE).unwrap();
        let got = r.process(&iq).to_vec();
        assert_eq!((got.len(), r.counts().opened), (1, 1));
        assert!(worst(&got[0], &runs).unwrap() < 15.0, "{:?}", worst(&got[0], &runs));
    }

    #[test]
    fn a_burst_without_end_is_given_in_parts() {
        let runs = vec![100.0; 6_000];
        let sent = [keyer(3e5, 35e3, -30.0, 0.05, runs)];
        let got = receive(RATE, &band(RATE, &sent, -50.0, 0.68, 2));
        assert_eq!(got.iter().map(|b| b.cut).collect::<Vec<_>>(), [true, false]);
        for b in &got {
            assert!(b.runs[1..b.runs.len() - 1].iter().all(|r| (r - 100.0).abs() < 8.0));
        }
    }

    #[test]
    fn what_is_no_number_is_silence_other_rates_are_refused_and_the_opening_can_be_set() {
        let runs = NRZ.runs(2).0;
        let mut iq = band(RATE, &[keyer(3e5, 35e3, -20.0, 0.012, runs)], -50.0, 0.05, 7);
        let mut deaf = FskReceiver::new(RATE).unwrap();
        deaf.set_opening(60.0);
        assert_eq!((deaf.process(&iq).len(), deaf.counts()), (0, Counts::default()));
        for i in (0..iq.len()).step_by(977) {
            iq[i] = [C32::new(f32::NAN, 0.0), C32::new(0.0, f32::INFINITY)][i % 2];
        }
        assert_eq!(receive(RATE, &iq).len(), 1);
        assert!(FskReceiver::new(RATES.0 - 1).is_none());
        assert!(FskReceiver::new(RATES.1 + 1).is_none());
    }

    #[test]
    fn a_burst_is_out_within_the_latency_it_states() {
        let runs = NRZ.runs(2).0;
        let end = 0.012 + f64::from(runs.iter().sum::<f32>()) * 1e-6;
        let iq = band(RATE, &[keyer(3e5, 35e3, -20.0, 0.012, runs)], -50.0, 0.06, 7);
        let mut r = FskReceiver::new(RATE).unwrap();
        let by = (end * f64::from(RATE)) as usize + r.latency();
        assert_eq!(r.process(&iq[..by]).len(), 1);
        assert_eq!(r.bursts().len(), 1);
    }

    /// Deviations, rates and codes a sensor may use.
    const KINDS: [Sent; 9] = [
        Sent::new(10_000.0, 1_000.0, 30, false),
        Sent::new(10_000.0, 10_000.0, 160, false),
        Sent::new(20_000.0, 4_800.0, 100, true),
        NRZ,
        Sent::new(35_000.0, 9_600.0, 100, true),
        Sent::new(35_000.0, 17_240.0, 200, false),
        Sent::new(50_000.0, 38_400.0, 400, false),
        Sent::new(80_000.0, 2_000.0, 60, false),
        Sent::new(80_000.0, 40_000.0, 400, false),
    ];

    #[test]
    #[ignore = "a measurement: cargo test --release -- --ignored sensitivity --nocapture"]
    fn sensitivity() {
        let snrs = [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 15.0, 20.0];
        println!("deviation, bit/s, code: % of 100 bursts with all runs right at {snrs:?} dB");
        for s in KINDS {
            let row: Vec<String> =
                snrs.iter().map(|&d| format!("{:4.0}", 100.0 * read(s, d, 100))).collect();
            let code = if s.manchester { "Manchester" } else { "NRZ" };
            println!("{:6} {:6} {code:10} {}", s.deviation, s.bit_rate, row.join(""));
        }
    }

    #[test]
    #[ignore = "a measurement (just dsp-bench)"]
    fn throughput() {
        let sent: Vec<FskKeyer> = (0..8)
            .map(|i| {
                let hz = [-6e5, 5e5][i % 2];
                keyer(hz, 35e3, -30.0, 0.1 + 0.2 * i as f64, NRZ.runs(i as u64 + 1).0)
            })
            .collect();
        let four = &sent[..];
        for (what, sent, most) in [("noise", &four[..0], 0.4), ("4 bursts a second", four, 0.6)] {
            let iq = band(RATE, sent, -50.0, 2.0, 1);
            // the best of five: another process takes time and never gives any
            let mut best = f64::INFINITY;
            for _ in 0..5 {
                let mut r = FskReceiver::new(RATE).unwrap();
                let t = std::time::Instant::now();
                let n: usize = iq.chunks(20_000).map(|c| r.process(c).len()).sum();
                best = best.min(t.elapsed().as_secs_f64() / 2.0);
                assert_eq!(n, sent.len(), "{what}");
            }
            println!("fsk at 2 MS/s, {what}: {:.1} % of one core", 100.0 * best);
            assert!(best < most, "{what}: {best}");
        }
    }
}
