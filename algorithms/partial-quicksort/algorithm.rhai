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
    a == original
}
