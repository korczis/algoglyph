//! What a measured result is worth: the interval of a proportion, the false discovery rate over
//! many tests, how well scores rank, and how honest probabilities are.
//!
//! * [`wilson`] - Wilson's score interval of a proportion (Wilson 1927), without a continuity
//!   correction.
//! * [`false_discovery`] - the Benjamini-Hochberg adjusted p-values (Benjamini and Hochberg 1995).
//! * [`average_precision`] - the mean precision at the rank of each right item, equal scores
//!   ranked together.
//! * [`expected_calibration_error`] - the gap between confidence and accuracy over equal-width
//!   bins (Naeini, Cooper and Hauskrecht 2015).
//!
//! No dependency and no export. Only the four operations and the square root, in a fixed order,
//! so the same input gives the same bits natively and in wasm32.

/// What the functions here refuse; `index` counts from 0.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EvidenceError {
    /// More successes than trials.
    TooManySuccesses,
    /// The normal quantile is not a finite number above zero, or there are no bins.
    Parameter,
    /// A number is not finite, or lies outside [0, 1] where a probability is meant.
    Value { index: usize },
}

impl std::fmt::Display for EvidenceError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::TooManySuccesses => write!(f, "more successes than trials"),
            Self::Parameter => write!(f, "a parameter is out of range"),
            Self::Value { index } => write!(f, "value {index} is out of range"),
        }
    }
}

impl std::error::Error for EvidenceError {}

/// A proportion with the ends of its interval.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Interval {
    pub share: f64,
    pub low: f64,
    pub high: f64,
}

/// The score interval of `successes` out of `trials` at the normal quantile `z` (1.959964 for
/// 95 %); none without a trial.
pub fn wilson(successes: u64, trials: u64, z: f64) -> Result<Option<Interval>, EvidenceError> {
    if successes > trials {
        return Err(EvidenceError::TooManySuccesses);
    }
    if !(z.is_finite() && z > 0.0) {
        return Err(EvidenceError::Parameter);
    }
    if trials == 0 {
        return Ok(None);
    }
    let n = trials as f64;
    let share = successes as f64 / n;
    let z2 = z * z;
    let middle = (share + z2 / (2.0 * n)) / (1.0 + z2 / n);
    let half = z / (1.0 + z2 / n) * (share * (1.0 - share) / n + z2 / (4.0 * n * n)).sqrt();
    Ok(Some(Interval {
        share,
        // In exact arithmetic the share lies inside; a rounding must not leave it outside.
        low: (middle - half).clamp(0.0, share),
        high: (middle + half).clamp(share, 1.0),
    }))
}

fn probability(index: usize, p: f64) -> Result<(), EvidenceError> {
    if (0.0..=1.0).contains(&p) {
        Ok(())
    } else {
        Err(EvidenceError::Value { index })
    }
}

/// For each p-value the smallest false discovery rate at which it is still a finding, in the
/// order given.
pub fn false_discovery(p_values: &[f64]) -> Result<Vec<f64>, EvidenceError> {
    for (index, &p) in p_values.iter().enumerate() {
        probability(index, p)?;
    }
    let tests = p_values.len() as f64;
    let mut order: Vec<usize> = (0..p_values.len()).collect();
    order.sort_by(|&a, &b| p_values[a].total_cmp(&p_values[b]));
    let mut adjusted = vec![0.0; p_values.len()];
    let mut least = 1.0_f64;
    for (rank, &i) in order.iter().enumerate().rev() {
        least = least.min(p_values[i] * tests / (rank + 1) as f64);
        adjusted[i] = least;
    }
    Ok(adjusted)
}

/// The average precision of `(score, right)` items; none when no item is right. A higher score
/// ranks first, and items of one score are one step, so their order never matters.
pub fn average_precision(items: &[(f64, bool)]) -> Result<Option<f64>, EvidenceError> {
    if let Some(index) = items.iter().position(|(score, _)| !score.is_finite()) {
        return Err(EvidenceError::Value { index });
    }
    let right = items.iter().filter(|(_, right)| *right).count();
    if right == 0 {
        return Ok(None);
    }
    let mut sorted = items.to_vec();
    sorted.sort_by(|a, b| b.0.total_cmp(&a.0));
    let (mut sum, mut hits, mut seen) = (0.0, 0_usize, 0_usize);
    // `==`, so that 0.0 and -0.0 are one score.
    for tied in sorted.chunk_by(|a, b| a.0 == b.0) {
        let new = tied.iter().filter(|(_, right)| *right).count();
        hits += new;
        seen += tied.len();
        sum += new as f64 * hits as f64 / seen as f64;
    }
    Ok(Some(sum / right as f64))
}

