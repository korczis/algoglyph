//! Quicksort with median-of-three partitioning and a cutoff for small subfiles (Singleton 1969,
//! "Algorithm 347", Communications of the ACM 12(3); Sedgewick 1978, "Implementing Quicksort
//! programs", Communications of the ACM 21(10)): the middle key is moved beside the right end and
//! the first, that one and the last are put in order, which places the median as the pivot and a
//! sentinel at either end. Subfiles of at most CUTOFF + 1 keys are left as they are, and one
//! insertion sort over the whole array finishes them. Not stable, in place; O(n^2) worst case.
//!
//! The formulation is the one the entry's plate plays (src/kernels/array/quicksort-median-of-three.ts),
//! operation for operation: test/lab-sorting.test.ts compares the counts of both.
use crate::sorting::prelude::*;

pub const META: Meta = Meta {
    id: "quicksort-median-of-three",
    stable: Stability::No,
    in_place: true,
    kind: Kind::Comparison,
};

const CUTOFF: usize = 10;

pub fn sort(t: &mut Tracer, v: &mut Vec<Item>, _opt: &Options) -> Outcome {
    let n = v.len();
    if n < 2 {
        return Outcome::Sorted;
    }
    // subfiles [lo, hi), the right one first
    let mut stack = vec![(0, n)];
    while let Some((lo, end)) = stack.pop() {
        if end - lo <= CUTOFF + 1 {
            continue;
        }
        t.mark(lo, end, "partition");
        let hi = end - 1;
        t.swap(v, (lo + hi) / 2, hi - 1);
        exchange(t, v, lo, hi - 1);
        exchange(t, v, lo, hi);
        exchange(t, v, hi - 1, hi);
        let i = partition(t, v, lo + 1, hi - 1);
        stack.push((lo, i));
        stack.push((i + 1, end));
    }
    t.mark(0, n, "insertion");
    for i in 1..n {
        let x = t.read(v, i);
        let mut j = i;
        while j > 0 && t.cmp_at(&x, v, j - 1) == Ordering::Less {
            let y = v[j - 1];
            t.set(v, j, y);
            j -= 1;
        }
        if j != i {
            t.set(v, j, x);
        }
    }
    Outcome::Sorted
}

/// Puts `v[i]` and `v[j]` in order.
fn exchange(t: &mut Tracer, v: &mut [Item], i: usize, j: usize) {
    if t.cmp(v, j, i) == Ordering::Less {
        t.swap(v, i, j);
    }
}

/// Partitions `[lo, hi]` around `v[hi]`; returns the pivot's final position. The key at `lo - 1`
/// is no larger than the pivot, and the scan from the right stops at `lo` in any case.
fn partition(t: &mut Tracer, v: &mut [Item], lo: usize, hi: usize) -> usize {
    let pivot = t.read(v, hi);
    let (mut i, mut j) = (lo, hi);
    loop {
        while t.cmp_at(&pivot, v, i) == Ordering::Greater {
            i += 1;
        }
        j -= 1;
        while t.cmp_at(&pivot, v, j) == Ordering::Less && j != lo {
            j -= 1;
        }
        if i >= j {
            break;
        }
        t.swap(v, i, j);
        i += 1;
    }
    t.swap(v, i, hi);
    i
}
