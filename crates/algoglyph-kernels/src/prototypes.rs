//! Which known pattern a vector resembles most, by cosine similarity, and whether it resembles
//! any of them: nearest-prototype classification with a reject option.
//!
//! Every pattern is a label and a direction; a label may own several, and is judged by the
//! nearest of its own. The answer carries its reasons: the ranked labels with their similarity,
//! the margin between the first two, and a decision that may be a refusal. Rejection is by
//! similarity first, then by margin (Chow 1970 for the reject option). Equal similarities keep
//! the order of the patterns. Every pattern is compared, so the cost is patterns × dimensions.
//!
//! No dependency and no export. Only additions, products, divisions and square roots, taken in a
//! fixed order, so the same input gives the same bits natively and in wasm32.

/// The patterns, checked and normalised once, so that a query costs one product per number.
#[derive(Debug, Clone, PartialEq)]
pub struct Prototypes {
    dimensions: usize,
    labels: Vec<usize>,
    units: Vec<f64>,
}

/// What [`Prototypes::new`] and [`Prototypes::nearest`] refuse; `index` counts from 0.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PrototypeError {
    /// No dimension, or as many labels as patterns were not given.
    Shape,
    /// A number is not finite, or a vector's length overflows.
    NotFinite { index: usize },
    /// A pattern without a direction.
    ZeroPattern { index: usize },
}

impl std::fmt::Display for PrototypeError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Shape => write!(f, "the numbers do not fill whole vectors of the dimension"),
            Self::NotFinite { index } => write!(f, "vector {index} has no finite length"),
            Self::ZeroPattern { index } => write!(f, "pattern {index} is zero: no direction"),
        }
    }
}

impl std::error::Error for PrototypeError {}

/// When an answer is refused. The default refuses nothing that has a direction.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Reject {
    /// Below this similarity even the nearest pattern is not a match.
    pub min_similarity: f64,
    /// Two labels nearer to each other than this cannot be told apart.
    pub min_margin: f64,
}

impl Default for Reject {
    fn default() -> Self {
        Self {
            min_similarity: -1.0,
            min_margin: 0.0,
        }
    }
}

