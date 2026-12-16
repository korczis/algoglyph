//! Polyphase FIR decimation: filter, then keep every `down`-th output, computing only the outputs
//! kept. The state carries across calls, so blocks of any size give the stream's output.

use super::Sample;

/// A decimating FIR filter over `T` (`f32` or complex [`super::C32`]).
#[derive(Clone, Debug)]
pub struct Decimator<T: Sample> {
    /// The taps reversed, so an output is a plain dot product over the window.
    rev: Vec<f32>,
    down: usize,
    /// The last `taps - 1` inputs, then the block being processed.
    buf: Vec<T>,
    /// Where (in `buf`) the window of the next output ends, exclusive.
    next_end: usize,
}

impl<T: Sample> Decimator<T> {
    /// `taps` (at least one) applied before keeping every `down`-th sample (`down` >= 1). The
    /// first output is the filter at the first input, as if the stream were preceded by zeros.
    pub fn new(taps: &[f32], down: usize) -> Self {
        assert!(!taps.is_empty() && down >= 1, "need taps and down >= 1");
        let n = taps.len();
        Self {
            rev: taps.iter().rev().copied().collect(),
            down,
            buf: vec![T::default(); n - 1],
            next_end: n,
        }
    }

    /// The decimation factor.
    pub fn down(&self) -> usize {
        self.down
    }

    /// The number of taps.
    pub fn taps(&self) -> usize {
        self.rev.len()
    }

    /// Filter `input` and append the kept outputs to `out`.
    pub fn process(&mut self, input: &[T], out: &mut Vec<T>) {
        let n = self.rev.len();
        self.buf.extend_from_slice(input);
        let len = self.buf.len();
        let mut end = self.next_end;
        while end <= len {
            let window = &self.buf[end - n..end];
            let mut acc = T::default();
            for (x, &k) in window.iter().zip(&self.rev) {
                acc += x.scale(k);
            }
            out.push(acc);
            end += self.down;
        }
        // Keep the last n - 1 samples; positions shift by what was dropped.
        let drop = len - (n - 1);
        self.buf.copy_within(drop.., 0);
        self.buf.truncate(n - 1);
        self.next_end = end - drop;
    }

    /// Forget the stream: as new.
    pub fn reset(&mut self) {
        let n = self.rev.len();
        self.buf.clear();
        self.buf.resize(n - 1, T::default());
        self.next_end = n;
    }
}

#[cfg(test)]
mod tests {
    use super::super::{fir, C32};
    use super::*;

    fn naive(taps: &[f32], down: usize, x: &[f32]) -> Vec<f32> {
        (0..x.len())
            .step_by(down)
            .map(|i| {
                (0..taps.len())
                    .filter(|&k| k <= i)
                    .map(|k| taps[k] * x[i - k])
                    .sum()
            })
            .collect()
    }

    fn signal(n: usize) -> Vec<f32> {
        (0..n)
            .map(|i| ((i * 7919) % 1000) as f32 / 500.0 - 1.0)
            .collect()
    }

    #[test]
    fn equals_filter_then_keep() {
        let taps = fir::lowpass(0.05, 0.15, 60.0);
        let x = signal(1000);
        for down in [1, 2, 3, 5, 8] {
            let mut d = Decimator::new(&taps, down);
            let mut out = Vec::new();
            d.process(&x, &mut out);
            let want = naive(&taps, down, &x);
            assert_eq!(out.len(), want.len());
            for (a, b) in out.iter().zip(&want) {
                assert!((a - b).abs() < 1e-5);
            }
        }
    }

    #[test]
    fn any_block_size_gives_the_same_stream() {
        let taps = fir::lowpass(0.05, 0.15, 60.0);
        let x = signal(3001);
        let mut whole = Vec::new();
        Decimator::new(&taps, 5).process(&x, &mut whole);
        for block in [1, 2, 7, 64, 333, 1000] {
            let mut d = Decimator::new(&taps, 5);
            let mut out = Vec::new();
            for chunk in x.chunks(block) {
                d.process(chunk, &mut out);
            }
            assert_eq!(out, whole, "block {block}");
        }
    }

    #[test]
    fn complex_samples_filter_each_part() {
        let taps = fir::lowpass(0.1, 0.2, 60.0);
        let re = signal(500);
        let im: Vec<f32> = re.iter().map(|v| -0.5 * v).collect();
        let x: Vec<C32> = re.iter().zip(&im).map(|(&a, &b)| C32::new(a, b)).collect();
        let mut d = Decimator::new(&taps, 4);
        let mut out = Vec::new();
        d.process(&x, &mut out);
        let want = naive(&taps, 4, &re);
        for (z, w) in out.iter().zip(&want) {
            assert!((z.re - w).abs() < 1e-5 && (z.im + 0.5 * w).abs() < 1e-5);
        }
    }

    #[test]
    fn reset_forgets() {
        let taps = fir::lowpass(0.1, 0.2, 60.0);
        let x = signal(200);
        let mut d = Decimator::new(&taps, 2);
        let (mut a, mut b) = (Vec::new(), Vec::new());
        d.process(&x, &mut a);
        d.reset();
        d.process(&x, &mut b);
        assert_eq!(a, b);
        assert_eq!((d.down(), d.taps()), (2, taps.len()));
    }
}
