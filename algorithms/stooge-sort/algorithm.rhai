//! # Stooge sort
//!
//! Sort a list of integer keys in place by stooge sort: exchange the first and last keys of the
//! range if they are out of order; then, for three or more keys, sort the first two thirds, the
//! last two thirds and the first two thirds again, the thirds rounded down.
//!
//! Every call makes exactly one comparison, its first and last keys, so `comparisons` is the
//! number of calls, C(n) = 1 + 3·C(n − ⌊n/3⌋) for n ≥ 3 keys and 1 for two, whatever the keys:
//! 3,280 at 24 keys, about n^2.71. The recursion runs on an explicit stack in the order of the
//! calls. Each row of `steps` is one swap: the call that made it (`call_no`, counted from 1), its
//! range `lo`..`hi`, its depth (the first call is at depth 0) and the two keys it put in order.
//! Every swap removes at least one inversion, so the swaps never outnumber the input's inversions,
//! and Already sorted input makes none. `max_depth` is the deepest call.

fn example() {
    #{ keys: [9, 3, 7, 1, 8, 2, 6, 4, 5, 0] }
}

fn meta() {
    #{
        entry: "stooge-sort",
        params: #{
            keys: #{ max_items: 32, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let max_depth = 0;
    let steps = [];
    let stack = [];
    if n >= 2 {
        stack.push([0, n - 1, 0]);
    }
    while stack.len() > 0 {
        let frame = stack.pop();
        let lo = frame[0];
        let hi = frame[1];
        let d = frame[2];
        comparisons += 1;
        if d > max_depth {
            max_depth = d;
        }
        if a[lo] > a[hi] {
            let t = a[lo];
            a[lo] = a[hi];
            a[hi] = t;
            let row = #{ call_no: comparisons, lo: lo, hi: hi, depth: d };
            row.low = a[lo];
            row.high = a[hi];
            steps.push(row);
        }
        let size = hi - lo + 1;
        if size >= 3 {
            let third = size / 3;
            // first two thirds, last two thirds, first two thirds again: pushed in reverse
            stack.push([lo, hi - third, d + 1]);
            stack.push([lo + third, hi, d + 1]);
            stack.push([lo, hi - third, d + 1]);
        }
    }
    #{
        n: n,
        comparisons: comparisons,
        swaps: steps.len(),
        writes: 2 * steps.len(),
        max_depth: max_depth,
        sorted: a,
        steps: steps,
    }
}

// The calls stooge sort makes on n keys, from the recurrence, not from a run.
fn calls_of(n) {
    if n < 2 {
        0
    } else if n < 3 {
        1
    } else {
        1 + 3 * calls_of(n - n / 3)
    }
}

// Independent of `run`: the comparisons equal the recurrence. The rows are replayed on the input:
// each exchanges two keys out of order at the ends of its range, as long as every range at its depth
// is, and must leave the two keys it names; they end in the result, which therefore holds the
// input's keys, and it is ascending. The deepest call is where a range has fewer than three keys.
fn check(input, output) {
    let b = input.keys;
    let s = output.sorted;
    let n = b.len();
    // the length of a range at each depth
    let lengths = [n];
    let m = n;
    while m >= 3 {
        m -= m / 3;
        lengths.push(m);
    }
    let latest = 0;
    for r in output.steps {
        if r.call_no <= latest
            || r.lo < 0
            || r.hi >= n
            || r.depth < 0
            || r.depth >= lengths.len()
            || r.hi - r.lo + 1 != lengths[r.depth]
            || r.low != b[r.hi]
            || r.high != b[r.lo]
            || r.low >= r.high
        {
            return false;
        }
        b[r.lo] = r.low;
        b[r.hi] = r.high;
        latest = r.call_no;
    }
    if b != s {
        return false;
    }
    for i in 1..n {
        if s[i - 1] > s[i] {
            return false;
        }
    }
    let swaps = output.steps.len();
    output.n == n
        && output.comparisons == calls_of(n)
        && latest <= output.comparisons
        && output.max_depth == lengths.len() - 1
        && output.swaps == swaps
        && output.writes == 2 * swaps
}
