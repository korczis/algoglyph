//! Receiving a row live: wideband IQ in, sound or symbols out, block after block. The analogue rows
//! use the receivers a listener already has ([`WfmReceiver`], [`NfmReceiver`], [`AmReceiver`]), single
//! sideband a channel of its own, and the linear rows [`LinearReceiver`] behind a resampler.
//!
//! What may be told to each stands in [`live::LIVE`]; [`Stream::set`] takes nothing else.

use super::super::decim::Decimator;
use super::super::fm::{Channelizer, PlanError, WfmReceiver, AUDIO_RATE, COMPOSITE_RATE};
use super::super::narrow::{front, power_db, AmReceiver, NfmReceiver, NARROW_RATE};
use super::super::resample::Resampler;
use super::super::C32;
use super::analog::{Amplitude, AmplitudeDemodulator, AmplitudeDetector, Sidebands};
use super::linear::Linear;
use super::live::{self, Live};
use super::pulse::Pulse;
use super::sync::{LinearReceiver, Loops};
use super::variants::{self, Map, Recipe};

/// Why a stream is refused, or a setting.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum StreamError {
    /// No row has this name.
    Unknown,
    /// The row has no live receiver.
    NotLive,
    /// The row has no such setting.
    Setting,
    /// The setting does not take this value.
    Value,
    /// The sample rate or the offset cannot be received.
    Plan,
}

impl StreamError {
    /// A number for each, for a caller that has nothing else.
    pub fn code(self) -> u32 {
        match self {
            Self::Unknown => 1,
            Self::NotLive => 2,
            Self::Setting => 3,
            Self::Value => 4,
            Self::Plan => 5,
        }
    }
}

impl From<PlanError> for StreamError {
    fn from(_: PlanError) -> Self {
        Self::Plan
    }
}

/// What a receiver says of itself. A number it does not know is NaN.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Status {
    /// The channel's power, dBFS.
    pub level_db: f64,
    /// Values a moment of the output holds: 1 for sound, 2 for left and right or for a point.
    pub width: f64,
    /// Moments a second: sound samples, or symbols as the loop has them.
    pub rate: f64,
    /// 1 when the pilot, or the points, are held; 0 when not.
    pub locked: f64,
    /// The error vector's magnitude, a share of the points' level.
    pub evm: f64,
    /// Where the carrier lies from where the receiver was told, Hz.
    pub carrier: f64,
}

impl Status {
    /// The same in the order of the fields.
    pub fn row(&self) -> [f64; 6] {
        [self.level_db, self.width, self.rate, self.locked, self.evm, self.carrier]
    }
}

/// Single sideband: the channel at [`NARROW_RATE`], sound at [`AUDIO_RATE`] with its level held.
#[derive(Clone, Debug)]
struct Sideband {
    front: Channelizer,
    narrow: Decimator<C32>,
    channel: Resampler<C32>,
    detector: AmplitudeDemodulator,
    /// The sound's mean square, and how fast it follows up and down.
    power: f32,
    rise: f32,
    fall: f32,
    level_db: f32,
    wide: Vec<C32>,
    near: Vec<C32>,
    chan: Vec<C32>,
    other: Vec<f32>,
}

/// The level single sideband is brought to, and what a silent channel may be raised by.
const SOUND: f32 = 0.2;
const MOST_GAIN: f32 = 3000.0;

impl Sideband {
    fn new(rate: u32, offset: f64, sidebands: Sidebands, width: f64) -> Result<Self, StreamError> {
        let (front, narrow) = front(rate, offset)?;
        let spec = Amplitude { sidebands, carrier: 0.0, edge: 300.0, rate: f64::from(AUDIO_RATE) };
        let detector = AmplitudeDemodulator::new(spec, AmplitudeDetector::Sideband).map_err(|_| StreamError::Plan)?;
        let follow = |seconds: f64| (1.0 - (-1.0 / (f64::from(AUDIO_RATE) * seconds)).exp()) as f32;
        Ok(Self {
            front,
            narrow,
            channel: Resampler::new(f64::from(NARROW_RATE), 3, 5, width, width + 600.0, 70.0),
            detector,
            power: 0.0,
            rise: follow(0.005),
            fall: follow(0.5),
            level_db: -120.0,
            wide: Vec::new(),
            near: Vec::new(),
            chan: Vec::new(),
            other: Vec::new(),
        })
    }

    fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        self.wide.clear();
        self.front.process(iq, &mut self.wide);
        self.near.clear();
        self.narrow.process(&self.wide, &mut self.near);
        self.chan.clear();
        self.channel.process(&self.near, &mut self.chan);
        self.level_db = power_db(&self.chan).unwrap_or(self.level_db);
        let start = out.len();
        self.detector.process(&self.chan, out, &mut self.other);
        for v in &mut out[start..] {
            let now = *v * *v;
            self.power += if now > self.power { self.rise } else { self.fall } * (now - self.power);
            *v = (*v * (SOUND / self.power.sqrt().max(1e-9)).min(MOST_GAIN)).clamp(-1.0, 1.0);
        }
    }
}

/// The timing loop, as a share of the symbol rate: slow, so that dense tables do not shake.
const TIMING: f64 = 0.002;
/// Samples a symbol before the loops.
const SPS: u32 = 8;

/// A linear row: the channel at about [`SPS`] samples a symbol, then the loops.
#[derive(Clone, Debug)]
struct Points {
    front: Channelizer,
    narrow: Resampler<C32>,
    receiver: LinearReceiver,
    /// Samples a second at the receiver.
    rate: f64,
    level_db: f32,
    wide: Vec<C32>,
    chan: Vec<C32>,
    points: Vec<C32>,
}

/// The smallest ratio `up / down` within a thousandth of `share`. The loops take up the rest.
fn ratio(share: f64) -> (usize, usize) {
    let down = |up: usize| (up as f64 / share).round().max(1.0);
    let near = |up: &usize| (down(*up) * share / *up as f64 - 1.0).abs() < 0.001;
    // the test walks every symbol rate there is and finds one under 256
    let up = (1..512).find(near).unwrap_or(512);
    (up, down(up) as usize)
}
impl Points {
    fn new(rate: u32, offset: f64, spec: &Recipe, told: &impl Fn(&str) -> f64) -> Result<Self, StreamError> {
        let (map, turn) = match *spec {
            Recipe::Linear { map, offset: false, turn } => (map, turn),
            Recipe::Steps { m, turn } => (Map::Psk(m, 0.0), turn),
            _ => return Err(StreamError::NotLive),
        };
        let (symbols, rolloff) = (told("symbol-rate"), told("rolloff"));
        let comp = f64::from(COMPOSITE_RATE);
        let half = symbols * (1.0 + rolloff) / 2.0;
        let stop = (half + symbols).min(0.48 * comp);
        let (up, down) = ratio(symbols * f64::from(SPS) / comp);
        let linear = Linear {
            constellation: map.points().map_err(|_| StreamError::NotLive)?,
            pulse: Pulse::RootRaisedCosine { roll: rolloff, span: 8 },
            sps: SPS,
            turn,
            offset: false,
        };
        let loops = Loops { timing: TIMING, carrier: told("carrier-loop") / 100.0 };
        Ok(Self {
            front: Channelizer::new(rate, offset, half, stop)?,
            narrow: Resampler::new(comp, up, down, half, stop, 60.0),
            receiver: LinearReceiver::new(&linear, loops).map_err(|_| StreamError::NotLive)?,
            rate: comp * up as f64 / down as f64,
            level_db: -120.0,
            wide: Vec::new(),
            chan: Vec::new(),
            points: Vec::new(),
        })
    }

    fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        self.wide.clear();
        self.front.process(iq, &mut self.wide);
        self.chan.clear();
        self.narrow.process(&self.wide, &mut self.chan);
        self.level_db = power_db(&self.chan).unwrap_or(self.level_db);
        self.points.clear();
        self.receiver.process(&self.chan, &mut self.points);
        out.extend(self.points.iter().flat_map(|p| [p.re, p.im]));
    }
}

#[derive(Clone, Debug)]
enum Receiver {
    Wfm(Box<WfmReceiver>),
    Nfm(Box<NfmReceiver>),
    Am(Box<AmReceiver>),
    Sideband(Box<Sideband>),
    Points(Box<Points>),
}

/// A row received live.
#[derive(Clone, Debug)]
pub struct Stream {
    live: &'static Live,
    recipe: Recipe,
    rate: u32,
    offset: f64,
    /// The settings' values, in the order of `live.settings`.
    values: Vec<f64>,
    receiver: Receiver,
}

