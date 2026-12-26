//! # Partial quicksort
//!
//! Order the smallest k + 1 keys and leave the larger suffix unconstrained.
//!
//! Split around the middle cell. Visit the left side first and skip every right side
//! starting past k. At the final rank the entire array is ordered.
//! Each step records an inclusive span and the equal band lt through gt after partitioning.

fn example() {
    #{ keys: [19, 3, 5, 9, 1, 8, 7, 4, 12, 0, 3, 5, 2, 10, 4, 5, 6, 11], k: 7 }
}

fn meta() {
    #{
        entry: "partial-quicksort",
        params: #{
            keys: #{ max_items: 128, help: "A nonempty list of integer keys" },
            k: #{ min: 0, max: 127, help: "Zero-based rank, smaller than the list length" },
        },
    }
}

fn exchange(i, j) {
    if i != j {
        let v = this.keys[i];
        this.keys[i] = this.keys[j];
        this.keys[j] = v;
    }
}

fn partition(lo, hi, pivot, phase) {
    let lt = lo;
    let gt = hi;
    let i = lo;
    while i <= gt {
        if this.keys[i] < pivot {
            this.exchange(i, lt);
            i += 1;
            lt += 1;
        } else if this.keys[i] > pivot {
            this.exchange(i, gt);
            gt -= 1;
        } else {
            i += 1;
        }
    }
    this.steps.push(#{ phase: phase, lo: lo, hi: hi, pivot: pivot, lt: lt, gt: gt });
    [lt, gt]
}

fn order(n, k) {
    let pending = [[0, n - 1]];
    while pending.len() > 0 {
        let span = pending.pop();
        let lo = span[0];
        let hi = span[1];
        if lo >= hi { continue; }
        let pivot = this.keys[(lo + hi) / 2];
        let band = this.partition(lo, hi, pivot, "prefix");
        if band[1] < k && band[1] + 1 < hi { pending.push([band[1] + 1, hi]); }
        if lo + 1 < band[0] { pending.push([lo, band[0] - 1]); }
    }
}

fn run(input) {
    let n = input.keys.len();
    let k = input.k;
    if k < 0 || k >= n { throw "rank outside the input"; }
    let state = #{ keys: input.keys, steps: [] };
    state.order(n, k);
    #{ value: state.keys[k], keys: state.keys, steps: state.steps }
}

// Compare multisets independently, then check both sides of the claimed rank.
// The splits are followed: the keys returned still show every one, since a band is never touched
// again, and each span is what an earlier split left, the left side first and no side past k.
fn check(input, output) {
    let k = input.k;
    let a = output.keys;
    if a.len() != input.keys.len() || a[k] != output.value { return false; }
    for i in 0..a.len() {
        if i < k && a[i] > a[k] || i > k && a[i] < a[k] { return false; }
    }
    for i in 1..=k {
        if a[i - 1] > a[i] { return false; }
    }
    let original = input.keys;
    original.sort();
    a.sort();
    if a != original { return false; }
    let trace = #{ keys: output.keys };
    let left = if a.len() > 1 { [[0, a.len() - 1]] } else { [] };
    for s in output.steps {
        if left.is_empty() || left.pop() != [s.lo, s.hi] || s.phase != "prefix" || !trace.splits(s) {
            return false;
        }
        if s.gt < k && s.gt + 1 < s.hi { left.push([s.gt + 1, s.hi]); }
        if s.lo < s.lt - 1 { left.push([s.lo, s.lt - 1]); }
    }
    left.is_empty()
}

// Whether the keys returned are split by a step: smaller before its band, equal in it, larger after.
fn splits(s) {
    if s.lt < s.lo || s.gt < s.lt || s.gt > s.hi { return false; }
    for i in s.lo..=s.hi {
        let v = this.keys[i];
        if (i < s.lt) != (v < s.pivot) || (i > s.gt) != (v > s.pivot) { return false; }
    }
    true
}
