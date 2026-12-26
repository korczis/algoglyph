//! # Key-indexed counting
//!
//! Sort integer keys in the range 0 to R − 1 without comparing them: count every key, turn the
//! counts into start positions, and distribute the keys into an auxiliary array, each one straight
//! to the next free slot of its own key; then copy the auxiliary array back.
//!
//! `counts` holds how often each key occurs and `starts` where its run begins in the result. Each
//! row of `placed` is one key of the input, in input order, and the slot `to` it was written to:
//! equal keys keep their order, so the sort is stable, the step that LSD radix sort repeats once
//! per digit. There is no comparison at all; every input of n keys costs n auxiliary writes and n
//! array writes, whatever their order, and the key range enters only in the count table.

fn example() {
    #{ range: 6, keys: [3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3] }
}

fn meta() {
    #{
        entry: "counting-sort",
        params: #{
            range: #{
                min: 1,
                max: 1024,
                label: "Key range R",
                help: "every key lies in 0 to R − 1",
            },
            keys: #{ max_items: 4096, help: "the integer keys, each in 0 to R − 1" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let r = input.range;
    let n = a.len();
    for k in a {
        if k < 0 || k >= r {
            throw "a key lies outside 0 to range − 1";
        }
    }
    let count = [];
    count.pad(r + 1, 0);
    for k in a {
        count[k + 1] += 1;
    }
    let counts = count.extract(1, r);
    for k in 0..r {
        count[k + 1] += count[k];
    }
    let starts = count.extract(0, r);
    let aux = [];
    aux.pad(n, 0);
    let placed = [];
    for i in 0..n {
        let k = a[i];
        let to = count[k];
        aux[to] = k;
        count[k] += 1;
        placed.push(#{ from: i, key: k, to: to });
    }
    for i in 0..n {
        a[i] = aux[i];
    }
    #{
        n: n,
        comparisons: 0,
        aux_writes: n,
        array_writes: n,
        counts: counts,
        starts: starts,
        sorted: a,
        placed: placed,
    }
}

// Independent of `run`: the result is ascending; `counts` matches a tally of the input and `starts`
// its running sum; the slots in `placed` are each used once, each holds its key in the result, and
// equal keys keep their input order (stability). Nothing is compared, and every key is written once
// to each array.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    if s.len() != n || output.placed.len() != n
        || output.counts.len() != input.range
        || output.starts.len() != input.range
    {
        return false;
    }
    for i in 1..n {
        if s[i - 1] > s[i] {
            return false;
        }
    }
    let tally = [];
    tally.pad(input.range, 0);
    for y in a {
        tally[y] += 1;
    }
    if output.counts != tally {
        return false;
    }
    // each run begins where the one before it ends
    let begin = 0;
    for k in 0..input.range {
        if output.starts[k] != begin {
            return false;
        }
        begin += tally[k];
    }
    let used = [];
    used.pad(n, false);
    let last = [];
    last.pad(input.range, -1);
    let i = 0;
    for p in output.placed {
        if p.from != i {
            return false;
        }
        i += 1;
        if p.to < 0|| p.to >= n || used[p.to] || a[p.from] != p.key || s[p.to] != p.key {
            return false;
        }
        if p.to <= last[p.key] {
            return false;
        }
        used[p.to] = true;
        last[p.key] = p.to;
    }
    output.n == n
        && output.comparisons == 0
        && output.aux_writes == n
        && output.array_writes == n
}
