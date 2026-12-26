//! # First fit decreasing
//!
//! Integer item sizes packed into bins of one capacity by first fit decreasing, as on the plate:
//! sort the items largest first (a stable merge sort, ties in arrival order), then put each into
//! the earliest open bin it fits, opening a new bin when none has room.
//!
//! `assignment[k]` is the bin of item k in arrival order and `loads` each bin's total.
//! `placements` replays the run in placement order: one fit test per open bin examined, so an item
//! that goes into bin b took a test for each of bins 0 to b and one that opens a bin took as many
//! as were open.
//! `compares` counts the sort's size comparisons and `lower_bound` is ⌈Σ size / capacity⌉, which
//! no packing beats.

fn example() {
    #{ capacity: 10, sizes: [6, 5, 5, 4, 3, 7, 2, 2, 5, 1] }
}

fn meta() {
    #{
        entry: "bin-packing",
        params: #{
            capacity: #{ min: 1, max: 1_000_000, help: "the capacity of every bin" },
            sizes: #{ max_items: 512, help: "the item sizes in arrival order, integers from 1 to the capacity" },
        },
        examples: #{
            // halves and crumbs: first fit decreasing pairs the halves and puts the crumbs together
            halves: #{ capacity: 100, sizes: [50, 3, 50, 2, 50, 1, 50, 3, 50, 2, 50, 1] },
            // near thirds: three fit a bin only when they are small enough
            thirds: #{ capacity: 100, sizes: [34, 26, 40, 30, 33, 27, 38, 29, 35] },
        },
    }
}

// Item indices by size, largest first, ties in arrival order: a bottom-up merge sort that counts
// its size comparisons.
fn decreasing(sizes) {
    let a = [];
    for k in 0..sizes.len() {
        a.push(k);
    }
    let n = a.len();
    let compares = 0;
    let w = 1;
    while w < n {
        let t = [];
        let lo = 0;
        while lo < n {
            let mid = if lo + w < n { lo + w } else { n };
            let hi = if lo + 2 * w < n { lo + 2 * w } else { n };
            let i = lo;
            let j = mid;
            while i < mid && j < hi {
                compares += 1;
                if sizes[a[j]] > sizes[a[i]] {
                    t.push(a[j]);
                    j += 1;
                } else {
                    t.push(a[i]);
                    i += 1;
                }
            }
            while i < mid {
                t.push(a[i]);
                i += 1;
            }
            while j < hi {
                t.push(a[j]);
                j += 1;
            }
            lo += 2 * w;
        }
        a = t;
        w *= 2;
    }
    #{ order: a, compares: compares }
}

fn run(input) {
    let cap = input.capacity;
    let sizes = input.sizes;
    let total = 0;
    for s in sizes {
        if s < 1 || s > cap {
            throw "every size is an integer from 1 to the capacity";
        }
        total += s;
    }
    let sorted = decreasing(sizes);
    let loads = [];
    let assignment = [];
    assignment.pad(sizes.len(), -1);
    let placements = [];
    let tests = 0;
    for item in sorted.order {
        let s = sizes[item];
        let bin = -1;
        let tried = 0;
        for b in 0..loads.len() {
            tried += 1;
            if loads[b] + s <= cap {
                bin = b;
                break;
            }
        }
        tests += tried;
        let opened = bin < 0;
        if opened {
            loads.push(s);
            bin = loads.len() - 1;
        } else {
            loads[bin] += s;
        }
        assignment[item] = bin;
        placements.push(#{ item: item, size: s, bin: bin, opened: opened, tests: tried });
    }
    #{
        bins: loads.len(),
        loads: loads,
        assignment: assignment,
        placements: placements,
        tests: tests,
        compares: sorted.compares,
        lower_bound: (total + cap - 1) / cap,
    }
}

// Independent of the placement loop: every item has one bin, the loads re-add from the
// assignment, no bin is over capacity, and the lower bound is the least number of bins that holds
// Σ size. The placements are replayed: largest first, ties in arrival order, each in a bin with
// room while no earlier bin had any, after one test for each bin examined.
fn check(input, output) {
    let n = input.sizes.len();
    let cap = input.capacity;
    if output.assignment.len() != n || output.placements.len() != n || output.loads.len() != output.bins {
        return false;
    }
    let loads = [];
    loads.pad(output.bins, 0);
    let total = 0;
    for k in 0..n {
        let b = output.assignment[k];
        if b < 0 || b >= output.bins {
            return false;
        }
        loads[b] += input.sizes[k];
        total += input.sizes[k];
    }
    for b in 0..output.bins {
        if loads[b] != output.loads[b] || loads[b] > cap || loads[b] == 0 {
            return false;
        }
    }
    let least = output.lower_bound;
    if least * cap < total || (least - 1) * cap >= total || output.bins < least {
        return false;
    }
    // rank[k]: when item k was placed. The order is strict, so no item can come twice.
    let rank = [];
    rank.pad(n, 0);
    let filled = [];
    let tests = 0;
    for at in 0..n {
        let p = output.placements[at];
        if p.size != input.sizes[p.item] || p.bin != output.assignment[p.item] {
            return false;
        }
        if at > 0 {
            let before = output.placements[at - 1];
            if before.size < p.size || (before.size == p.size && before.item >= p.item) {
                return false;
            }
        }
        rank[p.item] = at;
        for b in 0..p.bin {
            if filled[b] + p.size <= cap {
                return false;
            }
        }
        if p.opened != (p.bin == filled.len()) || p.tests != (if p.opened { p.bin } else { p.bin + 1 }) {
            return false;
        }
        if p.opened {
            filled.push(p.size);
        } else {
            filled[p.bin] += p.size;
        }
        tests += p.tests;
    }
    output.tests == tests && output.compares == merge_compares(rank)
}

// The comparisons of a bottom-up merge sort, from the final ranks alone: a merge compares once for
// each item it writes until one half runs out, and what is left then are the items ranked after
// the last one of the half that ran out first.
fn merge_compares(rank) {
    let n = rank.len();
    let compares = 0;
    let w = 1;
    while w < n {
        let lo = 0;
        while lo + w < n {
            let hi = min(lo + 2 * w, n);
            let last_left = -1;
            let last_right = -1;
            for k in lo..hi {
                if k < lo + w {
                    last_left = max(last_left, rank[k]);
                } else {
                    last_right = max(last_right, rank[k]);
                }
            }
            let ran_out = min(last_left, last_right);
            for k in lo..hi {
                if rank[k] <= ran_out {
                    compares += 1;
                }
            }
            lo += 2 * w;
        }
        w *= 2;
    }
    compares
}
