//! # Binary search
//!
//! Find a key in an ascending list by keeping an interval that must hold it and probing its
//! middle: the key is there, or it can only be in the left half, or only in the right.
//!
//! Each row of `steps` is one probe: the interval `lo..hi`, the middle `mid`, the key found there
//! and where the search went. Every probe halves the interval, so a search costs at most
//! ⌊lg n⌋ + 1 probes, hit or miss (`bound`); a hit can stop early. The probes of every possible
//! search together trace the implicit balanced binary search tree over the list.

fn example() {
    #{ keys: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], key: 31 }
}

fn meta() {
    #{
        entry: "binary-search",
        params: #{
            keys: #{ max_items: 4096, help: "the keys, in ascending order" },
            key: #{ help: "the key to look for" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let key = input.key;
    let n = a.len();
    for i in 1..n {
        if a[i - 1] > a[i] {
            throw "the keys are not in ascending order";
        }
    }
    let lo = 0;
    let hi = n - 1;
    let index = -1;
    let steps = [];
    while lo <= hi {
        let mid = (lo + hi) / 2;
        let v = a[mid];
        let went = if key == v { "found" } else if key < v { "left" } else { "right" };
        steps.push(#{ probe: steps.len() + 1, lo: lo, hi: hi, mid: mid, value: v, went: went });
        if key == v {
            index = mid;
            break;
        }
        if key < v {
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    let bound = 0;
    let m = n;
    while m > 0 {
        bound += 1;
        m /= 2;
    }
    #{ n: n, found: index >= 0, index: index, probes: steps.len(), bound: bound, steps: steps }
}

// Independent of `run`: a found index holds the key; a miss is confirmed by a linear scan; and
// the probes stay within ⌊lg n⌋ + 1, counted here by halving n.
fn check(input, output) {
    let a = input.keys;
    if output.found {
        if output.index < 0 || output.index >= a.len() || a[output.index] != input.key {
            return false;
        }
    } else {
        if output.index != -1 {
            return false;
        }
        for v in a {
            if v == input.key {
                return false;
            }
        }
    }
    let most = 0;
    let m = a.len();
    while m >= 1 {
        most += 1;
        m = m / 2;
    }
    output.probes <= most && output.probes == output.steps.len()
}
