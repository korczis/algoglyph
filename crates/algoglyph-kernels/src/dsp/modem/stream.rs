//! Receiving a row live: wideband IQ in, sound or symbols out, block after block. The analogue rows
//! use the receivers a listener already has ([`WfmReceiver`], [`NfmReceiver`], [`AmReceiver`]), single
//! sideband a channel of its own, and the linear rows [`LinearReceiver`] behind a resampler. Tones keyed
//! in the sound of any of these are read by [`TonePair`] and [`SymbolClock`] behind that receiver.
//!
//! What may be told to each stands in [`live::LIVE`]; [`Stream::set`] takes nothing else.

use super::super::decim::Decimator;
use super::super::fm::{Channelizer, PlanError, WfmReceiver, AUDIO_RATE, COMPOSITE_RATE};
use super::super::narrow::{front, power_db, AmReceiver, NfmReceiver, NARROW_RATE};
use super::super::resample::Resampler;
use super::super::C32;
use super::analog::{Amplitude, AmplitudeDemodulator, AmplitudeDetector, Sidebands};
use super::clock::SymbolClock;
use super::linear::Linear;
use super::live::{self, Live};
use super::pulse::Pulse;
use super::sync::{LinearReceiver, Loops};
use super::tones::TonePair;
use super::variants::{self, Carrier, Map, Recipe};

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
    /// 1 when the pilot, or the points and the instants of their symbols, look held; 0 when not.
    ///
    /// For points it is a judgement of the last few hundred symbols, not a proof. It comes about 500
    /// symbols after they begin, but 1500 to 2000 after something 60 dB louder, and late or never where
    /// the points stay blurred. It stays for up to some 600 symbols after they end or their rate
    /// changes. With a small roll-off or in noise it can go and come back while the points are good. A
    /// carrier without symbols, or one symbol sent over and over, reads 0. So do points read at another
    /// symbol rate than the sender's, but for a few symbols now and then, and for up to some 250 when
    /// the roll-off told is narrower than the sender's: ask for a lock that lasts.
    /// `LinearReceiver::locked` says more.
    ///
    /// For keyed tones it judges the last hundred symbols or so, and comes some 25 symbols after they begin.
    /// A single tone and tones read at another symbol rate read 0; so may right ones in much noise
    /// (`SymbolClock::locked`).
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
    /// The square of the sound's peak: it follows a louder sound at once, and lets go of it slowly.
    peak: f32,
    fall: f32,
    level_db: f32,
    wide: Vec<C32>,
    near: Vec<C32>,
    chan: Vec<C32>,
    other: Vec<f32>,
}

/// The peak single sideband is brought to, and what a silent channel may be raised by.
const SOUND: f32 = 0.5;
const MOST_GAIN: f32 = 3000.0;