impl Stream {
    /// The receiver of a row, by any of its names, `offset` Hz from the centre of a band sampled at
    /// `rate`, with every setting as it starts.
    pub fn new(name: &str, rate: u32, offset: f64) -> Result<Self, StreamError> {
        let row = variants::find(name).ok_or(StreamError::Unknown)?;
        let live = live::find(row.id).ok_or(StreamError::NotLive)?;
        let values: Vec<f64> = live.settings.iter().map(|s| s.default).collect();
        let receiver = build(live, &row.recipe, rate, offset, &values)?;
        Ok(Self { live, recipe: row.recipe, rate, offset, values, receiver })
    }

    /// The row's id.
    pub fn id(&self) -> &'static str {
        self.live.id
    }

    /// What a setting is now.
    pub fn get(&self, id: &str) -> Option<f64> {
        self.live.settings.iter().position(|s| s.id == id).map(|i| self.values[i])
    }

    /// Tell the receiver something. A width and a switch act on the receiver as it runs, the rest
    /// begins it anew. Refused, and nothing changes, unless the setting takes the value.
    pub fn set(&mut self, id: &str, value: f64) -> Result<(), StreamError> {
        let i = self.live.settings.iter().position(|s| s.id == id).ok_or(StreamError::Setting)?;
        if !self.live.settings[i].choice.takes(value) {
            return Err(StreamError::Value);
        }
        match (&mut self.receiver, id) {
            (Receiver::Wfm(w), "width") => w.set_width(value)?,
            (Receiver::Wfm(w), "stereo") => w.stereo_out = value != 0.0,
            (Receiver::Wfm(w), "blend") => w.blend.enabled = value != 0.0,
            (Receiver::Nfm(r), "width") => r.set_width(value)?,
            (Receiver::Am(r), "width") => r.set_width(value)?,
            _ => {
                let mut values = self.values.clone();
                values[i] = value;
                self.receiver = build(self.live, &self.recipe, self.rate, self.offset, &values)?;
            }
        }
        self.values[i] = value;
        Ok(())
    }

    /// Receive `iq` and append what it says to `out`, [`Status::width`] values a moment.
    pub fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        match &mut self.receiver {
            Receiver::Wfm(r) => r.process(iq, out),
            Receiver::Nfm(r) => r.process(iq, out),
            Receiver::Am(r) => r.process(iq, out),
            Receiver::Sideband(r) => r.process(iq, out),
            Receiver::Points(r) => r.process(iq, out),
        }
    }

    pub fn status(&self) -> Status {
        let sound = |level: f32| Status {
            level_db: f64::from(level),
            width: 1.0,
            rate: f64::from(AUDIO_RATE),
            locked: f64::NAN,
            evm: f64::NAN,
            carrier: f64::NAN,
        };
        match &self.receiver {
            Receiver::Wfm(r) => Status {
                width: if r.stereo_out { 2.0 } else { 1.0 },
                locked: f64::from(u8::from(r.pilot_locked())),
                ..sound(r.level_db)
            },
            Receiver::Nfm(r) => sound(r.level_db),
            Receiver::Am(r) => sound(r.level_db),
            Receiver::Sideband(r) => sound(r.level_db),
            Receiver::Points(r) => {
                let symbols = r.rate / r.receiver.symbol_length();
                Status {
                    width: 2.0,
                    rate: symbols,
                    locked: f64::from(u8::from(r.receiver.locked())),
                    evm: r.receiver.evm(),
                    carrier: r.receiver.offset() * symbols,
                    ..sound(r.level_db)
                }
            }
        }
    }
}

