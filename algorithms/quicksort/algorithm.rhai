//! # Quicksort
//!
//! Sort a list of integer keys by partitioning: take the rightmost key of a subarray as its pivot,
//! scan from the left for a key not smaller and from the right for a key not larger, exchange them,
//! and when the scans cross put the pivot between the two sides; then sort each side the same way.
//!
//! Each row of `steps` is one partition: the subarray `lo..hi`, its pivot, the place `at` where the
//! pivot ends, and the comparisons and exchanges it took (the pivot's own placement counted as an
//! exchange). The pending subarrays are kept on a stack with the smaller side taken first, so
//! `max_pending` stays near lg n. With the rightmost key as pivot, sorted input is the worst case:
//! every pivot is the largest key of its subarray, and n keys cost (n − 1)(n + 4)/2 comparisons,
//! 131,838 at 512.

fn example() {
    #{ keys: [44, 75, 23, 43, 55, 12, 64, 77, 33, 18, 61, 50] }
}

fn meta() {
    #{
        entry: "quicksort",
        params: #{
            keys: #{ max_items: 512, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let exchanges = 0;
    let steps = [];
    let pending = [[0, n - 1]];
    let max_pending = 1;
    while pending.len() > 0 {
        let sub = pending.pop();
        let l = sub[0];
        let r = sub[1];
        if r <= l {
            continue;
        }
        let v = a[r];
        let i = l - 1;
        let j = r;
        let c = 0;
        let x = 0;
        loop {
            i += 1;
            c += 1;
            while a[i] < v {
                i += 1;
                c += 1;
            }
            j -= 1;
            c += 1;
            while v < a[j] {
                if j == l {
                    break;
                }
                j -= 1;
                c += 1;
            }
            if i >= j {
                break;
            }
            let t = a[i];
            a[i] = a[j];
            a[j] = t;
            x += 1;
        }
        a[r] = a[i];
        a[i] = v;
        x += 1;
        comparisons += c;
        exchanges += x;
        steps.push(#{ lo: l, hi: r, pivot: v, at: i, comparisons: c, exchanges: x });
        // the larger side waits; the smaller is taken next
        if i - l > r - i {
            pending.push([l, i - 1]);
            pending.push([i + 1, r]);
        } else {
            pending.push([i + 1, r]);
            pending.push([l, i - 1]);
        }
        if pending.len() > max_pending {
            max_pending = pending.len();
        }
    }
    #{
        n: n,
        comparisons: comparisons,
        exchanges: exchanges,
        partitions: steps.len(),
        max_pending: max_pending,
        sorted: a,
        steps: steps,
    }
}

// True when the ascending list `s` holds every key of `a` exactly as often: each key of `a` is
// found by binary search at the start of its run in `s` and tallied there, and every run's tally
// must equal its length.
fn same_keys(a, s) {
    let n = s.len();
    let taken = [];
    taken.pad(n, 0);
    for x in a {
        let lo = 0;
        let hi = n;
        while lo < hi {
            let mid = (lo + hi) / 2;
            if s[mid] < x {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        if lo >= n || s[lo] != x {
            return false;
        }
        taken[lo] += 1;
    }
    let i = 0;
    while i < n {
        let j = i;
        while j < n && s[j] == s[i] {
            j += 1;
        }
        if taken[i] != j - i {
            return false;
        }
        i = j;
    }
    true
}

// Independent of `run`: the result is ascending and holds every key as often as the input does,
// and every pivot ended in a place its rank allows: within the run of keys equal to it in the
// ordered input. The places alone tell which subarrays come next and how many wait. The scans of
// m keys meet or cross by one, so they make m or m + 1 comparisons, and each exchange before the
// pivot's own puts one key on either side of it; which of these it was only the scans tell.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let steps = output.steps;
    let n = a.len();
    if s.len() != n {
        return false;
    }
    for i in 1..n {
        if s[i - 1] > s[i] {
            return false;
        }
    }
    if !same_keys(a, s) {
        return false;
    }
    // `sorted` is now proved to be the input in order, so the places a key of rank r may take are
    // exactly those of its run of equal keys there
    let waiting = [[0, n - 1]];
    let widest = 1;
    let k = 0;
    while waiting.len() > 0 {
        let next = waiting.pop();
        let lo = next[0];
        let hi = next[1];
        if lo >= hi {
            continue;
        }
        if k >= steps.len() {
            return false;
        }
        let st = steps[k];
        k += 1;
        let below = st.at - lo;
        let above = hi - st.at;
        let fewer = if below < above { below } else { above };
        let keys = hi - lo + 1;
        if st.lo != lo
            || st.hi != hi
            || fewer < 0
            || s[st.at] != st.pivot
            || st.comparisons < keys
            || st.comparisons > keys + 1
            || st.exchanges < 1
            || st.exchanges > fewer + 1
        {
            return false;
        }
        // the larger side waits below the smaller one
        let left = [lo, st.at - 1];
        let right = [st.at + 1, hi];
        waiting += if below > above { [left, right] } else { [right, left] };
        if waiting.len() > widest {
            widest = waiting.len();
        }
    }
    output.n == n
        && k == steps.len()
        && output.partitions == k
        && output.max_pending == widest
        && output.comparisons == total(steps, "comparisons")
        && output.exchanges == total(steps, "exchanges")
}

// What the rows of `steps` add up to in one counter.
fn total(steps, counter) {
    let sum = 0;
    for r in steps {
        sum += r[counter];
    }
    sum
}