impl Sideband {
    fn new(rate: u32, offset: f64, sidebands: Sidebands, width: f64) -> Result<Self, StreamError> {
        let (front, narrow) = front(rate, offset)?;
        let spec = Amplitude { sidebands, carrier: 0.0, edge: 300.0, rate: f64::from(AUDIO_RATE) };
        let detector = AmplitudeDemodulator::new(spec, AmplitudeDetector::Sideband).map_err(|_| StreamError::Plan)?;
        Ok(Self {
            front,
            narrow,
            channel: Self::filter(width),
            detector,
            peak: 0.0,
            fall: (1.0 - (-1.0 / (f64::from(AUDIO_RATE) * 0.5)).exp()) as f32,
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
        let start = out.len();
        self.detector.process(&self.chan, out, &mut self.other);
        // of the wanted side alone, before the gain below: whoever sends on the other side is not this signal
        let own = &out[start..];
        if !own.is_empty() {
            let power = own.iter().map(|v| v * v).sum::<f32>() / own.len() as f32 * 2.0;
            self.level_db = 10.0 * (power + 1e-12).log10();
        }
        for v in &mut out[start..] {
            let now = *v * *v;
            self.peak = now.max(self.peak + self.fall * (now - self.peak));
            *v *= (SOUND / self.peak.sqrt().max(1e-9)).min(MOST_GAIN);
        }
    }

    fn filter(width: f64) -> Resampler<C32> {
        Resampler::new(f64::from(NARROW_RATE), 3, 5, width, width + 600.0, 70.0)
    }

    /// Another channel filter in front of everything else as it runs, so the sound keeps its level.
    fn set_width(&mut self, width: f64) {
        self.channel = Self::filter(width);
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
    Tones(Box<Tones>),
}

impl Receiver {
    /// Another width as it runs. The points' receiver has none.
    fn set_width(&mut self, width: f64) -> Result<(), StreamError> {
        match self {
            Self::Wfm(r) => r.set_width(width)?,
            Self::Nfm(r) => r.set_width(width)?,
            Self::Am(r) => r.set_width(width)?,
            Self::Sideband(r) => r.set_width(width),
            Self::Tones(r) => r.sound.set_width(width)?,
            Self::Points(_) => return Err(StreamError::Setting),
        }
        Ok(())
    }

    fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        match self {
            Self::Wfm(r) => r.process(iq, out),
            Self::Nfm(r) => r.process(iq, out),
            Self::Am(r) => r.process(iq, out),
            Self::Sideband(r) => r.process(iq, out),
            Self::Points(r) => r.process(iq, out),
            Self::Tones(r) => r.process(iq, out),
        }
    }

    fn level_db(&self) -> f32 {
        match self {
            Self::Wfm(r) => r.level_db,
            Self::Nfm(r) => r.level_db,
            Self::Am(r) => r.level_db,
            Self::Sideband(r) => r.level_db,
            Self::Points(r) => r.level_db,
            Self::Tones(r) => r.sound.level_db(),
        }
    }
}

/// Two tones keyed in the sound of another receiver.
#[derive(Clone, Debug)]
struct Tones {
    sound: Receiver,
    pair: TonePair,
    clock: SymbolClock,
    heard: Vec<f32>,
    soft: Vec<f32>,
}

impl Tones {
    /// The highest sound the tones are looked for in: the highest tone and its sidebands.
    const TOP: f64 = 4_000.0;
    /// Only the sound's level depends on it, and the tones are weighed by their own.
    const DEVIATION: f64 = 5_000.0;

    fn new(carrier: Carrier, rate: u32, offset: f64, told: &impl Fn(&str) -> f64) -> Result<Self, StreamError> {
        let width = told("width");
        let sound = match carrier {
            Carrier::Fm => Receiver::Nfm(Box::new(NfmReceiver::new(rate, offset, width / 2.0, Self::DEVIATION, Self::TOP)?)),
            Carrier::Am => Receiver::Am(Box::new(AmReceiver::new(rate, offset, width)?)),
            Carrier::Usb => Receiver::Sideband(Box::new(Sideband::new(rate, offset, Sidebands::Upper, width)?)),
        };
        let (at, baud) = (f64::from(AUDIO_RATE), told("symbol-rate"));
        let pair = TonePair::new(told("mark"), told("space"), baud, at).ok_or(StreamError::Plan)?;
        let clock = SymbolClock::new(at / baud).ok_or(StreamError::Plan)?;
        Ok(Self { sound, pair, clock, heard: Vec::new(), soft: Vec::new() })
    }

    fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        self.heard.clear();
        self.sound.process(iq, &mut self.heard);
        self.soft.clear();
        self.pair.process(&self.heard, &mut self.soft);
        self.clock.process(&self.soft, out);
    }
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
            (r, "width") => r.set_width(value)?,
            (Receiver::Wfm(w), "stereo") => w.stereo_out = value != 0.0,
            (Receiver::Wfm(w), "blend") => w.blend.enabled = value != 0.0,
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
        self.receiver.process(iq, out);
    }

