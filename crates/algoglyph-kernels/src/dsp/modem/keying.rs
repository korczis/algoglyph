//! Pulses that carry a value: by their height (PAM), their width (PWM) or their place (PPM). They are
//! real and at baseband; a carrier under them is another modulation around this one.

/// What of the pulse says the value, which lies in 0 to 1.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum PulseKind {
    /// The height: the value itself.
    Amplitude,
    /// The width: `least` to `most` of the frame.
    Width { least: f64, most: f64 },
    /// The place: a pulse `width` of a frame wide starts as late as the rest of the frame lets it.
    Position { width: f64 },
}

/// A pulse modulation: one value a frame of `frame` samples.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pulsed {
    pub kind: PulseKind,
    pub frame: u32,
}

/// Why a modulation is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PulsedError {
    /// A frame of fewer than 2 samples or more than 65536.
    Frame,
    /// A width that is not above 0 and under 1, or a range that is empty.
    Width,
}

impl Pulsed {
    fn check(&self) -> Result<(), PulsedError> {
        if !(2..=65_536).contains(&self.frame) {
            return Err(PulsedError::Frame);
        }
        let ok = match self.kind {
            PulseKind::Amplitude => true,
            PulseKind::Width { least, most } => 0.0 <= least && least < most && most <= 1.0,
            PulseKind::Position { width } => 0.0 < width && width < 1.0,
        };
        if ok { Ok(()) } else { Err(PulsedError::Width) }
    }

    /// Where the pulse starts and ends, in samples, and how high it is.
    fn edges(&self, value: f64) -> (f64, f64, f64) {
        let n = f64::from(self.frame);
        match self.kind {
            PulseKind::Amplitude => (0.0, n, value),
            PulseKind::Width { least, most } => (0.0, n * (least + value * (most - least)), 1.0),
            PulseKind::Position { width } => {
                let start = value * n * (1.0 - width);
                (start, start + n * width, 1.0)
            }
        }
    }

    /// Append one frame for each value; a value outside 0 to 1 is held at the nearer end. An edge
    /// inside a sample gives that sample its share, so a value is not rounded to samples.
    pub fn modulate(&self, values: &[f64], out: &mut Vec<f32>) -> Result<(), PulsedError> {
        self.check()?;
        for v in values {
            let (from, to, height) = self.edges(v.clamp(0.0, 1.0));
            for i in 0..self.frame {
                let i = f64::from(i);
                let share = (to.min(i + 1.0) - from.max(i)).max(0.0);
                out.push((height * share) as f32);
            }
        }
        Ok(())
    }

    /// Append the value of each whole frame: the mean for PAM and PWM, the pulse's middle for PPM.
    /// The pulses must be as high as they were sent. A frame of PPM with nothing in it has no value: NaN.
    pub fn demodulate(&self, samples: &[f32], out: &mut Vec<f64>) -> Result<(), PulsedError> {
        self.check()?;
        let n = f64::from(self.frame);
        for frame in samples.chunks_exact(self.frame as usize) {
            let area: f64 = frame.iter().map(|&v| f64::from(v)).sum();
            out.push(match self.kind {
                PulseKind::Amplitude => area / n,
                PulseKind::Width { least, most } => (area / n - least) / (most - least),
                PulseKind::Position { width } => {
                    let middle = centre(frame) / area;
                    (middle / n - width / 2.0) / (1.0 - width)
                }
            });
        }
        Ok(())
    }

    /// Append the likeliest of `m` evenly spaced values, 0 to `m - 1`, for each whole frame: the one
    /// whose pulse lies nearest to what was received. This stands noise far better than the value.
    pub fn decide(&self, samples: &[f32], m: u32, out: &mut Vec<u32>) -> Result<(), PulsedError> {
        self.check()?;
        let m = m.max(2);
        let ideal: Vec<Vec<f32>> = (0..m).map(|k| {
            let mut p = Vec::with_capacity(self.frame as usize);
            self.modulate(&[f64::from(k) / f64::from(m - 1)], &mut p).map(|()| p)
        }).collect::<Result<_, _>>()?;
        for frame in samples.chunks_exact(self.frame as usize) {
            let mut best = (f32::INFINITY, 0);
            for (k, p) in ideal.iter().enumerate() {
                let d: f32 = frame.iter().zip(p).map(|(a, b)| (a - b) * (a - b)).sum();
                if d < best.0 {
                    best = (d, k as u32);
                }
            }
            out.push(best.1);
        }
        Ok(())
    }
}