/// A label, the pattern of it that was nearest, and how similar that one is.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Near {
    pub label: usize,
    pub pattern: usize,
    pub similarity: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Decision {
    Known(usize),
    /// Too far from every pattern.
    Unknown,
    /// Two labels are equally good.
    Ambiguous,
    /// The query has no direction, or there is no pattern.
    Insufficient,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Answer {
    pub decision: Decision,
    /// The labels, nearest first.
    pub ranked: Vec<Near>,
    /// How much nearer the first label is than the second; none with fewer than two.
    pub margin: Option<f64>,
}

/// The vector at length one; `Ok(None)` for a zero vector. Scaled by the largest number first, so
/// that neither a huge nor a tiny vector loses its direction.
fn unit(v: &[f64], index: usize) -> Result<Option<Vec<f64>>, PrototypeError> {
    if v.iter().any(|x| !x.is_finite()) {
        return Err(PrototypeError::NotFinite { index });
    }
    let largest = v.iter().fold(0.0_f64, |m, x| m.max(x.abs()));
    if largest == 0.0 {
        return Ok(None);
    }
    let scaled: Vec<f64> = v.iter().map(|x| x / largest).collect();
    let length = scaled.iter().map(|x| x * x).sum::<f64>().sqrt();
    Ok(Some(scaled.iter().map(|x| x / length).collect()))
}

impl Prototypes {
    /// `labels[i]` owns the i-th vector of `values`, which holds one vector of `dimensions`
    /// numbers after another.
    pub fn new(
        dimensions: usize,
        labels: &[usize],
        values: &[f64],
    ) -> Result<Self, PrototypeError> {
        if dimensions == 0 || labels.len().checked_mul(dimensions) != Some(values.len()) {
            return Err(PrototypeError::Shape);
        }
        let mut units = Vec::with_capacity(values.len());
        for (index, v) in values.chunks_exact(dimensions).enumerate() {
            units.extend(unit(v, index)?.ok_or(PrototypeError::ZeroPattern { index })?);
        }
        Ok(Self {
            dimensions,
            labels: labels.to_vec(),
            units,
        })
    }

    /// The labels by the nearest of their patterns to `query`, and the decision under `reject`.
    pub fn nearest(&self, query: &[f64], reject: Reject) -> Result<Answer, PrototypeError> {
        if query.len() != self.dimensions {
            return Err(PrototypeError::Shape);
        }
        let Some(query) = unit(query, 0)? else {
            return Ok(Self::insufficient());
        };
        let mut ranked: Vec<Near> = Vec::new();
        for (pattern, (v, &label)) in self
            .units
            .chunks_exact(self.dimensions)
            .zip(&self.labels)
            .enumerate()
        {
            let similarity = v.iter().zip(&query).map(|(a, b)| a * b).sum::<f64>();
            let near = Near {
                label,
                pattern,
                similarity: similarity.clamp(-1.0, 1.0),
            };
            match ranked.iter_mut().find(|n| n.label == label) {
                Some(best) if near.similarity > best.similarity => *best = near,
                Some(_) => {}
                None => ranked.push(near),
            }
        }
        if ranked.is_empty() {
            return Ok(Self::insufficient());
        }
        ranked.sort_by(|a, b| {
            b.similarity
                .total_cmp(&a.similarity)
                .then(a.pattern.cmp(&b.pattern))
        });
        let margin = (ranked.len() > 1).then(|| ranked[0].similarity - ranked[1].similarity);
        let decision = if ranked[0].similarity < reject.min_similarity {
            Decision::Unknown
        } else if margin.is_some_and(|m| m < reject.min_margin) {
            Decision::Ambiguous
        } else {
            Decision::Known(ranked[0].label)
        };
        Ok(Answer {
            decision,
            ranked,
            margin,
        })
    }

    fn insufficient() -> Answer {
        Answer {
            decision: Decision::Insufficient,
            ranked: Vec::new(),
            margin: None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Label 0 east; label 1 north and north-west.
    fn compass() -> Prototypes {
        Prototypes::new(2, &[0, 1, 1], &[1.0, 0.0, 0.0, 2.0, -1.0, 1.0]).unwrap()
    }

    fn decide(query: &[f64], min_similarity: f64, min_margin: f64) -> Decision {
        let reject = Reject {
            min_similarity,
            min_margin,
        };
        compass().nearest(query, reject).unwrap().decision
    }

    #[test]
    fn the_nearest_pattern_is_named_with_its_margin() {
        let a = compass().nearest(&[3.0, 0.0], Reject::default()).unwrap();
        assert_eq!(a.decision, Decision::Known(0));
        assert_eq!((a.ranked[0].pattern, a.ranked[0].similarity), (0, 1.0));
        assert_eq!((a.ranked[1].pattern, a.margin), (1, Some(1.0)));
    }

    #[test]
    fn a_label_is_judged_by_the_nearest_of_its_own_patterns() {
        let a = compass().nearest(&[-5.0, 5.0], Reject::default()).unwrap();
        let order: Vec<_> = a.ranked.iter().map(|n| (n.label, n.pattern)).collect();
        assert_eq!(order, [(1, 2), (0, 0)]);
    }

    #[test]
    fn too_far_is_unknown_and_comes_before_ambiguous() {
        assert_eq!(decide(&[0.0, -1.0], 0.5, 0.0), Decision::Unknown);
        assert_eq!(decide(&[1.0, 1.0], -1.0, 0.1), Decision::Ambiguous);
        assert_eq!(decide(&[1.0, 1.0], 0.9, 0.1), Decision::Unknown);
    }

    #[test]
    fn a_tie_keeps_the_order_and_one_label_has_no_margin() {
        let tie = Prototypes::new(2, &[7, 3], &[1.0, 0.0, 0.0, 1.0]).unwrap();
        let a = tie.nearest(&[1.0, 1.0], Reject::default()).unwrap();
        assert_eq!((a.decision, a.margin), (Decision::Known(7), Some(0.0)));
        let one = Prototypes::new(2, &[7], &[1.0, 0.0]).unwrap();
        assert_eq!(
            one.nearest(&[1.0, 1.0], Reject::default()).unwrap().margin,
            None
        );
    }

    #[test]
    fn no_direction_or_no_pattern_is_insufficient() {
        assert_eq!(decide(&[0.0, 0.0], -1.0, 0.0), Decision::Insufficient);
        let none = Prototypes::new(2, &[], &[]).unwrap();
        let a = none.nearest(&[1.0, 0.0], Reject::default()).unwrap();
        assert_eq!(a.decision, Decision::Insufficient);
    }

    #[test]
    fn what_cannot_be_compared_is_refused() {
        use PrototypeError::{NotFinite, Shape, ZeroPattern};
        assert_eq!(Prototypes::new(0, &[], &[]), Err(Shape));
        assert_eq!(Prototypes::new(2, &[1], &[1.0]), Err(Shape));
        assert_eq!(Prototypes::new(usize::MAX, &[1, 2], &[1.0]), Err(Shape));
        let zero = Prototypes::new(1, &[1, 2], &[1.0, 0.0]);
        assert_eq!(zero, Err(ZeroPattern { index: 1 }));
        let nan = Prototypes::new(1, &[1], &[f64::NAN]);
        assert_eq!(nan, Err(NotFinite { index: 0 }));
        let ask = |q: &[f64]| compass().nearest(q, Reject::default());
        assert_eq!(ask(&[1.0]), Err(Shape));
        assert_eq!(ask(&[f64::INFINITY, 0.0]), Err(NotFinite { index: 0 }));
        for e in [Shape, NotFinite { index: 0 }, ZeroPattern { index: 1 }] {
            assert!(!e.to_string().is_empty());
        }
    }

    /// Length never matters, however large or small, and a brute-force cosine agrees.
    #[test]
    fn only_the_direction_counts() {
        let mut state = 1_u64;
        let mut next = || {
            state = state
                .wrapping_mul(6_364_136_223_846_793_005)
                .wrapping_add(1);
            (state >> 40) as f64 / (1_u64 << 23) as f64 - 1.0
        };
        let labels: Vec<usize> = (0..24).map(|i| i % 6).collect();
        let values: Vec<f64> = (0..24 * 16).map(|_| next()).collect();
        let all = Prototypes::new(16, &labels, &values).unwrap();
        for _ in 0..200 {
            let q: Vec<f64> = (0..16).map(|_| next()).collect();
            let a = all.nearest(&q, Reject::default()).unwrap();
            let norm = |v: &[f64]| v.iter().map(|x| x * x).sum::<f64>().sqrt();
            let best = values
                .chunks(16)
                .map(|v| v.iter().zip(&q).map(|(x, y)| x * y).sum::<f64>() / norm(v) / norm(&q))
                .fold(f64::MIN, f64::max);
            assert!((a.ranked[0].similarity - best).abs() < 1e-12);
            assert_eq!(a.ranked.len(), 6);
            assert!(a
                .ranked
                .windows(2)
                .all(|w| w[0].similarity >= w[1].similarity));
            for scale in [2.0_f64.powi(900), 2.0_f64.powi(-900)] {
                let far: Vec<f64> = q.iter().map(|x| x * scale).collect();
                assert_eq!(all.nearest(&far, Reject::default()).unwrap(), a);
            }
        }
    }
}
