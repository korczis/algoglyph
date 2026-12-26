//! Radar waveforms. What comes back is no message but an echo, so to demodulate is to estimate: how
//! far, how fast, how sure.

use core::f64::consts::TAU;

use super::super::{fft::Fft, C32};

/// The speed of light, m/s.
pub const LIGHT: f64 = 299_792_458.0;

/// A chirp: the frequency rises (or, for a negative band, falls) evenly by `band` over its samples,
/// about 0. In shares of the sample rate.
pub fn chirp(samples: usize, band: f64) -> Vec<C32> {
    let n = samples as f64;
    (0..samples).map(|i| {
        let t = i as f64 + 0.5 - n / 2.0;
        let (s, c) = (TAU * band * t * t / (2.0 * n)).sin_cos();
        C32::new(c as f32, s as f32)
    }).collect()
}

/// `count` copies of `pulse`, `every` samples apart; `None` when they would overlap.
pub fn pulse_train(pulse: &[C32], every: usize, count: usize) -> Option<Vec<C32>> {
    if pulse.is_empty() || every < pulse.len() {
        return None;
    }
    let mut out = vec![C32::default(); every * count];
    out.chunks_exact_mut(every).for_each(|p| p[..pulse.len()].copy_from_slice(pulse));
    Some(out)
}

/// An echo.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Echo {
    /// Samples after the pulse was sent, between samples too.
    pub delay: f64,
    /// Its height over that of the pulse.
    pub level: f64,
    /// The peak's power over the mean of the other places, dB.
    pub over_floor_db: f64,
}

/// The matched filter's strongest echo of `pulse` in `x`: `None` when `x` is shorter than the pulse, or
/// when nothing stands `least_db` over the rest.
pub fn strongest_echo(x: &[C32], pulse: &[C32], least_db: f64) -> Option<Echo> {
    let energy: f64 = pulse.iter().map(|p| f64::from(p.norm_sqr())).sum();
    if energy <= 0.0 || x.len() < pulse.len() {
        return None;
    }
    let power: Vec<f64> = x.windows(pulse.len()).map(|w| {
        f64::from(w.iter().zip(pulse).fold(C32::default(), |a, (&v, p)| a + v * p.conj()).norm_sqr())
    }).collect();
    let (at, most) = peak(&power)?;
    // the mean without the peak and what lies under its skirts
    let skirt = pulse.len();
    let rest: Vec<f64> = power.iter().enumerate().filter(|(i, _)| i.abs_diff(at) > skirt).map(|(_, &p)| p).collect();
    let floor = if rest.is_empty() { 0.0 } else { rest.iter().sum::<f64>() / rest.len() as f64 };
    let over = 10.0 * (most / floor.max(most * 1e-12)).log10();
    (over >= least_db).then(|| Echo { delay: at as f64 + between(&power, at), level: most.sqrt() / energy, over_floor_db: over })
}

/// The place and height of the largest; `None` when it is not above zero.
fn peak(p: &[f64]) -> Option<(usize, f64)> {
    let best = p.iter().enumerate().fold((0, 0.0), |b, (i, &v)| if v > b.1 { (i, v) } else { b });
    (best.1 > 0.0).then_some(best)
}

/// How far from sample `at` the top lies, by the parabola through the logarithms beside it.
fn between(p: &[f64], at: usize) -> f64 {
    if at == 0 || at + 1 >= p.len() {
        return 0.0;
    }
    let [a, b, c] = [p[at - 1], p[at], p[at + 1]].map(|v| v.max(1e-300).ln());
    let bend = a - 2.0 * b + c;
    if bend < 0.0 { (0.5 * (a - c) / bend).clamp(-0.5, 0.5) } else { 0.0 }
}

/// A radar that sends one rising chirp after another without a pause and mixes the echo with what it
/// sends.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Fmcw {
    /// The carrier, the band of a chirp, and the rate at which the beat is sampled, Hz.
    pub carrier: f64,
    pub band: f64,
    pub rate: f64,
    /// Samples a chirp and chirps a look: powers of two, 8 to 8192.
    pub samples: usize,
    pub chirps: usize,
}

/// Something a radar sees.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Target {
    pub metres: f64,
    /// Away from the radar, m/s.
    pub speed: f64,
}