/// The sum of samples times the middles of their intervals.
fn centre(frame: &[f32]) -> f64 {
    frame.iter().enumerate().map(|(i, &v)| f64::from(v) * (i as f64 + 0.5)).sum()
}

#[cfg(test)]
mod tests {
    use super::*;

    const KINDS: [PulseKind; 3] = [PulseKind::Amplitude, PulseKind::Width { least: 0.1, most: 0.9 }, PulseKind::Position { width: 0.25 }];

    #[test]
    fn values_come_back_and_pulses_are_where_they_should_be() {
        let values: Vec<f64> = (0..=100).map(|i| f64::from(i) / 100.0).collect();
        for kind in KINDS {
            let p = Pulsed { kind, frame: 40 };
            let (mut x, mut got) = (Vec::new(), Vec::new());
            p.modulate(&values, &mut x).unwrap();
            p.demodulate(&x, &mut got).unwrap();
            assert_eq!(x.len(), 40 * values.len());
            for (a, b) in got.iter().zip(&values) {
                // an edge inside a sample moves the middle of a pulse by up to 1/8 of a sample and its width
                let near = if matches!(kind, PulseKind::Position { .. }) { 1e-3 } else { 1e-6 };
                assert!((a - b).abs() < near, "{kind:?}: {a} against {b}");
            }
        }
        let mut x = Vec::new();
        Pulsed { kind: PulseKind::Width { least: 0.0, most: 1.0 }, frame: 4 }.modulate(&[0.5, 0.625, 7.0, -1.0], &mut x).unwrap();
        assert_eq!(x, [1.0, 1.0, 0.0, 0.0, 1.0, 1.0, 0.5, 0.0, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0]);
        let mut x = Vec::new();
        Pulsed { kind: PulseKind::Position { width: 0.5 }, frame: 4 }.modulate(&[0.0, 0.5, 1.0], &mut x).unwrap();
        assert_eq!(x, [1.0, 1.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 0.0, 1.0, 1.0]);
    }

    #[test]
    fn symbols_come_back_through_noise() {
        let data: Vec<u32> = (0..4000u32).map(|i| i.wrapping_mul(2_654_435_761) >> 30).collect();
        let values: Vec<f64> = data.iter().map(|&d| f64::from(d) / 3.0).collect();
        for kind in KINDS {
            let p = Pulsed { kind, frame: 32 };
            let mut x = Vec::new();
            p.modulate(&values, &mut x).unwrap();
            let mut noise = vec![super::super::super::C32::default(); x.len()];
            super::super::super::synth::add_noise(&mut noise, -10.0, 3);
            x.iter_mut().zip(&noise).for_each(|(a, n)| *a += n.re);
            let mut got = Vec::new();
            p.decide(&x, 4, &mut got).unwrap();
            assert_eq!(got, data, "{kind:?}");
        }
    }

    #[test]
    fn an_empty_frame_has_no_place_and_refusals() {
        let ppm = Pulsed { kind: PulseKind::Position { width: 0.25 }, frame: 8 };
        let mut got = Vec::new();
        ppm.demodulate(&[0.0; 12], &mut got).unwrap();
        assert!(got.len() == 1 && got[0].is_nan());
        let width = |least, most| PulseKind::Width { least, most };
        for (p, why) in [
            (Pulsed { frame: 1, ..ppm }, PulsedError::Frame), (Pulsed { frame: 65_537, ..ppm }, PulsedError::Frame),
            (Pulsed { kind: width(0.5, 0.5), ..ppm }, PulsedError::Width), (Pulsed { kind: width(0.0, f64::NAN), ..ppm }, PulsedError::Width),
            (Pulsed { kind: PulseKind::Position { width: 1.0 }, ..ppm }, PulsedError::Width),
        ] {
            assert_eq!(p.modulate(&[0.0], &mut Vec::new()), Err(why));
            assert_eq!(p.demodulate(&[0.0], &mut Vec::new()), Err(why));
            assert_eq!(p.decide(&[0.0], 4, &mut Vec::new()), Err(why));
        }
    }
}
