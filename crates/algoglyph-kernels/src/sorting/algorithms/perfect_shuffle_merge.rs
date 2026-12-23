//! Merge sort over Batcher's odd-even merge written with perfect shuffles (Batcher 1968, "Sorting
//! networks and their applications", AFIPS Spring Joint Computer Conference 32; Stone 1971,
//! "Parallel processing with the perfect shuffle", IEEE Transactions on Computers C-20(2)):
//! unshuffle a block (its even positions to the first half, its odd ones to the second), merge
//! both halves recursively, shuffle them back together and compare-exchange the neighbours (1, 2),
//! (3, 4), and so on. Not stable; the shuffles copy the block through an auxiliary row.
//!
//! The network needs a power-of-two size N, so n keys are padded to N with keys larger than any
//! other. Padding is bookkeeping only: the array holds the n real keys in the order of their
//! logical positions, a shuffle rewrites that order, and a compare-exchange that meets a pad needs
//! no comparison.
//!
//! The formulation is the one the entry's plate plays (src/kernels/array/perfect-shuffle-merge.ts),
//! operation for operation: test/lab-sorting.test.ts compares the counts of both.
use crate::sorting::prelude::*;

pub const META: Meta = Meta {
    id: "perfect-shuffle-merge",
    stable: Stability::No,
    in_place: false,
    kind: Kind::Network,
};

pub fn sort(t: &mut Tracer, v: &mut Vec<Item>, _opt: &Options) -> Outcome {
    let n = v.len();
    if n > 1 {
        let size = n.next_power_of_two();
        let mut net = Net { t, v, real: (0..size).map(|i| i < n).collect() };
        net.sort(0, size, 0);
    }
    Outcome::Sorted
}

struct Net<'a> {
    t: &'a mut Tracer,
    v: &'a mut Vec<Item>,
    /// `real[i]`: logical position i holds a key, not a pad.
    real: Vec<bool>,
}

impl Net<'_> {
    /// The keys, not pads, in logical `[lo, lo + len)`.
    fn keys(&self, lo: usize, len: usize) -> usize {
        self.real[lo..lo + len].iter().filter(|r| **r).count()
    }

    /// Sorts logical `[lo, lo + len)`, whose first key is at `p` in the array.
    fn sort(&mut self, lo: usize, len: usize, p: usize) {
        if len < 2 {
            return;
        }
        let h = len / 2;
        let left = self.keys(lo, h);
        self.sort(lo, h, p);
        self.sort(lo + h, h, p + left);
        self.merge(lo, len, p);
    }

    /// Merges the sorted halves of logical `[lo, lo + len)`, `len` a power of two.
    fn merge(&mut self, lo: usize, len: usize, p: usize) {
        if len == 2 {
            self.exchange(lo, p);
            return;
        }
        let h = len / 2;
        self.permute(lo, len, p, |k| if k < h { 2 * k } else { 2 * (k - h) + 1 });
        let left = self.keys(lo, h);
        self.merge(lo, h, p);
        self.merge(lo + h, h, p + left);
        self.permute(lo, len, p, |k| if k % 2 == 0 { k / 2 } else { h + k / 2 });
        let mut at = p + self.keys(lo, 1);
        for i in (lo + 1..lo + len - 1).step_by(2) {
            self.exchange(i, at);
            at += self.keys(i, 2);
        }
    }

    /// Compare-exchanges logical neighbours `i` and `i + 1`, the first key of them at `p`.
    fn exchange(&mut self, i: usize, p: usize) {
        match (self.real[i], self.real[i + 1]) {
            (true, true) => {
                if self.t.cmp(self.v, p + 1, p) == Ordering::Less {
                    self.t.swap(self.v, p, p + 1);
                }
            }
            // a pad below a key: they trade places, and the array's order of keys is unchanged
            (false, true) => self.real.swap(i, i + 1),
            _ => {}
        }
    }

    /// Reorders logical `[lo, lo + len)` so that position k takes the old position `from(k)`.
    fn permute(&mut self, lo: usize, len: usize, p: usize, from: impl Fn(usize) -> usize) {
        let old: Vec<bool> = self.real[lo..lo + len].to_vec();
        let count = self.keys(lo, len);
        if count == 0 {
            return;
        }
        self.t.mark(p, p + count, "shuffle");
        let row: Vec<Item> = (p..p + count).map(|i| self.t.read(self.v, i)).collect();
        self.t.aux("row", &row);
        // the place in `row` of each old position's key
        let mut rank = Vec::with_capacity(len);
        let mut c = 0;
        for &r in &old {
            rank.push(c);
            c += r as usize;
        }
        let mut w = p;
        for k in 0..len {
            let src = from(k);
            self.real[lo + k] = old[src];
            if old[src] {
                self.t.set(self.v, w, row[rank[src]]);
                w += 1;
            }
        }
        self.t.aux_clear("row");
    }
}
