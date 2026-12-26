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
// The steps are followed: every span, and the order they come in, follows from the bands before,
// and the pivots come from medians exactly from the split that would overspend the budget.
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
    if a != original { return false; }
    let trace = #{ steps: output.steps, keys: output.keys, sorted: original, at: 0, between: [] };
    let lo = 0;
    let hi = a.len() - 1;
    let least = a[0];
    let most = a[-1];
    let left = 2 * a.len();
    while lo < hi && left >= hi - lo + 1 {
        left -= hi - lo + 1;
        if trace.at >= output.steps.len() { return false; }
        let s = output.steps[trace.at];
        trace.at += 1;
        if s.phase != "quick" || s.lo != lo || s.hi != hi || !trace.splits(s) { return false; }
        if k < s.lt {
            hi = s.lt - 1;
            most = s.pivot - 1;
        } else if k > s.gt {
            lo = s.gt + 1;
            least = s.pivot + 1;
        } else {
            lo = k;
            hi = k;
        }
    }
    trace.follow(lo, hi, k, least, most, true) && trace.at == output.steps.len()
}

// Follow the steps that select rank k in lo..=hi, whose keys lie between least and most. Each pivot is
// the key the steps before it selected in the prefix of group medians, one median for every five
// cells. `between` is what is known of the key selected last. The bands of `lasting` steps are
// never touched again, so the keys returned show them; a prefix is shuffled by the split after it.
fn follow(lo, hi, k, least, most, lasting) {
    while lo < hi {
        let end = lo + (hi - lo) / 5;
        if !this.follow(lo, end, (lo + end) / 2, least, most, false) { return false; }
        if this.at >= this.steps.len() { return false; }
        let s = this.steps[this.at];
        this.at += 1;
        if s.phase != "groups" || s.lo != lo || s.hi != hi { return false; }
        if s.pivot < this.between[0] || s.pivot > this.between[1] { return false; }
        if !(if lasting { this.splits(s) } else { this.possible(s) }) { return false; }
        if k < s.lt {
            hi = s.lt - 1;
            most = s.pivot - 1;
        } else if k > s.gt {
            lo = s.gt + 1;
            least = s.pivot + 1;
        } else {
            this.between = [s.pivot, s.pivot];
            return true;
        }
    }
    this.between = [least, most];
    true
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

// A split whose span was shuffled again afterwards: the input must at least hold as many smaller,
// equal and larger keys as it claims.
fn possible(s) {
    let all = this.sorted;
    if s.lt < s.lo || s.gt < s.lt || s.gt > s.hi { return false; }
    if s.lt > s.lo && all[s.lt - s.lo - 1] >= s.pivot { return false; }
    if s.gt < s.hi && all[all.len() - (s.hi - s.gt)] <= s.pivot { return false; }
    let first = all.index_of(s.pivot);
    first >= 0 && all[first + s.gt - s.lt] == s.pivot
}
