//! Keying of a tone that is then the message of another modulation: AFSK. The outer one is part of
//! what it is, so it is never left out.

use super::super::{nco::Nco, C32};
use super::analog::{Amplitude, AmplitudeDemodulator, AmplitudeDetector, AmplitudeModulator, AnalogError, Angle, AngleDemodulator, AngleModulator, Sidebands};
use super::cpm::{Cpm, CpmError, CpmModulator, CpmSequence};

/// What carries the tones.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Outer {
    /// FM or PM, the tones at full deviation.
    Angle(Angle),
    /// AM, SSB: any amplitude modulation of one message.
    Amplitude(Amplitude),
}

/// Audio frequency-shift keying.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Afsk {
    pub keying: Cpm,
    /// The middle of the tones, and the sample rate, Hz.
    pub centre: f64,
    pub rate: f64,
    pub outer: Outer,
}

/// Why it is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AfskError {
    Keying(CpmError),
    Outer(AnalogError),
    /// The tones do not lie between 0 and half the rate, or the outer modulation takes two messages.
    Tones,
}

impl Afsk {
    /// The tones of Bell 202, 1200 and 2200 Hz at 1200 baud, as packet radio sends them over FM. The
    /// rate is `sps` times 1200. The label 0 is the lower tone.
    pub fn bell_202(sps: u32, outer: Outer) -> Self {
        let keying = Cpm { p: 5, q: 6, ..Cpm::msk(sps) };
        Self { keying, centre: 1700.0, rate: 1200.0 * f64::from(sps), outer }
    }

    fn check(&self) -> Result<(), AfskError> {
        let k = &self.keying;
        let reach = f64::from(k.m) * f64::from(k.p) / f64::from(k.q) * self.rate / f64::from(k.sps) / 2.0;
        let two = matches!(self.outer, Outer::Amplitude(Amplitude { sidebands: Sidebands::Independent, .. }));
        if two || !(self.centre - reach > 0.0 && self.centre + reach < self.rate / 2.0) {
            return Err(AfskError::Tones);
        }
        Ok(())
    }
}

#[derive(Clone, Debug)]
enum Sender {
    Angle(AngleModulator),
    Amplitude(Box<AmplitudeModulator>),
}

#[derive(Clone, Debug)]
enum Reader {
    Angle(AngleDemodulator),
    Amplitude(Box<AmplitudeDemodulator>),
}

/// Symbols in, the radio signal about its carrier out.
#[derive(Clone, Debug)]
pub struct AfskModulator {
    keying: CpmModulator,
    up: Nco,
    outer: Sender,
}

impl AfskModulator {
    pub fn new(spec: Afsk) -> Result<Self, AfskError> {
        let keying = CpmModulator::new(spec.keying).map_err(AfskError::Keying)?;
        spec.check()?;
        let outer = match spec.outer {
            Outer::Angle(a) => AngleModulator::new(a).map(Sender::Angle),
            Outer::Amplitude(a) => AmplitudeModulator::new(a).map(|a| Sender::Amplitude(Box::new(a))),
        }.map_err(AfskError::Outer)?;
        Ok(Self { keying, up: Nco::new(-spec.centre, spec.rate), outer })
    }

    /// Samples the outer modulation holds the signal back.
    pub fn delay(&self) -> usize {
        match &self.outer {
            Sender::Angle(_) => 0,
            Sender::Amplitude(a) => a.delay(),
        }
    }

    /// Append the samples of each symbol.
    pub fn process(&mut self, labels: &[u32], out: &mut Vec<C32>) {
        let mut tone = Vec::new();
        self.keying.process(labels, &mut tone);
        self.up.mix(&mut tone);
        let audio: Vec<f32> = tone.iter().map(|v| v.re).collect();
        match &mut self.outer {
            Sender::Angle(a) => a.process(&audio, out),
            Sender::Amplitude(a) => a.process(&audio, &[], out),
        }
    }
}

/// The radio signal about its carrier in, symbols out: the outer modulation's own receiver, then the
/// likeliest sequence of tones. It needs the symbol instants.
#[derive(Clone, Debug)]
pub struct AfskDemodulator {
    outer: Reader,
    down: Nco,
    keying: CpmSequence,
    /// Samples to pass over: what the outer modulation holds back, both ways.
    early: usize,
}