fn build(live: &Live, recipe: &Recipe, rate: u32, offset: f64, values: &[f64]) -> Result<Receiver, StreamError> {
    // a setting this asks for and the list lacks is NaN, which every receiver refuses
    let told = |id: &str| live.settings.iter().zip(values).find(|(s, _)| s.id == id).map_or(f64::NAN, |(_, v)| *v);
    Ok(match (live.id, *recipe) {
        ("wfm", _) => {
            let mut w = WfmReceiver::new(rate, offset, told("deemphasis") * 1e-6)?;
            w.set_width(told("width"))?;
            w.stereo_out = told("stereo") == 1.0;
            w.blend.enabled = told("blend") == 1.0;
            Receiver::Wfm(Box::new(w))
        }
        ("nfm", _) => Receiver::Nfm(Box::new(NfmReceiver::new(rate, offset, told("width") / 2.0, told("deviation"), told("audio"))?)),
        ("am", _) => Receiver::Am(Box::new(AmReceiver::new(rate, offset, told("width"))?)),
        (_, Recipe::Amplitude { sidebands, .. }) => Receiver::Sideband(Box::new(Sideband::new(rate, offset, sidebands, told("width"))?)),
        _ => Receiver::Points(Box::new(Points::new(rate, offset, recipe, &told)?)),
    })
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::{add_noise, Modulation, Transmitter};
    use super::super::super::{measure, Sample};
    use super::super::analog::AmplitudeModulator;
    use super::super::linear::LinearModulator;
    use super::super::live::{Choice, LIVE};
    use super::*;

    const RATE: u32 = 2_000_000;
    const OFFSET: f64 = 250_000.0;

    /// `x` at `rate` brought to [`RATE`] and moved `by` Hz up, in weak noise.
    fn on_air(x: &[C32], rate: u32, by: f64) -> Vec<C32> {
        let d = (1..=rate).rev().find(|d| rate % d == 0 && RATE % d == 0).unwrap();
        let mut up = Resampler::<C32>::new(f64::from(rate), (RATE / d) as usize, (rate / d) as usize, 0.3 * f64::from(rate), 0.5 * f64::from(rate), 60.0);
        let mut out = Vec::new();
        up.process(x, &mut out);
        for (i, v) in out.iter_mut().enumerate() {
            let (s, c) = (core::f64::consts::TAU * (by * i as f64 / f64::from(RATE)).fract()).sin_cos();
            *v = (*v * C32::new(c as f32, s as f32)).scale(0.1);
        }
        add_noise(&mut out, -50.0, 7);
        out
    }

    fn station(m: Modulation, tone: f64, deviation: f64, seconds: f64) -> Vec<C32> {
        let mut t = Transmitter::new(f64::from(RATE), m, OFFSET, -20.0, tone, deviation).noise(-50.0, 3);
        if m == Modulation::Wfm {
            t.set_stereo(3_000.0);
        }
        let mut iq = Vec::new();
        t.process((seconds * f64::from(RATE)) as usize, &mut iq);
        iq
    }

    /// Two sounds at once, one in each sideband.
    fn sidebands(upper: f64, lower: f64, seconds: f64) -> Vec<C32> {
        let rate = f64::from(AUDIO_RATE);
        let spec = Amplitude { sidebands: Sidebands::Independent, carrier: 0.0, edge: 300.0, rate };
        let tone = |f: f64| -> Vec<f32> { (0..(seconds * rate) as usize).map(|i| (core::f64::consts::TAU * f * i as f64 / rate).sin() as f32 * 0.4).collect() };
        let mut x = Vec::new();
        AmplitudeModulator::new(spec).unwrap().process(&tone(upper), &tone(lower), &mut x);
        on_air(&x, AUDIO_RATE, OFFSET)
    }

    fn symbols(id: &str, baud: u32, by: f64, count: u32) -> Vec<C32> {
        let (map, turn) = match variants::find(id).unwrap().recipe {
            Recipe::Linear { map, turn, .. } => (map, turn),
            Recipe::Steps { m, turn } => (Map::Psk(m, 0.0), turn),
            _ => unreachable!(),
        };
        let constellation = map.points().unwrap();
        let m = constellation.points().len() as u32;
        let spec = Linear { turn, ..Linear::new(constellation, Pulse::RootRaisedCosine { roll: 0.35, span: 8 }, SPS) };
        let mut seed = 11u32;
        let labels: Vec<u32> = (0..count).map(|_| { seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223); (seed >> 16) % m }).collect();
        let mut x = Vec::new();
        LinearModulator::new(spec).unwrap().process(&labels, &mut x);
        on_air(&x, baud * SPS, OFFSET + by)
    }

    fn signal(id: &str) -> Vec<C32> {
        match id {
            "wfm" => station(Modulation::Wfm, 1_000.0, 10_000.0, 0.8),
            "nfm" => station(Modulation::Nfm, 1_000.0, 2_500.0, 0.2),
            "am" => station(Modulation::Am, 1_000.0, 0.5, 0.2),
            "usb" | "lsb" => sidebands(1_000.0, 1_700.0, 0.2),
            _ => symbols(id, 4_800, 0.0, 400),
        }
    }

    fn hear(s: &mut Stream, iq: &[C32]) -> Vec<f32> {
        let mut out = Vec::new();
        s.process(iq, &mut out);
        out
    }

    fn new(id: &str) -> Stream {
        Stream::new(id, RATE, OFFSET).unwrap()
    }

    /// Every setting of every row takes what it offers, says it, and changes what comes out.
    #[test]
    fn a_setting_changes_what_comes_out() {
        for l in LIVE {
            let mut iq = signal(l.id);
            // weak enough for the treble to be taken away
            add_noise(&mut iq, -24.0, 9);
            let as_it_starts = hear(&mut new(l.id), &iq);
            assert!(as_it_starts.len() > 500 && as_it_starts.iter().all(|v| v.is_finite()), "{}", l.id);
            for s in l.settings {
                let others: Vec<f64> = match s.choice {
                    Choice::Range { min, max, .. } => vec![min, max],
                    Choice::Of(all) => all.iter().map(|v| v.0).collect(),
                    Choice::Switch => vec![0.0, 1.0],
                };
                for v in others.into_iter().filter(|v| *v != s.default) {
                    let mut told = new(l.id);
                    assert_eq!((told.get(s.id), told.set(s.id, v), told.get(s.id)), (Some(s.default), Ok(()), Some(v)));
                    assert_ne!(hear(&mut told, &iq), as_it_starts, "{}: {} = {v}", l.id, s.id);
                }
            }
        }
    }

    #[test]
    fn what_it_does_not_take_is_refused_and_changes_nothing() {
        let refused = |name, rate, offset| Stream::new(name, rate, offset).map(|s| s.id());
        assert_eq!(refused("no-such-row", RATE, 0.0), Err(StreamError::Unknown));
        assert_eq!(refused("ofdm", RATE, 0.0), Err(StreamError::NotLive));
        assert_eq!(refused("FM", RATE, 0.0), Ok("wfm"));
        for l in LIVE {
            assert_eq!(refused(l.id, 1_000, 0.0), Err(StreamError::Plan), "{}", l.id);
        }
        let mut s = new("nfm");
        assert_eq!(s.set("stereo", 1.0), Err(StreamError::Setting));
        assert_eq!(s.set("width", 1.0), Err(StreamError::Value));
        assert_eq!(s.set("deviation", f64::NAN), Err(StreamError::Value));
        assert_eq!((s.get("width"), s.get("stereo")), (Some(12_000.0), None));
        let codes = [StreamError::Unknown, StreamError::NotLive, StreamError::Setting, StreamError::Value, StreamError::Plan].map(StreamError::code);
        assert_eq!(codes, [1, 2, 3, 4, 5]);
        // a row the points' receiver cannot follow
        for id in ["oqpsk", "ook", "ofdm"] {
            let r = Points::new(RATE, 0.0, &variants::find(id).unwrap().recipe, &|s: &str| if s == "symbol-rate" { 4_800.0 } else { 0.35 });
            assert_eq!(r.map(|_| ()), Err(StreamError::NotLive), "{id}");
        }
    }

    /// Of a stereo station the louder side is told, which its treble boost makes the higher one.
    #[test]
    fn sound_is_what_was_said() {
        for (id, tone) in [("wfm", 3_000.0), ("nfm", 1_000.0), ("am", 1_000.0), ("usb", 1_000.0), ("lsb", 1_700.0)] {
            let mut s = new(id);
            let out = hear(&mut s, &signal(id));
            let end = &out[out.len() - 4_096..];
            let heard = measure::dominant_frequency(end, f64::from(AUDIO_RATE));
            assert!((heard - tone).abs() < 3.0, "{id}: {heard}");
            let st = s.status();
            assert!(st.level_db > -40.0 && st.level_db < -10.0, "{id}: {st:?}");
            assert_eq!((st.width, st.rate), (1.0, 48_000.0));
            assert!(st.evm.is_nan() && st.carrier.is_nan() && st.row()[0] == st.level_db);
        }
    }

    #[test]
    fn a_sideband_keeps_the_other_out_and_its_own_level() {
        let power = |x: &[f32], f: f64| {
            let (mut re, mut im) = (0.0, 0.0);
            for (i, v) in x.iter().enumerate() {
                let (s, c) = (core::f64::consts::TAU * f * i as f64 / 48_000.0).sin_cos();
                re += f64::from(*v) * c;
                im += f64::from(*v) * s;
            }
            10.0 * ((re * re + im * im) / (x.len() * x.len()) as f64).log10()
        };
        let iq = sidebands(1_000.0, 1_700.0, 0.3);
        let faint: Vec<C32> = iq.iter().map(|v| v.scale(0.1)).collect();
        let out = hear(&mut new("usb"), &iq);
        let end = &out[out.len() - 4_800..];
        assert!(power(end, 1_000.0) - power(end, 1_700.0) > 40.0, "{} {}", power(end, 1_000.0), power(end, 1_700.0));
        let weak = hear(&mut new("usb"), &faint);
        let rms = |x: &[f32]| (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt();
        assert!((rms(&weak[weak.len() - 4_800..]) / rms(end) - 1.0).abs() < 0.05, "ten times fainter sounds as loud");
        assert!(rms(end) > 0.1 && end.iter().all(|v| v.abs() <= 1.0));
    }

    #[test]
    fn stereo_comes_as_two_and_the_pilot_is_said() {
        let iq = signal("wfm");
        let mut s = new("wfm");
        s.set("stereo", 1.0).unwrap();
        let out = hear(&mut s, &iq);
        assert_eq!(out.len(), 2 * hear(&mut new("wfm"), &iq).len());
        assert_eq!((s.status().width, s.status().locked), (2.0, 1.0));
        assert_eq!(new("wfm").status().locked, 0.0);
    }

    /// Every table is held, the points lie by it, and the carrier and the rate are the sender's.
    #[test]
    fn points_are_held_and_the_carrier_is_found() {
        for l in LIVE.iter().filter(|l| l.settings.iter().any(|s| s.id == "symbol-rate")) {
            let mut s = new(l.id);
            assert_eq!(s.status().locked, 0.0, "{}", l.id);
            let out = hear(&mut s, &symbols(l.id, 4_800, 12.0, 8_000));
            let st = s.status();
            assert!((out.len() as f64 / 2.0 - 8_000.0).abs() < 40.0, "{}: {}", l.id, out.len());
            assert_eq!((st.width, st.locked), (2.0, 1.0), "{}: {st:?}", l.id);
            assert!(st.evm < 0.1, "{}: {st:?}", l.id);
            assert!((st.carrier - 12.0).abs() < 3.0, "{}: {st:?}", l.id);
            assert!((st.rate / 4_800.0 - 1.0).abs() < 0.002, "{}: {st:?}", l.id);
        }
        // and in noise nothing is
        let mut noise = vec![C32::default(); 1_000_000];
        add_noise(&mut noise, -20.0, 5);
        let mut s = new("qpsk");
        hear(&mut s, &noise);
        assert_eq!(s.status().locked, 0.0, "{:?}", s.status());
    }

    #[test]
    fn a_ratio_is_near_and_small() {
        for symbols in (1_000..=40_000).step_by(7) {
            let share = f64::from(symbols * SPS) / f64::from(COMPOSITE_RATE);
            let (up, down) = ratio(share);
            assert!(up < 256 && (up as f64 / down as f64 / share - 1.0).abs() < 0.00101, "{symbols}: {up}/{down}");
        }
        assert_eq!(ratio(0.8), (4, 5));
    }

    /// However the stream is cut, the same comes out.
    #[test]
    fn a_cut_changes_nothing() {
        for id in ["usb", "nfm", "qpsk"] {
            let iq = signal(id);
            let whole = hear(&mut new(id), &iq);
            let mut s = new(id);
            let mut parts = Vec::new();
            for part in iq.chunks(4_097) {
                s.process(part, &mut parts);
            }
            assert_eq!(parts.len(), whole.len(), "{id}");
            let most = parts.iter().zip(&whole).map(|(a, b)| (a - b).abs()).fold(0.0, f32::max);
            assert!(most < 1e-3, "{id}: {most}");
        }
    }
}
