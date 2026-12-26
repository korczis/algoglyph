//! # Cocktail shaker sort
//!
//! Sort a list of integer keys by bubble passes in alternating directions: a forward pass carries
//! the largest key of the window to its right end, a backward pass the smallest to its left end,
//! and each end of the window moves to the last exchange the pass made, past the keys already in
//! order.
//!
//! An exchange is between neighbours, removes one inversion and costs two array writes, so
//! `writes` is twice the inversions, and the comparisons never exceed n(n − 1)/2. Small keys near
//! the end ("turtles") travel the whole way in one backward pass. Only a strictly smaller right key
//! moves: the sort is stable.
//!
//! Each row of `steps` is one sweep, forward or backward: the pass it belongs to, the window it
//! compared (`from` to `to`), its comparisons and exchanges, and where it left that end of the
//! window (`bound`). The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "shaker-sort",
        params: #{
            keys: #{ max_items: 256, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let exchanges = 0;
    let passes = 0;
    let steps = [];
    let lo = 0;
    let hi = n - 1;
    while lo < hi {
        passes += 1;
        let last = lo;
        let c = 0;
        let x = 0;
        for j in lo..hi {
            c += 1;
            if a[j + 1] < a[j] {
                let t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
                x += 1;
                last = j;
            }
        }
        comparisons += c;
        exchanges += x;
        steps.push(#{ step: steps.len() + 1, pass: passes, direction: "forward", from: lo, to: hi, comparisons: c, exchanges: x, bound: last });
        hi = last;
        last = hi;
        c = 0;
        x = 0;
        let j = hi;
        while j > lo {
            c += 1;
            if a[j] < a[j - 1] {
                let t = a[j - 1];
                a[j - 1] = a[j];
                a[j] = t;
                x += 1;
                last = j;
            }
            j -= 1;
        }
        comparisons += c;
        exchanges += x;
        steps.push(#{ step: steps.len() + 1, pass: passes, direction: "backward", from: lo, to: hi, comparisons: c, exchanges: x, bound: last });
        lo = last;
    }
    #{
        n: n,
        passes: passes,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does.
// The windows are replayed from the bounds the rows give: a sweep compares its whole window and
// moves one end of it, to where its last exchange was, so there is room for its exchanges up to
// that bound, and a sweep without one closes the window; the sort ends when the window is empty
// and not before. Each exchange removes one inversion, so all sweeps together make as many as the
// input has, counted pair by pair; how they fall on the sweeps is judged by that sum.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let steps = output.steps;
    if !ascending(output.sorted) || !same_keys(a, output.sorted) || steps.len() % 2 != 0 {
        return false;
    }
    let lo = 0;
    let hi = n - 1;
    for i in 0..steps.len() {
        let r = steps[i];
        let forward = i % 2 == 0;
        let direction = if forward { "forward" } else { "backward" };
        // the places from the window's fixed end to the bound: 0 when the window closes
        let room = if forward { r.bound - lo } else { hi - r.bound };
        if r.step != i + 1
            || r.pass != i / 2 + 1
            || r.direction != direction
            || r.from != lo
            || r.to != hi
            || (forward && lo >= hi)
            || r.comparisons != hi - lo
            || room < 0
            || room > hi - lo
            || r.exchanges < 0
            || r.exchanges > room + 1
            || r.exchanges > r.comparisons
            || (r.exchanges == 0 && room != 0)
        {
            return false;
        }
        if forward {
            hi = r.bound;
        } else {
            lo = r.bound;
        }
    }
    output.n == n
        && lo >= hi
        && output.passes == steps.len() / 2
        && output.comparisons == total(steps, "comparisons")
        && output.comparisons <= n * (n - 1) / 2
        && output.exchanges == total(steps, "exchanges")
        && output.exchanges == inversions(a)
        && output.writes == 2 * output.exchanges
}

// True when every key of `s` is at most the key after it.
fn ascending(s) {
    for i in 1..s.len() {
        if s[i - 1] > s[i] {
            return false;
        }
    }
    true
}

// True when the ascending list `s` holds every key of `a` exactly as often: each key of `a` is
// found by binary search at the start of its run in `s` and tallied there, and every run's tally
// must equal its length.
fn same_keys(a, s) {
    let n = s.len();
    if a.len() != n {
        return false;
    }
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

// The pairs i < j with a[i] > a[j], counted pair by pair.
fn inversions(a) {
    let c = 0;
    let n = a.len();
    for i in 0..n {
        for j in (i + 1)..n {
            if a[i] > a[j] {
                c += 1;
            }
        }
    }
    c
}

// What the rows of `steps` add up to in one counter.
fn total(steps, counter) {
    let sum = 0;
    for r in steps {
        sum += r[counter];
    }
    sum
}
