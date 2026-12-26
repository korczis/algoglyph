//! # Cycle sort
//!
//! Sort a list of integer keys with the fewest array writes: for each start position count the
//! keys after it that are smaller than the key held there, which is that key's final place (moved
//! past equal keys already placed); write it there, pick up the key it displaces and follow the
//! cycle until it closes at the start.
//!
//! Every key is written at most once, straight to its final place, so `writes` is the number of
//! keys out of place and never more than n. Finding the places costs at least n(n − 1)/2
//! comparisons, exactly that on sorted input. Equal keys may change order: the sort is unstable.
//!
//! Each row of `steps` is one start position (the last needs none): the key it held, the writes of
//! the cycle it opened (none when that key was already in place) and the comparisons spent on it.
//! The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "cycle-sort",
        params: #{
            keys: #{ max_items: 256, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let writes = 0;
    let cycles = 0;
    let steps = [];
    let last = if n > 0 { n - 1 } else { 0 };
    for start in 0..last {
        let item = a[start];
        let held = item;
        let c = 0;
        let w = 0;
        let pos = start;
        for i in (start + 1)..n {
            c += 1;
            if item > a[i] {
                pos += 1;
            }
        }
        if pos != start {
            cycles += 1;
            loop {
                c += 1;
                if item != a[pos] {
                    break;
                }
                pos += 1;
            }
            let displaced = a[pos];
            a[pos] = item;
            w += 1;
            item = displaced;
            while pos != start {
                pos = start;
                for i in (start + 1)..n {
                    c += 1;
                    if item > a[i] {
                        pos += 1;
                    }
                }
                while pos != start {
                    c += 1;
                    if item != a[pos] {
                        break;
                    }
                    pos += 1;
                }
                let displaced = a[pos];
                a[pos] = item;
                w += 1;
                item = displaced;
            }
        }
        comparisons += c;
        writes += w;
        steps.push(#{ step: start + 1, start: start, key: held, writes: w, comparisons: c });
    }
    #{ n: n, cycles: cycles, comparisons: comparisons, writes: writes, sorted: a, steps: steps }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the writes are the positions whose key differs from the result's. A start that opens a cycle
// still holds its input key, out of place, and takes at least two writes to close; any other holds
// its final key. Every write is found by one scan of the keys after the start and, unless it closes
// the cycle, one probe more; the probes past equal keys already placed are the only ones no row
// tells, and a key that occurs m times meets at most 0, 1, …, m − 1 of them.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    let steps = output.steps;
    let starts = if n > 0 { n - 1 } else { 0 };
    if !ascending(s) || !same_keys(a, s) || steps.len() != starts {
        return false;
    }
    let out_of_place = 0;
    // the most probes past equal keys: each key's equals before it in the result
    let past_equals = 0;
    let equals = 0;
    for i in 0..n {
        if a[i] != s[i] {
            out_of_place += 1;
        }
        equals = if i > 0 && s[i - 1] == s[i] { equals + 1 } else { 0 };
        past_equals += equals;
    }
    let cycles = 0;
    let least = 0;
    for i in 0..starts {
        let r = steps[i];
        let scan = n - 1 - i;
        let opened = r.writes != 0;
        let needed = scan;
        let held = s[i];
        if opened {
            cycles += 1;
            needed = r.writes * scan + r.writes - 1;
            held = a[i];
        }
        if r.step != i + 1
            || r.start != i
            || r.key != held
            || r.comparisons < needed
            || (opened && (r.writes < 2 || a[i] == s[i]))
            || (!opened && r.comparisons != needed)
        {
            return false;
        }
        least += needed;
    }
    output.n == n
        && output.cycles == cycles
        && output.writes == out_of_place
        && output.writes == total(steps, "writes")
        && output.comparisons == total(steps, "comparisons")
        && output.comparisons <= least + past_equals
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

// What the rows of `steps` add up to in one counter.
fn total(steps, counter) {
    let sum = 0;
    for r in steps {
        sum += r[counter];
    }
    sum
}
