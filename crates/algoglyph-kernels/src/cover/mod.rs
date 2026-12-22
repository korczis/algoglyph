//! Does a union of intervals cover a window, asked after every arrival.
//!
//! Intervals arrive one at a time, in any order; [`Cover`] answers after each whether their union
//! covers a fixed window `[lo, hi]`. It keeps the end of the covered prefix, the reach: an interval
//! that ends within it changes nothing, one that starts within it moves the reach to its end, and
//! one that starts past it waits in an ordered map keyed by start (one entry per start, the longer
//! end kept). Whenever the reach moves, the prefix absorbs every waiting interval it now reaches,
//! from the smallest start, so each is absorbed once: O(log n) per arrival plus its absorptions.
//! [`covers`] answers once for a whole set, by sorting it and sweeping.
//!
//! A gap is a stretch past the reach that no interval starts within, so the answer is the same for
//! closed intervals over a closed window and for half-open ones over a half-open window: two
//! intervals that touch cover in both. The ends are any `Ord + Copy` type, integers or instants.
//!
//! The package `algorithms/interval-cover` runs the same prefix in Rhai, its contract judges it by
//! elementary segments, and `algorithms/interval-cover/algorithm.lean` proves the answer of a model
//! of it equals coverage of every half-integer point of the window. Written for Grand Finale's
//! evaluator (github.com/korczis/grand-finale, same author, MIT), which decides whether a channel's
//! health reports cover a whole answer window. No dependency and no export.

use std::collections::BTreeMap;

/// What one arriving interval did against the reach.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    /// It ends within the covered prefix: nothing changes.
    Behind,
    /// It starts within the prefix and ends past it: the reach moves to its end.
    Extends,
    /// It starts past the reach and waits.
    Waits,
}

/// One arrival's account: what it did, the reach after it and its absorptions, how many intervals
/// the prefix absorbed, how many still wait, and whether the window is covered.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Step<T> {
    pub action: Action,
    pub reach: T,
    pub absorbed: usize,
    pub waiting: usize,
    pub covered: bool,
}

/// Why a window or an interval was refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CoverError {
    /// `lo` is not before `hi`: there is nothing to cover.
    EmptyWindow,
    /// The interval ends before it starts.
    Reversed,
}

impl core::fmt::Display for CoverError {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str(match self {
            Self::EmptyWindow => "the window is empty: lo must be before hi",
            Self::Reversed => "the interval ends before it starts",
        })
    }
}

/// The online prefix over the window `[lo, hi]`.
#[derive(Clone, Debug)]
pub struct Cover<T: Ord + Copy> {
    hi: T,
    reach: T,
    waiting: BTreeMap<T, T>,
}

impl<T: Ord + Copy> Cover<T> {
    /// A prefix over `[lo, hi]` that nothing has reached yet; refused when `lo` is not before `hi`.
    pub fn new(lo: T, hi: T) -> Result<Self, CoverError> {
        if lo >= hi {
            return Err(CoverError::EmptyWindow);
        }
        Ok(Self {
            hi,
            reach: lo,
            waiting: BTreeMap::new(),
        })
    }

    /// The end of the covered prefix: `lo` until an interval holds it.
    pub fn reach(&self) -> T {
        self.reach
    }

    /// Whether the intervals so far cover the window. Once true, it stays true.
    pub fn covered(&self) -> bool {
        self.reach >= self.hi
    }

    /// How many intervals wait past the reach (one per distinct start).
    pub fn waiting(&self) -> usize {
        self.waiting.len()
    }

    /// One interval `[a, b]` arrives; refused, with nothing changed, when it ends before it starts.
    pub fn add(&mut self, a: T, b: T) -> Result<Step<T>, CoverError> {
        if a > b {
            return Err(CoverError::Reversed);
        }
        let action = if b <= self.reach {
            Action::Behind
        } else if a <= self.reach {
            self.reach = b;
            Action::Extends
        } else {
            let end = self.waiting.entry(a).or_insert(b);
            if *end < b {
                *end = b;
            }
            Action::Waits
        };
        let mut absorbed = 0;
        while let Some(entry) = self.waiting.first_entry() {
            if *entry.key() > self.reach {
                break;
            }
            let end = entry.remove();
            if end > self.reach {
                self.reach = end;
            }
            absorbed += 1;
        }
        Ok(Step {
            action,
            reach: self.reach,
            absorbed,
            waiting: self.waiting.len(),
            covered: self.covered(),
        })
    }
}

/// Whether a whole set of intervals covers `[lo, hi]`, by sorting it by start and sweeping once.
/// Refused like [`Cover`]: an empty window, or an interval that ends before it starts.
pub fn covers<T: Ord + Copy>(lo: T, hi: T, intervals: &[(T, T)]) -> Result<bool, CoverError> {
    if lo >= hi {
        return Err(CoverError::EmptyWindow);
    }
    if intervals.iter().any(|&(a, b)| a > b) {
        return Err(CoverError::Reversed);
    }
    let mut sorted = intervals.to_vec();
    sorted.sort_unstable();
    let mut reach = lo;
    for (a, b) in sorted {
        if a > reach {
            break;
        }
        if b > reach {
            reach = b;
        }
    }
    Ok(reach >= hi)
}

#[cfg(test)]
mod tests;
