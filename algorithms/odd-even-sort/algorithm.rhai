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
// the writes are twice the inversions, counted pair by pair; the last exchange falls within n
// rounds and the sort stops within 2⌈n/2⌉ + 2.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let most = if n < 2 { 0 } else { 2 * ((n + 1) / 2) + 2 };
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.writes == 2 * inversions(a)
        && output.last_exchange_round <= n
        && output.rounds <= most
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