impl AfskDemodulator {
    pub fn new(spec: Afsk) -> Result<Self, AfskError> {
        let keying = CpmSequence::new(spec.keying).map_err(AfskError::Keying)?;
        spec.check()?;
        let outer = match spec.outer {
            Outer::Angle(a) => AngleDemodulator::new(a).map(Reader::Angle),
            Outer::Amplitude(a) => {
                let by = if a.sidebands == Sidebands::Both { AmplitudeDetector::Product } else { AmplitudeDetector::Sideband };
                AmplitudeDemodulator::new(a, by).map(|a| Reader::Amplitude(Box::new(a)))
            }
        }.map_err(AfskError::Outer)?;
        let early = match &outer {
            Reader::Angle(_) => 0,
            Reader::Amplitude(a) => 2 * a.delay(),
        };
        Ok(Self { outer, down: Nco::new(spec.centre, spec.rate), keying, early })
    }

    /// Symbols between a label going in and coming out, the filters' delay not counted.
    pub fn latency(&self) -> usize {
        self.keying.latency()
    }

    /// Append the labels decided.
    pub fn process(&mut self, x: &[C32], out: &mut Vec<u32>) {
        let mut audio = Vec::new();
        match &mut self.outer {
            Reader::Angle(a) => a.process(x, &mut audio),
            Reader::Amplitude(a) => a.process(x, &mut audio, &mut Vec::new()),
        }
        let drop = self.early.min(audio.len());
        self.early -= drop;
        let mut tone: Vec<C32> = audio[drop..].iter().map(|&v| C32::new(v, 0.0)).collect();
        self.down.mix(&mut tone);
        self.keying.process(&tone, out);
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::*;

    const RATE: f64 = 48_000.0;
    const FM: Outer = Outer::Angle(Angle::Frequency { deviation: 3000.0, rate: RATE });

    fn am(sidebands: Sidebands, carrier: f64) -> Outer {
        Outer::Amplitude(Amplitude { sidebands, carrier, edge: 300.0, rate: RATE })
    }

    #[test]
    fn packets_come_back_over_every_carrier() {
        let data: Vec<u32> = (0..3000u32).map(|i| i.wrapping_mul(2_654_435_761) >> 31).collect();
        for outer in [FM, Outer::Angle(Angle::Phase { deviation: 1.5 }), am(Sidebands::Both, 1.0), am(Sidebands::Upper, 0.0), am(Sidebands::Lower, 0.0)] {
            let spec = Afsk::bell_202(40, outer);
            let (mut tx, mut rx) = (AfskModulator::new(spec).unwrap(), AfskDemodulator::new(spec).unwrap());
            let mut all = data.clone();
            all.resize(data.len() + rx.latency() + (2 * tx.delay()).div_ceil(40), 0);
            let (mut x, mut got) = (Vec::new(), Vec::new());
            tx.process(&all, &mut x);
            add_noise(&mut x, -12.0, 8);
            x.chunks(777).for_each(|c| rx.process(c, &mut got));
            assert_eq!(got[..data.len()], data, "{outer:?}");
        }
    }

    #[test]
    fn the_tones_are_those_of_bell_202() {
        for (label, tone) in [(0, 1200.0), (1, 2200.0)] {
            let mut x = Vec::new();
            AfskModulator::new(Afsk::bell_202(40, FM)).unwrap().process(&[label; 600], &mut x);
            let mut audio = Vec::new();
            AngleDemodulator::new(Angle::Frequency { deviation: 3000.0, rate: RATE }).unwrap().process(&x, &mut audio);
            let f = super::super::super::measure::dominant_frequency(&audio[..16_384], RATE);
            assert!((f - tone).abs() < 1.0, "{f}");
        }
    }

    #[test]
    fn refusals() {
        let ok = Afsk::bell_202(40, FM);
        let why = |s| (AfskModulator::new(s).err(), AfskDemodulator::new(s).err());
        let both = |e| (Some(e), Some(e));
        assert_eq!(why(Afsk { keying: Cpm { m: 3, ..ok.keying }, ..ok }), both(AfskError::Keying(CpmError::Order)));
        for centre in [500.0, 23_900.0, f64::NAN] {
            assert_eq!(why(Afsk { centre, ..ok }), both(AfskError::Tones));
        }
        assert_eq!(why(Afsk { outer: am(Sidebands::Independent, 0.0), ..ok }), both(AfskError::Tones));
        assert_eq!(why(Afsk { outer: am(Sidebands::Both, -1.0), ..ok }), both(AfskError::Outer(AnalogError::Number)));
    }
}
