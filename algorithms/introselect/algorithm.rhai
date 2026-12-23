//! # Introselect
//!
//! Start with quickselect and switch pivots when scans get expensive.
//!
//! Each quick partition spends its span from a budget of twice the input length.
//! Before overspending, switch to median of medians for the remaining work.
//! Each step records an inclusive span and the equal band lt through gt after partitioning.

fn example() {
    #{ keys: [19, 3, 5, 9, 1, 8, 7, 4, 12, 0, 3, 5, 2, 10, 4, 5, 6, 11], k: 7 }
}

fn meta() {
    #{
        entry: "introselect",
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

fn deterministic(left, right, k) {
    let lo = left;
    let hi = right;
    while lo < hi {
        let end = lo;
        let start = lo;
        while start <= hi {
            let last = min(start + 4, hi);
            for i in (start + 1)..=last {
                let j = i;
                while j > start && this.keys[j] < this.keys[j - 1] {
                    this.exchange(j, j - 1);
                    j -= 1;
                }
            }
            this.exchange((start + last) / 2, end);
            end += 1;
            start += 5;
        }
        let rank = (lo + end - 1) / 2;
        this.deterministic(lo, end - 1, rank);
        let pivot = this.keys[rank];
        let band = this.partition(lo, hi, pivot, "groups");
        if k < band[0] {
            hi = band[0] - 1;
        } else if k > band[1] {
            lo = band[1] + 1;
        } else {
            return;
        }
    }
}

fn hybrid(n, k) {
    let lo = 0;
    let hi = n - 1;
    let budget = 2 * n;
    while lo < hi {
        budget -= hi - lo + 1;
        if budget < 0 {
            this.deterministic(lo, hi, k);
            return;
        }
        let pivot = this.keys[hi];
        let band = this.partition(lo, hi, pivot, "quick");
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
    state.hybrid(n, k);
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