impl Fmcw {
    fn ffts(&self) -> Option<(Fft<f64>, Fft<f64>)> {
        let numbers = [self.carrier, self.band, self.rate].iter().all(|v| v.is_finite() && *v > 0.0);
        let sizes = [self.samples, self.chirps].iter().all(|n| (8..=8192).contains(n));
        if !numbers || !sizes {
            return None;
        }
        Some((Fft::new(self.samples)?, Fft::new(self.chirps)?))
    }

    /// Two targets nearer to each other than this are one.
    pub fn metres_apart(&self) -> f64 {
        LIGHT / (2.0 * self.band)
    }

    /// Farther than this a target shows nearer than it is.
    pub fn farthest(&self) -> f64 {
        self.metres_apart() * self.samples as f64
    }

    /// Speeds closer than this are one, and half of them times the chirps is the fastest that shows
    /// as it is.
    pub fn speed_apart(&self) -> f64 {
        LIGHT * self.rate / (2.0 * self.carrier * (self.samples * self.chirps) as f64)
    }

    /// The beat of one target over a whole look, chirp after chirp: what the mixer gives. The target
    /// moves on from chirp to chirp; within one, it is taken to stand.
    pub fn beat(&self, target: Target) -> Vec<C32> {
        let slope = self.band * self.rate / self.samples as f64;
        (0..self.chirps).flat_map(|k| {
            let t = k as f64 * self.samples as f64 / self.rate;
            let delay = 2.0 * (target.metres + target.speed * t) / LIGHT;
            (0..self.samples).map(move |i| {
                let turns = slope * delay * i as f64 / self.rate + (self.carrier * delay).fract();
                let (s, c) = (TAU * turns.fract()).sin_cos();
                C32::new(c as f32, s as f32)
            })
        }).collect()
    }