/// The expected calibration error of `(probability, right)` pairs over `bins` equal-width bins,
/// the last one closed at 1; 0 without a pair.
pub fn expected_calibration_error(
    pairs: &[(f64, bool)],
    bins: usize,
) -> Result<f64, EvidenceError> {
    if bins == 0 {
        return Err(EvidenceError::Parameter);
    }
    for (index, (p, _)) in pairs.iter().enumerate() {
        probability(index, *p)?;
    }
    // Sorted by bin, not one slot per bin: the memory follows the pairs, whatever `bins` is.
    let mut placed: Vec<(usize, f64, bool)> = pairs
        .iter()
        .map(|&(p, right)| (((p * bins as f64) as usize).min(bins - 1), p, right))
        .collect();
    placed.sort_by_key(|(bin, _, _)| *bin);
    let total = pairs.len() as f64;
    Ok(placed
        .chunk_by(|a, b| a.0 == b.0)
        .map(|bin| {
            let n = bin.len() as f64;
            let confidence = bin.iter().map(|(_, p, _)| p).sum::<f64>() / n;
            let accuracy = bin.iter().filter(|(_, _, right)| *right).count() as f64 / n;
            n / total * (accuracy - confidence).abs()
        })
        .sum())
}

#[cfg(test)]
mod tests {
    use super::*;

    const Z95: f64 = 1.959_964;

    fn near(a: f64, b: f64) {
        assert!((a - b).abs() < 1e-9, "{a} is not {b}");
    }

    #[test]
    fn wilson_solves_the_score_equation() {
        for (k, n) in [
            (0, 10),
            (1, 10),
            (5, 10),
            (10, 10),
            (81, 263),
            (1, 1),
            (999_999, 1_000_000),
        ] {
            let i = wilson(k, n, Z95).unwrap().unwrap();
            assert!(0.0 <= i.low && i.low <= i.share && i.share <= i.high && i.high <= 1.0);
            // Each end p is where |share - p| is exactly z standard errors of p.
            for p in [i.low, i.high] {
                let n = n as f64;
                near((i.share - p).powi(2), Z95 * Z95 * p * (1.0 - p) / n);
            }
        }
    }

    #[test]
    fn wilson_refuses_and_abstains() {
        assert_eq!(wilson(0, 0, Z95), Ok(None));
        assert_eq!(wilson(2, 1, Z95), Err(EvidenceError::TooManySuccesses));
        for z in [0.0, -1.0, f64::NAN, f64::INFINITY] {
            assert_eq!(wilson(1, 2, z), Err(EvidenceError::Parameter));
        }
    }

    #[test]
    fn false_discovery_is_the_definition() {
        let p = [0.01, 0.04, 0.03, 0.005, 0.04, 1.0, 0.0];
        let q = false_discovery(&p).unwrap();
        for (i, &own) in p.iter().enumerate() {
            // The least m·p(j)/rank(j) over the tests no smaller than this one.
            let least = p
                .iter()
                .filter(|&&other| other >= own)
                .map(|&other| {
                    let rank = p.iter().filter(|&&x| x <= other).count();
                    other * p.len() as f64 / rank as f64
                })
                .fold(1.0, f64::min);
            near(q[i], least);
            assert!(q[i] >= own);
        }
        assert_eq!(false_discovery(&[]), Ok(vec![]));
        assert_eq!(false_discovery(&[0.2]), Ok(vec![0.2]));
        for bad in [-0.1, 1.1, f64::NAN] {
            let refused = false_discovery(&[0.5, bad]);
            assert_eq!(refused, Err(EvidenceError::Value { index: 1 }));
        }
    }

    #[test]
    fn average_precision_by_hand() {
        let ap = |items: &[(f64, bool)]| average_precision(items).unwrap();
        near(
            ap(&[(0.9, true), (0.8, false), (0.7, true)]).unwrap(),
            5.0 / 6.0,
        );
        assert_eq!(ap(&[(1.0, true), (0.0, false)]), Some(1.0));
        assert_eq!(ap(&[(1.0, false)]), None);
        assert_eq!(ap(&[]), None);
        // Scores that say nothing earn the share of right items, in any order.
        for right in 0..4 {
            let items: Vec<_> = (0..4).map(|i| (0.5, i == right)).collect();
            assert_eq!(ap(&items), Some(0.25));
        }
        assert_eq!(ap(&[(0.0, false), (-0.0, true)]), Some(0.5));
        let refused = average_precision(&[(f64::NAN, true)]);
        assert_eq!(refused, Err(EvidenceError::Value { index: 0 }));
    }

    #[test]
    fn calibration_by_hand() {
        let ece = |pairs: &[(f64, bool)], bins| expected_calibration_error(pairs, bins).unwrap();
        assert_eq!(ece(&[], 10), 0.0);
        assert_eq!(ece(&[(1.0, true), (0.0, false)], 10), 0.0);
        near(ece(&[(0.75, true), (0.75, false)], 10), 0.25);
        // Two bins of one pair each: the mean of 0.1 and 0.4.
        near(ece(&[(0.1, false), (0.6, true)], 2), 0.25);
        // One bin hides what two show.
        near(ece(&[(0.1, false), (0.6, true)], 1), 0.15);
        assert_eq!(ece(&[(0.5, true)], usize::MAX), 0.5);
        let none = expected_calibration_error(&[], 0);
        assert_eq!(none, Err(EvidenceError::Parameter));
        let refused = expected_calibration_error(&[(1.5, true)], 10);
        assert_eq!(refused, Err(EvidenceError::Value { index: 0 }));
    }

    #[test]
    fn every_refusal_says_why() {
        use EvidenceError::{Parameter, TooManySuccesses, Value};
        for e in [TooManySuccesses, Parameter, Value { index: 3 }] {
            assert!(!e.to_string().is_empty());
        }
    }
}
