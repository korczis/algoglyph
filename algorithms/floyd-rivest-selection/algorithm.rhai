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
// The steps are followed: every span, and the order they come in, follows from the bands before.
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
    trace.follow(0, a.len() - 1, k, a[0], a[-1], true) && trace.at == output.steps.len()
}

// Follow the steps that select rank k in lo..=hi, whose keys lie between least and most. A span above
// 16 comes after the steps of its window, and its pivot is the key they selected. `between` is
// what is known of the key at k. The bands of `lasting` steps are never touched again, so the keys
// returned show them; a window is shuffled by the split after it.
fn follow(lo, hi, k, least, most, lasting) {
    while lo < hi {
        let sampled = hi - lo + 1 > 16;
        this.between = [least, most];
        if sampled {
            let w = window(lo, hi, k);
            if !this.follow(w[0], w[1], k, least, most, false) { return false; }
        }
        if this.at >= this.steps.len() { return false; }
        let s = this.steps[this.at];
        this.at += 1;
        if s.phase != (if sampled { "sample" } else { "direct" }) || s.lo != lo || s.hi != hi { return false; }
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

// The window by its definition, the only thing that fixes where it lies: as many cells as the
// cube root of the span squared, with k where its rank in the span puts it, moved by half the root
// of the size times the bits of the span so that the smaller side is likely cut off.
fn window(lo, hi, k) {
    let span = hi - lo + 1;
    let size = span;
    while size * size * size > span * span { size -= 1; }
    let bits = 1;
    while (span - 1) >> bits > 0 { bits += 1; }
    let gap = size;
    while gap > 1 && 4 * gap * gap > size * bits { gap -= 1; }
    let rank = k - lo + 1;
    let before = rank * size / span + (span - 2 * rank).sign() * gap;
    let first = max(lo, k - min(size - 1, max(0, before)));
    [first, min(hi, first + size - 1)]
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