    /// The strongest target of a look: a transform along each chirp gives the distance, one across the
    /// chirps the speed. `None` for a look of another length, numbers that make no radar, or when no
    /// place stands `least_db` over the mean.
    pub fn strongest(&self, beat: &[C32], least_db: f64) -> Option<Target> {
        let (along, across) = self.ffts()?;
        let (n, m) = (self.samples, self.chirps);
        if beat.len() != n * m {
            return None;
        }
        let hann = |i: usize, n: usize| 0.5 - 0.5 * (TAU * (i as f64 + 0.5) / n as f64).cos();
        let mut re: Vec<f64> = beat.iter().enumerate().map(|(i, v)| f64::from(v.re) * hann(i % n, n) * hann(i / n, m)).collect();
        let mut im: Vec<f64> = beat.iter().enumerate().map(|(i, v)| f64::from(v.im) * hann(i % n, n) * hann(i / n, m)).collect();
        for (r, i) in re.chunks_exact_mut(n).zip(im.chunks_exact_mut(n)) {
            along.forward(r, i);
        }
        let mut power = vec![0.0; n * m];
        for bin in 0..n {
            let mut r: Vec<f64> = (0..m).map(|k| re[k * n + bin]).collect();
            let mut i: Vec<f64> = (0..m).map(|k| im[k * n + bin]).collect();
            across.forward(&mut r, &mut i);
            for k in 0..m {
                power[k * n + bin] = r[k] * r[k] + i[k] * i[k];
            }
        }
        let (at, most) = peak(&power)?;
        let mean = power.iter().sum::<f64>() / power.len() as f64;
        if 10.0 * (most / mean).log10() < least_db {
            return None;
        }
        let (row, bin) = (at / n, at % n);
        // around the circle, so that a peak at an end has both its neighbours
        let near = |f: &dyn Fn(usize) -> f64, at: usize, n: usize| between(&[f((at + n - 1) % n), f(at), f((at + 1) % n)], 1);
        let far = bin as f64 + near(&|b| power[row * n + b], bin, n);
        let turn = row as f64 + near(&|k| power[k * n + bin], row, m);
        let turn = if turn >= m as f64 / 2.0 { turn - m as f64 } else { turn };
        Some(Target { metres: far * self.metres_apart(), speed: turn * self.speed_apart() })
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::*;

    #[test]
    fn an_echo_is_found_under_the_noise_and_between_samples() {
        let pulse = chirp(512, 0.4);
        assert!(pulse.iter().all(|v| (v.norm_sqr() - 1.0).abs() < 1e-6));
        let mut x = vec![C32::default(); 6000];
        // half a sample after 2000: the chirp's own formula at other instants
        for (i, v) in x[2000..2513].iter_mut().enumerate() {
            let t = i as f64 - 256.0;
            let (s, c) = (TAU * 0.4 * t * t / 1024.0).sin_cos();
            *v = C32::new(0.5 * c as f32, 0.5 * s as f32);
        }
        add_noise(&mut x, 3.0, 5);
        let e = strongest_echo(&x, &pulse, 13.0).unwrap();
        assert!((e.delay - 2000.5).abs() < 0.3 && (e.level - 0.5).abs() < 0.1, "{e:?}");
        let mut noise = vec![C32::default(); 6000];
        add_noise(&mut noise, 3.0, 6);
        assert_eq!(strongest_echo(&noise, &pulse, 13.0), None);
        assert_eq!(strongest_echo(&noise[..100], &pulse, 0.0), None);
        assert_eq!(strongest_echo(&noise, &[C32::default()], 0.0), None);
        assert_eq!(strongest_echo(&[C32::default(); 600], &pulse, 0.0), None);
        // the pulse alone: the only place is the first
        let own = strongest_echo(&pulse, &pulse, 0.0).unwrap();
        assert!(own.delay == 0.0 && (own.level - 1.0).abs() < 1e-5);
        assert_eq!(between(&[1.0, 1.0, 1.0], 1), 0.0);
    }

    #[test]
    fn a_chirp_squeezes_a_pulse_by_its_band() {
        let width = |band: f64| {
            let pulse = chirp(500, band);
            let mut x = vec![C32::default(); 1500];
            x[500..1000].copy_from_slice(&pulse);
            let p: Vec<f32> = x.windows(500).map(|w| w.iter().zip(&pulse).fold(C32::default(), |a, (&v, p)| a + v * p.conj()).norm_sqr()).collect();
            p.iter().filter(|&&v| v > p[500] / 2.0).count()
        };
        // about 0.89 / band samples at half the power
        assert!(width(0.2) <= 5 && width(0.05) > 14 && width(0.05) < 21);
    }

    #[test]
    fn a_train_repeats_and_does_not_overlap() {
        let pulse = chirp(4, 0.1);
        let x = pulse_train(&pulse, 10, 3).unwrap();
        assert_eq!(x.len(), 30);
        assert!(x[10..14] == pulse[..] && x[14..20].iter().all(|v| v.norm_sqr() == 0.0));
        assert!(pulse_train(&pulse, 3, 3).is_none() && pulse_train(&[], 3, 3).is_none());
    }

    #[test]
    fn distance_and_speed_come_back_within_a_part_of_a_cell() {
        // a car's radar
        let r = Fmcw { carrier: 77e9, band: 300e6, rate: 10e6, samples: 512, chirps: 128 };
        assert!((r.metres_apart() - 0.4997).abs() < 1e-3 && (r.farthest() - 255.8).abs() < 0.1);
        for t in [Target { metres: 60.3, speed: 12.0 }, Target { metres: 3.2, speed: -17.4 }, Target { metres: 200.0, speed: 0.0 }] {
            let mut beat = r.beat(t);
            add_noise(&mut beat, 15.0, 7);
            let got = r.strongest(&beat, 16.0).unwrap();
            // a moving target's own turn within a chirp is not in the model, so none is seen here
            assert!((got.metres - t.metres).abs() < 0.2 * r.metres_apart(), "{got:?} {t:?}");
            assert!((got.speed - t.speed).abs() < 0.2 * r.speed_apart(), "{got:?} {t:?}");
        }
        // too fast shows as another speed: the ambiguity it says it has
        let most = r.speed_apart() * 64.0;
        let got = r.strongest(&r.beat(Target { metres: 50.0, speed: most + 3.0 }), 16.0).unwrap();
        assert!((got.speed - (3.0 - most)).abs() < 0.3, "{got:?} {most}");
        let mut noise = vec![C32::default(); 512 * 128];
        add_noise(&mut noise, 0.0, 3);
        assert_eq!(r.strongest(&noise, 16.0), None);
        assert_eq!(r.strongest(&noise[1..], 16.0), None);
        assert_eq!(r.strongest(&[C32::default(); 512 * 128], 0.0), None);
        for bad in [Fmcw { samples: 100, ..r }, Fmcw { chirps: 4, ..r }, Fmcw { band: 0.0, ..r }, Fmcw { chirps: 100, ..r }] {
            assert_eq!(bad.strongest(&noise, 0.0), None);
        }
    }
}
