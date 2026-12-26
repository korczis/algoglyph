//! The shape of a symbol in time. A pulse has energy `sps` (samples a symbol), so symbols of mean
//! energy 1 give a signal of mean power 1, and the matched filter gives the symbols back at 1.

use core::f64::consts::PI;

/// The shape of a symbol.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Pulse {
    /// Constant for one symbol.
    Rect,
    /// Half a sine over one symbol: with a half-symbol offset, minimum shift keying.
    HalfSine,
    /// Root raised cosine with roll-off `roll` (0 to 1), cut to `span` symbols (even, 2 to 64). The
    /// transmitter's and the receiver's together leave other symbols nothing at the right instants,
    /// but for what the cut leaves.
    RootRaisedCosine { roll: f64, span: u32 },
    /// The whole raised cosine, with the same numbers: what stands after the matched filter, or the
    /// signal of a transmitter that does all the filtering. Other symbols leave nothing at a symbol's
    /// instant before any filter; a filter matched to it is not a receiver for it.
    RaisedCosine { roll: f64, span: u32 },
}

impl Pulse {
    /// Whether the numbers make a pulse at `sps` samples a symbol.
    pub fn is_valid(&self, sps: u32) -> bool {
        let rate = (2..=256).contains(&sps);
        rate && match *self {
            Self::Rect | Self::HalfSine => true,
            Self::RootRaisedCosine { roll, span } | Self::RaisedCosine { roll, span } => {
                (0.0..=1.0).contains(&roll) && span % 2 == 0 && (2..=64).contains(&span)
            }
        }
    }

    /// Its samples, symmetric, with energy `sps`.
    pub fn taps(&self, sps: u32) -> Vec<f64> {
        let n = f64::from(sps);
        let mut h: Vec<f64> = match *self {
            Self::Rect => vec![1.0; sps as usize],
            Self::HalfSine => (0..sps).map(|i| (PI * (f64::from(i) + 0.5) / n).sin()).collect(),
            Self::RootRaisedCosine { roll, span } | Self::RaisedCosine { roll, span } => {
                let half = i64::from(sps * span / 2);
                let shape = if matches!(self, Self::RaisedCosine { .. }) { raised_cosine } else { root_raised_cosine };
                (-half..=half).map(|i| shape(i as f64 / n, roll)).collect()
            }
        };
        let k = (n / h.iter().map(|v| v * v).sum::<f64>()).sqrt();
        h.iter_mut().for_each(|v| *v *= k);
        h
    }
}

/// The raised cosine at `t` symbols from its middle: 1 there, and 0 at every other whole `t`.
pub(super) fn raised_cosine(t: f64, a: f64) -> f64 {
    let sinc = |x: f64| if x == 0.0 { 1.0 } else { (PI * x).sin() / (PI * x) };
    let d = 1.0 - (2.0 * a * t).powi(2);
    if d.abs() < 1e-9 {
        // the removable singularity at t = 1 / (2 a)
        return PI / 4.0 * sinc(t);
    }
    sinc(t) * (PI * a * t).cos() / d
}

/// The root raised cosine at `t` symbols from its middle.
fn root_raised_cosine(t: f64, a: f64) -> f64 {
    if t == 0.0 {
        return 1.0 - a + 4.0 * a / PI;
    }
    let d = 1.0 - (4.0 * a * t).powi(2);
    if d.abs() < 1e-9 {
        // the removable singularity at t = 1 / (4 a)
        let q = PI / (4.0 * a);
        return a / 2f64.sqrt() * ((1.0 + 2.0 / PI) * q.sin() + (1.0 - 2.0 / PI) * q.cos());
    }
    ((PI * t * (1.0 - a)).sin() + 4.0 * a * t * (PI * t * (1.0 + a)).cos()) / (PI * t * d)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn energy_symmetry_and_no_interference_at_the_symbols() {
        let rrc = |roll| Pulse::RootRaisedCosine { roll, span: 32 };
        for (p, worst) in [(Pulse::Rect, 1e-12), (Pulse::HalfSine, 1e-12), (rrc(0.2), 2e-3), (rrc(0.25), 2e-3), (rrc(1.0), 2e-3)] {
            for sps in [2u32, 4, 5, 8] {
                assert!(p.is_valid(sps));
                let h = p.taps(sps);
                let at = |lag: usize| h.iter().zip(&h[lag.min(h.len())..]).map(|(a, b)| a * b).sum::<f64>() / f64::from(sps);
                assert!((at(0) - 1.0).abs() < 1e-12);
                for k in 1..32 {
                    assert!(at(k * sps as usize).abs() < worst, "{p:?} sps {sps} lag {k}: {}", at(k * sps as usize));
                }
                assert!(h.iter().zip(h.iter().rev()).all(|(a, b)| (a - b).abs() < 1e-12));
            }
        }
    }

    #[test]
    fn the_whole_raised_cosine_is_the_root_through_itself_and_silent_at_other_symbols() {
        for roll in [0.0, 0.2, 0.35, 0.5, 1.0] {
            let (whole, n) = (Pulse::RaisedCosine { roll, span: 16 }, 8usize);
            assert!(whole.is_valid(8));
            let (h, middle) = (whole.taps(8), 64);
            for k in 1..=8 {
                assert!(h[middle + k * n].abs() < 1e-12 && h[middle - k * n].abs() < 1e-12, "{roll} {k}");
            }
            assert!((h.iter().map(|v| v * v).sum::<f64>() - 8.0).abs() < 1e-9);
        }
        for roll in [0.2, 0.35, 1.0] {
            let root = Pulse::RootRaisedCosine { roll, span: 64 }.taps(8);
            let through = |lag: usize| root.iter().zip(&root[lag..]).map(|(a, b)| a * b).sum::<f64>() / 8.0;
            for lag in 0..40 {
                let want = raised_cosine(lag as f64 / 8.0, roll);
                assert!((through(lag) - want).abs() < 2e-3, "{roll} {lag}: {} {want}", through(lag));
            }
        }
    }

    #[test]
    fn the_singular_point_continues_its_neighbours() {
        for a in [0.2, 0.25, 0.35, 0.5, 1.0] {
            let t = 1.0 / (2.0 * a);
            let around = (raised_cosine(t - 1e-4, a) + raised_cosine(t + 1e-4, a)) / 2.0;
            assert!((raised_cosine(t, a) - around).abs() < 1e-6, "{a}");
        }
        for a in [0.2, 0.25, 0.5, 1.0] {
            let t = 1.0 / (4.0 * a);
            let around = (root_raised_cosine(t - 1e-4, a) + root_raised_cosine(t + 1e-4, a)) / 2.0;
            assert!((root_raised_cosine(t, a) - around).abs() < 1e-6, "{a}");
        }
    }

    #[test]
    fn refusals() {
        let rrc = |roll, span| Pulse::RootRaisedCosine { roll, span };
        for p in [rrc(-0.1, 8), rrc(1.1, 8), rrc(f64::NAN, 8), rrc(0.2, 7), rrc(0.2, 0), rrc(0.2, 66), Pulse::RaisedCosine { roll: 1.1, span: 8 }] {
            assert!(!p.is_valid(4), "{p:?}");
        }
        assert!(!Pulse::Rect.is_valid(1) && !Pulse::Rect.is_valid(257));
    }
}
