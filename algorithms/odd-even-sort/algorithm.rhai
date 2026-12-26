//! # Odd-even transposition sort
//!
//! Sort a list of integer keys by rounds that alternate between the odd pairs (1, 2), (3, 4), …
//! and the even pairs (0, 1), (2, 3), …, exchanging every pair out of order; the pairs of a round
//! are disjoint, so on a parallel machine a round is one step with one processor per pair. The sort
//! stops after an odd and an even round with no exchange.
//!
//! Each exchange is between neighbours, removes one inversion and costs two array writes, so
//! `writes` is twice the inversions. n rounds always suffice (Habermann 1972); this one stops at
//! most 2⌈n/2⌉ + 2 rounds in, after the two quiet rounds that prove the order. Only a strictly
//! larger left key moves: the sort is stable.
//!
//! Each row of `steps` is one round: the first index of its pairs (1 for odd, 0 for even), its
//! comparisons, one per pair, and its exchanges. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "odd-even-sort",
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
    let rounds = 0;
    let last_exchange_round = 0;
    let steps = [];
    if n >= 2 {
        let sorted = false;
        let quiet = 0;
        while !sorted {
            sorted = true;
            for start in [1, 0] {
                rounds += 1;
                let swapped = false;
                let c = 0;
                let x = 0;
                let i = start;
                while i + 1 < n {
                    c += 1;
                    if a[i] > a[i + 1] {
                        let t = a[i];
                        a[i] = a[i + 1];
                        a[i + 1] = t;
                        x += 1;
                        swapped = true;
                    }
                    i += 2;
                }
                comparisons += c;
                exchanges += x;
                steps.push(#{ step: rounds, start: start, comparisons: c, exchanges: x });
                if swapped {
                    sorted = false;
                    quiet = 0;
                    last_exchange_round = rounds;
                } else {
                    quiet += 1;
                }
            }
            if quiet >= 2 {
                break;
            }
        }
    }
    #{
        n: n,
        rounds: rounds,
        last_exchange_round: last_exchange_round,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the rounds start at 1 and at 0 in turn and compare every pair there is; an odd and an even round
// without an exchange come last and nowhere before. Each exchange removes one inversion, so all
// rounds together make as many as the input has, counted pair by pair; how they fall on the rounds
// is judged by that sum. The last exchange falls within n rounds and the sort stops within
// 2⌈n/2⌉ + 2.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let steps = output.steps;
    let most = if n < 2 { 0 } else { 2 * ((n + 1) / 2) + 2 };
    if !ascending(output.sorted)
        || !same_keys(a, output.sorted)
        || steps.len() > most
        || steps.len() % 2 != 0
        || (steps.len() == 0) != (n < 2)
    {
        return false;
    }
    let last = 0;
    for i in 0..steps.len() {
        let r = steps[i];
        let start = 1 - i % 2;
        if r.exchanges > 0 {
            last = i + 1;
        }
        // after an even round: whether it and the odd one before it were quiet
        let quiet = start == 0 && last < i;
        if r.step != i + 1
            || r.start != start
            || r.comparisons != (n - start) / 2
            || r.exchanges < 0
            || r.exchanges > r.comparisons
            || quiet != (i + 1 == steps.len())
        {
            return false;
        }
    }
    output.n == n
        && output.rounds == steps.len()
        && output.last_exchange_round == last
        && last <= n
        && output.comparisons == total(steps, "comparisons")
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
