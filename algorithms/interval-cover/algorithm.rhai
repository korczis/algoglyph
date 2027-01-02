//! # Does a union of intervals cover a window
//!
//! Closed intervals [a, b] with integer ends arrive one at a time, in any order; after each, the
//! answer says whether their union covers the window [lo, hi]. The covered prefix [lo, reach]
//! grows from lo: an interval that starts within it extends it to its own end, and one that starts
//! beyond it waits in a list ordered by start. Whenever the prefix grows, it absorbs every waiting
//! interval it now reaches, so each interval is absorbed once, and the window is covered when the
//! reach is at hi.
//!
//! One row of `steps` per interval: what it did (behind, extends or waits), the reach
//! before and after, the waiting intervals the prefix absorbed, and the answer.

fn example() {
    #{ lo: 0, hi: 10, intervals: [[6, 9], [0, 3], [2, 6], [8, 10]] }
}

fn meta() {
    #{
        entry: "interval-cover",
        params: #{
            lo: #{
                min: -1_000_000_000_000, max: 1_000_000_000_000,
                help: "the window's start; the window is [lo, hi] with lo < hi",
            },
            hi: #{ min: -1_000_000_000_000, max: 1_000_000_000_000, help: "the window's end" },
            intervals: #{
                max_items: 2000,
                help: "closed intervals [a, b] in arrival order, a ≤ b, ends within ±10^12",
            },
        },
        examples: #{
            // the four arrive out of order; the first waits until the second and third reach it
            out_of_order: #{ lo: 0, hi: 10, intervals: [[6, 9], [0, 3], [2, 6], [8, 10]] },
            // two intervals that only touch at 5 still cover: the ends are closed
            touching: #{ lo: 0, hi: 10, intervals: [[5, 10], [0, 5]] },
            // a gap between 4 and 5 is never closed
            gap: #{ lo: 0, hi: 10, intervals: [[0, 4], [5, 10], [-3, 2], [9, 12]] },
            // one wide interval covers at once, and later ones change nothing
            at_once: #{ lo: -5, hi: 5, intervals: [[-10, 10], [0, 1], [20, 30]] },
            // a chain of waiting intervals absorbed by the last arrival
            cascade: #{ lo: 0, hi: 8, intervals: [[7, 8], [5, 7], [3, 5], [1, 3], [0, 1]] },
        },
    }
}

fn refuse_malformed(input) {
    if input.lo >= input.hi {
        throw `the window [${input.lo}, ${input.hi}] is empty: lo must be less than hi`;
    }
    for iv in input.intervals {
        if type_of(iv) != "array" || iv.len() != 2 {
            throw "an interval is [a, b], two integers";
        }
        if iv.some(|end| end < -1_000_000_000_000 || end > 1_000_000_000_000) {
            throw `the interval [${iv[0]}, ${iv[1]}] has an end beyond ±10^12`;
        }
        if iv[0] > iv[1] {
            throw `the interval [${iv[0]}, ${iv[1]}] ends before it starts`;
        }
    }
}

// The first position in `waiting` (ordered by start) whose start is not less than `a`.
fn first_at_or_after(waiting, a) {
    let low = 0;
    let high = waiting.len();
    while low < high {
        let mid = (low + high) / 2;
        if waiting[mid][0] < a { low = mid + 1; } else { high = mid; }
    }
    low
}

fn run(input) {
    refuse_malformed(input);
    let lo = input.lo;
    let hi = input.hi;
    let reach = lo;
    let waiting = [];
    let answers = [];
    let steps = [];
    let first = -1;
    for k in 0..input.intervals.len() {
        let a = input.intervals[k][0];
        let b = input.intervals[k][1];
        let before = reach;
        let absorbed = [];
        let action = "";
        if b <= reach {
            action = "behind";
        } else if a <= reach {
            action = "extends";
            reach = b;
        } else {
            action = "waits";
            let at = first_at_or_after(waiting, a);
            if at < waiting.len() && waiting[at][0] == a {
                // one start, one entry: the longer end is the one the prefix would need
                if waiting[at][1] < b { waiting[at] = [a, b]; }
            } else {
                waiting.insert(at, [a, b]);
            }
        }
        // the prefix absorbs every waiting interval it now reaches, each once
        while waiting.len() > 0 && waiting[0][0] <= reach {
            let w = waiting.shift();
            absorbed.push(w);
            if w[1] > reach { reach = w[1]; }
        }
        let covered = reach >= hi;
        if covered && first < 0 { first = k; }
        answers.push(covered);
        steps.push(#{
            index: k, a: a, b: b, action: action, reach_before: before, reach: reach,
            absorbed: absorbed, waiting: waiting.len(), covered: covered,
        });
    }
    #{
        covered: reach >= hi,
        first_covered: first,
        reach: reach,
        answers: answers,
        steps: steps,
    }
}

// The reach of a set of intervals found another way: sort them all by start and sweep once,
// never waiting, never absorbing.
fn sweep_reach(lo, intervals) {
    let sorted = intervals;
    sorted.sort(|x, y| if x[0] < y[0] { -1 } else if x[0] > y[0] { 1 } else { 0 });
    let reach = lo;
    for iv in sorted {
        if iv[0] > reach { break; }
        if iv[1] > reach { reach = iv[1]; }
    }
    reach
}

// Independent of `run`: the answers must switch from false to true at most once (the prefix
// never shrinks); the prefix up to the first true answer must cover by a sorted sweep, the one
// before it must not; and the final reach is the sweep's reach over every interval.
fn check(input, output) {
    let n = input.intervals.len();
    if output.answers.len() != n || output.steps.len() != n { return false; }
    let first = output.first_covered;
    for k in 0..n {
        if output.answers[k] != (first >= 0 && k >= first) { return false; }
    }
    if output.reach != sweep_reach(input.lo, input.intervals) { return false; }
    if output.covered != (output.reach >= input.hi) { return false; }
    if first >= 0 {
        if sweep_reach(input.lo, input.intervals.extract(0, first + 1)) < input.hi { return false; }
        if first > 0 && sweep_reach(input.lo, input.intervals.extract(0, first)) >= input.hi {
            return false;
        }
    } else if output.covered {
        return false;
    }
    true
}
