//! What a link is judged by: errors, their confidence interval, and the error vector.

use super::super::C32;

/// Errors counted.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Errors {
    pub wrong: u64,
    pub of: u64,
}

impl Errors {
    /// Where `a` and `b` differ, over the shorter of them.
    pub fn between<T: PartialEq>(a: &[T], b: &[T]) -> Self {
        let wrong = a.iter().zip(b).filter(|(x, y)| x != y).count() as u64;
        Self { wrong, of: a.len().min(b.len()) as u64 }
    }

    /// The share that is wrong; NaN when nothing was counted.
    pub fn rate(&self) -> f64 {
        self.wrong as f64 / self.of as f64
    }

    /// Wilson's interval for the true rate, `z` standard deviations wide each way.
    pub fn interval(&self, z: f64) -> (f64, f64) {
        let (n, p) = (self.of as f64, self.rate());
        let middle = p + z * z / (2.0 * n);
        let half = z * (p * (1.0 - p) / n + (z / (2.0 * n)).powi(2)).sqrt();
        let scale = 1.0 + z * z / n;
        ((middle - half) / scale, (middle + half) / scale)
    }
}

/// The error vector magnitude: the root mean square distance over the reference's, as a share.
pub fn evm(got: &[C32], sent: &[C32]) -> f64 {
    let sum = |f: &dyn Fn(C32, C32) -> f32| got.iter().zip(sent).map(|(&g, &s)| f64::from(f(g, s))).sum::<f64>();
    (sum(&|g, s| (g - s).norm_sqr()) / sum(&|_, s| s.norm_sqr())).sqrt()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_and_bounds() {
        let e = Errors::between(&[1, 2, 3, 4], &[1, 0, 3]);
        assert_eq!(e, Errors { wrong: 1, of: 3 });
        // Wilson (1927), for 10 of 100 at z = 1.96: 0.0552 to 0.1744
        let (lo, hi) = Errors { wrong: 10, of: 100 }.interval(1.96);
        assert!((lo - 0.0552).abs() < 1e-4 && (hi - 0.1744).abs() < 1e-4, "{lo} {hi}");
        assert!(Errors::default().rate().is_nan());
        let one = [C32::new(1.0, 0.0); 2];
        assert!((evm(&[C32::new(1.1, 0.0), C32::new(1.0, -0.1)], &one) - 0.1).abs() < 1e-6);
    }
}
