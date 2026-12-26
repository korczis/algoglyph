//! Slicing: where a signal that keeps to two levels goes from one to the other.
//!
//! That the runs between the crossings are positive, alternate and fill the record is proved over
//! integers in `proofs/dsp-bursts.lean`.

/// Where `a` crosses `mid`, in samples: of each crossing that leaves the zone `dead` wide on both
/// sides of `mid`, the last before it left. `on` says which side `a` was on before it began.
pub(super) fn crossings(a: &[f32], mid: f32, dead: f32, mut on: bool) -> Vec<f64> {
    let (up, down) = (mid + dead, mid - dead);
    let mut edges = Vec::new();
    let mut crossed = 0f64;
    for i in 1..a.len() {
        let (p, v) = (a[i - 1], a[i]);
        if (p > mid) != (v > mid) {
            crossed = (i - 1) as f64 + f64::from((mid - p) / (v - p));
        }
        if (!on && v > up) || (on && v < down) {
            on = !on;
            edges.push(crossed);
        }
    }
    edges
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_crossing_that_leaves_the_dead_zone_counts_and_lies_between_samples() {
        let a = [0.0, 0.0, 1.0, 0.45, 1.0, 1.0, 0.4, 0.6, 0.0, 0.0];
        let got = crossings(&a, 0.5, 0.2, false);
        assert_eq!((got.len(), got[0]), (2, 1.5));
        assert!((got[1] - 7.0 - 1.0 / 6.0).abs() < 1e-6, "{got:?}");
        assert_eq!(crossings(&a, 0.5, 0.2, true).len(), 3);
        assert_eq!(crossings(&[], 0.5, 0.2, true), Vec::<f64>::new());
    }
}
