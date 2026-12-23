//! # Floyd–Rivest selection
//!
//! Select a rank using a smaller sample to steer the pivot.
//!
//! For spans above 16, select the target index inside a biased window before splitting
//! the full span. This is a one-pivot variant with integer sample sizes.
//! Each step records an inclusive span and the equal band lt through gt after partitioning.

fn example() {
    #{ keys: [19, 3, 5, 9, 1, 8, 7, 4, 12, 0, 3, 5, 2, 10, 4, 5, 6, 11], k: 7 }
}

fn meta() {
    #{
        entry: "floyd-rivest-selection",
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

fn sample(left, right, k) {
    let lo = left;
    let hi = right;
    while lo < hi {
        let n = hi - lo + 1;
        if n > 16 {
            let size = 1;
            while (size + 1) ** 3 <= n * n { size += 1; }
            let bits = 0;
            let v = n - 1;
            while v > 0 { v /= 2; bits += 1; }
            let gap = 1;
            while 4 * (gap + 1) ** 2 <= size * bits { gap += 1; }
            let i = k - lo + 1;
            let bias = if 2 * i < n { -gap } else if 2 * i > n { gap } else { 0 };
            let offset = i * size / n - bias;
            let first = max(lo, k - min(size - 1, max(0, offset)));
            this.sample(first, min(hi, first + size - 1), k);
        }
        let pivot = this.keys[k];
        let phase = if n > 16 { "sample" } else { "direct" };
        let band = this.partition(lo, hi, pivot, phase);
        if k < band[0] {
            hi = band[0] - 1;
        } else if k > band[1] {
            lo = band[1] + 1;
        } else {
            return;
        }
    }
}

fn run(input) {
    let n = input.keys.len();
    let k = input.k;
    if k < 0 || k >= n { throw "rank outside the input"; }
    let state = #{ keys: input.keys, steps: [] };
    state.sample(0, n - 1, k);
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
    let original = input.keys;
    original.sort();
    a.sort();
    a == original
}
