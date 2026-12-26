//! Takes the constant part out of a stream of sound.
//!
//! An FM discriminator turns a carrier that stands beside the dial into a constant: at 95 kHz beside
//! a broadcast dial it is 1.27 of full scale, which clips every sample and leaves nothing to hear.
//! [`DcBlock`] subtracts a running mean, a high-pass of one pole. The mean starts as the plain
//! average of what has come so far, so a constant is gone from the first sample on instead of dying
//! away as a thump, and the result does not depend on how the stream is cut into blocks.

/// Below this frequency, in Hz, the sound is taken for a constant. At 30 Hz, the lowest note
/// broadcast FM carries, 5 Hz costs 0.12 dB.
pub const DC_CORNER_HZ: f64 = 5.0;

/// A running mean, subtracted.
///
/// ```
/// use algoglyph_kernels::dsp::dc::DcBlock;
///
/// let mut block = DcBlock::new(48_000.0, 5.0);
/// let mut x = vec![1.27f32; 480];
/// block.process(&mut x);
/// assert!(x.iter().all(|v| v.abs() < 1e-6));
/// assert!((block.mean() - 1.27).abs() < 1e-6);
/// ```
#[derive(Clone, Debug)]
pub struct DcBlock {
    rate: f64,
    /// The weight of a new sample in the mean, once the start is over; 0 lets everything through.
    k: f64,
    mean: f64,
    /// Samples averaged so far, counted until the plain average gives way to `k`.
    seen: f64,
}

impl DcBlock {
    /// For a stream at `rate`, stopping what lies below about `corner` Hz.
    pub fn new(rate: f64, corner: f64) -> Self {
        let mut block = Self {
            rate,
            k: 0.0,
            mean: 0.0,
            seen: 0.0,
        };
        block.set_corner(corner);
        block
    }

    /// Another corner from now on, keeping the mean; 0 or less turns the block off.
    pub fn set_corner(&mut self, corner: f64) {
        self.k = if corner > 0.0 {
            1.0 - (-2.0 * core::f64::consts::PI * corner / self.rate).exp()
        } else {
            0.0
        };
    }

    /// The constant it takes away now. After a discriminator this is how far the carrier stands
    /// from the dial, as a part of the full-scale deviation.
    pub fn mean(&self) -> f64 {
        self.mean
    }

    /// Take the mean out of `x`, in place.
    pub fn process(&mut self, x: &mut [f32]) {
        if self.k == 0.0 {
            return;
        }
        for v in x {
            let mut k = self.k;
            if self.seen * self.k < 1.0 {
                self.seen += 1.0;
                k = k.max(1.0 / self.seen);
            }
            self.mean += k * (*v as f64 - self.mean);
            *v = (*v as f64 - self.mean) as f32;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f64 = 80_000.0;

    fn tone(hz: f64, level: f32, constant: f32, n: usize) -> Vec<f32> {
        (0..n)
            .map(|i| {
                constant + level * (2.0 * core::f64::consts::PI * hz * i as f64 / RATE).sin() as f32
            })
            .collect()
    }

    fn rms(x: &[f32]) -> f64 {
        (x.iter().map(|&v| (v as f64).powi(2)).sum::<f64>() / x.len() as f64).sqrt()
    }

    #[test]
    fn keeps_the_lowest_note_and_drops_the_constant() {
        let mut x = tone(30.0, 0.5, 1.27, 160_000);
        DcBlock::new(RATE, DC_CORNER_HZ).process(&mut x);
        let late = &x[80_000..];
        let loss = 20.0 * (rms(late) / (0.5 / 2f64.sqrt())).log10();
        assert!((-0.15..0.01).contains(&loss), "30 Hz lost {loss} dB");
        let mean = late.iter().sum::<f32>() / late.len() as f32;
        assert!(mean.abs() < 1e-3, "mean {mean}");
    }

    #[test]
    fn follows_a_constant_that_moves() {
        let mut block = DcBlock::new(RATE, DC_CORNER_HZ);
        block.process(&mut vec![0.2; 80_000]);
        let mut x = vec![-0.6; 80_000];
        block.process(&mut x);
        // e^(-2 pi 5) of the jump is left after a second
        assert!(x[79_999].abs() < 1e-6 && x[0] < -0.7);
        assert!((block.mean() + 0.6).abs() < 1e-6);
    }

    #[test]
    fn does_not_depend_on_how_the_stream_is_cut() {
        let whole = tone(440.0, 0.3, 0.9, 30_000);
        let (mut a, mut b) = (whole.clone(), whole);
        DcBlock::new(RATE, DC_CORNER_HZ).process(&mut a);
        let mut block = DcBlock::new(RATE, DC_CORNER_HZ);
        b.chunks_mut(777).for_each(|c| block.process(c));
        assert_eq!(a, b);
    }

    #[test]
    fn a_corner_of_zero_lets_everything_through() {
        let mut block = DcBlock::new(RATE, DC_CORNER_HZ);
        block.set_corner(0.0);
        let mut x = vec![0.4; 100];
        block.process(&mut x);
        assert_eq!(x, vec![0.4; 100]);
        assert_eq!(block.mean(), 0.0);
    }
}