    pub fn status(&self) -> Status {
        let sound = Status {
            level_db: f64::from(self.receiver.level_db()),
            width: 1.0,
            rate: f64::from(AUDIO_RATE),
            locked: f64::NAN,
            evm: f64::NAN,
            carrier: f64::NAN,
        };
        match &self.receiver {
            Receiver::Nfm(_) | Receiver::Am(_) | Receiver::Sideband(_) => sound,
            Receiver::Wfm(r) => Status {
                width: if r.stereo_out { 2.0 } else { 1.0 },
                locked: f64::from(u8::from(r.pilot_locked())),
                ..sound
            },
            Receiver::Tones(r) => Status {
                rate: f64::from(AUDIO_RATE) / r.clock.sps(),
                locked: f64::from(u8::from(r.clock.locked())),
                ..sound
            },
            Receiver::Points(r) => {
                let symbols = r.rate / r.receiver.symbol_length();
                Status {
                    width: 2.0,
                    rate: symbols,
                    locked: f64::from(u8::from(r.receiver.locked())),
                    evm: r.receiver.evm(),
                    carrier: r.receiver.offset() * symbols,
                    ..sound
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
        (_, Recipe::Audio(carrier)) => Receiver::Tones(Box::new(Tones::new(carrier, rate, offset, &told)?)),
        _ => Receiver::Points(Box::new(Points::new(rate, offset, recipe, &told)?)),
    })
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::{add_noise, Modulation, Transmitter};
    use super::super::super::{measure, Sample};
    use super::super::analog::AmplitudeModulator;
    use super::super::linear::LinearModulator;
    use super::super::live::{Choice, Domain, LIVE};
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

    fn message(n: usize) -> Vec<bool> {
        let mut seed = 5u32;
        (0..n).map(|_| { seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223); seed >> 16 & 1 == 1 }).collect()
    }

    /// Packet radio's tones on the row's carrier, each with its loudness.
    fn keyed(id: &str, bits: &[bool], loud: [f64; 2]) -> Vec<C32> {
        let rate = f64::from(AUDIO_RATE);
        let (mut tone, mut turn) = (0.0f64, 0.0f64);
        let sound: Vec<f32> = (0..bits.len() * 40).map(|i| {
            let k = usize::from(!bits[i / 40]);
            tone = (tone + core::f64::consts::TAU * [1_200.0, 2_200.0][k] / rate) % core::f64::consts::TAU;
            (0.5 * loud[k] * tone.sin()) as f32
        }).collect();
        let x: Vec<C32> = match id {
            "afsk-fm" => sound.iter().map(|v| {
                turn = (turn + core::f64::consts::TAU * 5_000.0 * f64::from(*v) / rate) % core::f64::consts::TAU;
                C32::new(turn.cos() as f32, turn.sin() as f32)
            }).collect(),
            "afsk-am" => sound.iter().map(|v| C32::new(0.5 + 0.8 * v, 0.0)).collect(),
            _ => {
                let mut x = Vec::new();
                let spec = Amplitude { sidebands: Sidebands::Upper, carrier: 0.0, edge: 300.0, rate };
                AmplitudeModulator::new(spec).unwrap().process(&sound, &[], &mut x);
                x
            }
        };
        on_air(&x, AUDIO_RATE, OFFSET)
    }

    fn signal(id: &str) -> Vec<C32> {
        match id {
            "wfm" => station(Modulation::Wfm, 1_000.0, 10_000.0, 0.8),
            "nfm" => station(Modulation::Nfm, 1_000.0, 2_500.0, 0.2),
            "am" => station(Modulation::Am, 1_000.0, 0.5, 0.2),
            "usb" | "lsb" => sidebands(1_000.0, 1_700.0, 0.2),
            "afsk-fm" | "afsk-am" | "afsk-usb" => keyed(id, &message(600), [1.0, 1.0]),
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
        // the level is its own side's too: the same whether the other side sends, and far down when it alone does
        for (id, own, beside) in [("usb", (1_000.0, 0.0), (0.0, 1_700.0)), ("lsb", (0.0, 1_700.0), (1_000.0, 0.0))] {
            let level = |(upper, lower)| {
                let (mut s, sent) = (new(id), sidebands(upper, lower, 0.3)); // a tone of 0 Hz is silence
                hear(&mut s, &sent);
                (s.status().level_db, f64::from(power_db(&sent[sent.len() / 2..]).unwrap()))
            };
            let ((alone, sent), (both, _), (none, _)) = (level(own), level((1_000.0, 1_700.0)), level(beside));
            assert!((alone - sent).abs() < 0.5 && (alone - both).abs() < 0.5 && alone - none > 40.0, "{id}: {sent} {alone} {both} {none}");
        }
        // it starts, and is given another width, without a burst: nothing is ever louder than the level it is held at
        let mut s = new("usb");
        let start = hear(&mut s, &iq);
        s.set("width", 2_000.0).unwrap();
        let after = hear(&mut s, &iq);
        let loudest = |x: &[f32]| x.iter().fold(0.0f32, |m, v| m.max(v.abs()));
        assert!(loudest(&start) <= SOUND * 1.001 && loudest(&after) <= SOUND * 1.001, "{} {}", loudest(&start), loudest(&after));
        assert!(loudest(&after[after.len() - 4_800..]) > SOUND * 0.9 && s.get("width") == Some(2_000.0));
        // a block too short to give any sound says nothing new of the level
        let mut silent = 0;
        for sample in iq[..200].chunks(1) {
            let level = s.status().level_db;
            if hear(&mut s, sample).is_empty() {
                silent += 1;
                assert_eq!(s.status().level_db, level);
            }
        }
        assert!(silent > 100, "{silent} of 200 samples gave no sound");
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

    /// On every carrier, with one tone far quieter too, the bits are the ones that were sent.
    #[test]
    fn keyed_tones_are_read_on_every_carrier_and_never_in_noise() {
        for l in LIVE.iter().filter(|l| l.domain == Domain::Bits) {
            for loud in [[1.0, 1.0], [1.0, 0.4], [0.4, 1.0]] {
                let bits = message(1_200);
                let mut s = new(l.id);
                assert_eq!(s.status().locked, 0.0, "{}", l.id);
                let out = hear(&mut s, &keyed(l.id, &bits, loud));
                let st = s.status();
                assert_eq!((st.width, st.locked), (1.0, 1.0), "{} {loud:?}: {st:?}", l.id);
                assert!((st.rate - 1_200.0).abs() < 2.0 && st.evm.is_nan() && st.level_db > -40.0, "{}: {st:?}", l.id);
                let wrong = |late: usize| (100..out.len().min(bits.len())).filter(|i| bits[i - late] != (out[*i] > 0.0)).count();
                let least = (0..20).map(wrong).min().unwrap();
                assert!(out.len() > 1_180 && least == 0, "{} {loud:?}: {least} wrong of {}", l.id, out.len());
            }
            let mut noise = vec![C32::default(); 1_000_000];
            add_noise(&mut noise, -20.0, 5);
            let mut s = new(l.id);
            hear(&mut s, &noise);
            assert_eq!(s.status().locked, 0.0, "{} in noise", l.id);
            // told another symbol rate it says so, once it has settled: the sender sends twice as fast, and a fifth faster
            for told in [600.0, 1_000.0] {
                s = new(l.id);
                s.set("symbol-rate", told).unwrap();
                let iq = keyed(l.id, &message(1_800), [1.0, 1.0]);
                let (settle, rest) = iq.split_at(iq.len() / 3);
                hear(&mut s, settle);
                for part in rest.chunks(50_000) {
                    hear(&mut s, part);
                    assert_eq!(s.status().locked, 0.0, "{} sent at 1200, read at {told}", l.id);
                }
            }
            // nor is one tone alone, which has no symbols
            s = new(l.id);
            hear(&mut s, &keyed(l.id, &[true; 600], [1.0, 1.0]));
            assert_eq!(s.status().locked, 0.0, "{} a single tone", l.id);
            // two tones that cannot be told apart are refused, and the old ones stay
            assert_eq!((s.set("space", 1_250.0), s.get("space")), (Err(StreamError::Plan), Some(2_200.0)));
        }
        assert_eq!(new("qpsk").receiver.set_width(5_000.0), Err(StreamError::Setting));
    }

    /// Every table is held, the points lie by it, and the carrier and the rate are the sender's.
    #[test]
    fn points_are_held_and_the_carrier_is_found() {
        for l in LIVE.iter().filter(|l| l.domain == Domain::Symbols) {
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
        // told another symbol rate it says so, also where the points still lie on a line
        for (id, sent, told) in [("bpsk", 4_800, 7_000.0), ("dbpsk", 2_400, 4_800.0), ("qpsk", 4_800, 9_600.0)] {
            let mut s = new(id);
            s.set("symbol-rate", told).unwrap();
            for part in symbols(id, sent, 0.0, 8_000).chunks(50_000).enumerate() {
                hear(&mut s, part.1);
                assert_eq!(s.status().locked, 0.0, "{id} sent at {sent}, read at {told}, part {}: {:?}", part.0, s.status());
            }
        }
        // and in noise nothing is
        let mut noise = vec![C32::default(); 1_000_000];
        add_noise(&mut noise, -20.0, 5);
        let mut s = new("qpsk");
        hear(&mut s, &noise);
        assert_eq!(s.status().locked, 0.0, "{:?}", s.status());
    }

    /// A sender that stops leaves zeros where the source has no noise of its own.
    #[test]
    fn a_long_silence_is_got_over_by_the_points() {
        let mut s = new("qpsk");
        s.set("symbol-rate", 40_000.0).unwrap();
        let iq = symbols("qpsk", 40_000, 0.0, 6_000);
        hear(&mut s, &iq);
        assert_eq!(s.status().locked, 1.0, "{:?}", s.status());
        for part in 0..3 {
            let out = hear(&mut s, &vec![C32::default(); RATE as usize / 5]);
            let st = s.status();
            assert!(st.locked == 0.0 && st.row().iter().all(|v| v.is_finite()) && out.iter().all(|v| v.is_finite()), "{part}: {st:?}");
        }
        let out = hear(&mut s, &iq);
        assert!(s.status().locked == 1.0 && s.status().evm < 0.1 && out.iter().all(|v| v.is_finite()), "{:?}", s.status());
    }

    /// The caller's samples come unread (`dsp::abi`): one that is no number costs its moment only.
    #[test]
    fn a_sample_that_is_no_number_is_got_over_by_the_points() {
        for bad in [f32::NAN, f32::INFINITY] {
            let mut iq = symbols("qpsk", 4_800, 0.0, 8_000);
            let half = iq.len() / 2;
            iq[half] = C32::new(bad, bad);
            let mut s = new("qpsk");
            hear(&mut s, &iq[..half]);
            assert_eq!(s.status().locked, 1.0, "{:?}", s.status());
            // 20 ms, about a hundred symbols
            // whether the lock is lost meanwhile depends on who sees the sample first: the entry may
            // take it for silence, and the receiver's own start over is tested in `sync`
            let out = hear(&mut s, &iq[half..half + RATE as usize / 50]);
            assert!(out.iter().all(|v| v.is_finite()), "{bad}: {:?}", s.status());
            let out = hear(&mut s, &iq[half + RATE as usize / 50..]);
            assert!(s.status().locked == 1.0 && out.iter().all(|v| v.is_finite()), "{bad}: {:?}", s.status());
        }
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
        for id in ["usb", "nfm", "qpsk", "afsk-fm"] {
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
