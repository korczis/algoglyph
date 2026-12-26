//! # Quick-find
//!
//! Keep track of which sites are connected as connections arrive, with one id for each site: two sites are
//! connected exactly when they carry the same id.
//!
//! A find is one look at the array. A union of two sets reads the whole array and gives every site that carries
//! the first site's id the id of the second, so `id` always names each set by one of its own sites. `accesses`
//! counts every read and write of the array, the first `sites` of them to fill it: two reads for each connection,
//! and for a union one read for each site and one write for each site that moves.
//! Each row of `steps` is one connection: the id that stays, the id that was given up (−1 when the two
//! sites were connected already), how many sites moved, the components left and the accesses it cost.

fn example() {
    #{
        sites: 10,
        pairs: [
            [4, 3], [3, 8], [6, 5], [9, 4], [2, 1], [8, 9], [5, 0], [7, 2], [6, 1], [1, 0], [6, 7],
        ],
    }
}

fn meta() {
    #{
        entry: "quick-find",
        params: #{
            sites: #{ min: 1, max: 300, help: "the sites are 0 to n − 1" },
            pairs: #{ max_items: 3000, help: "connections [site, site], made in this order" },
        },
        examples: #{
            // the first set grows and is rewritten whole each time
            chain: #{ sites: 6, pairs: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 5]] },
        },
    }
}

fn run(input) {
    let n = input.sites;
    let id = [];
    for v in 0..n {
        id.push(v);
    }
    let accesses = n;
    let left = n;
    let steps = [];
    for c in input.pairs {
        if c.len() != 2 || c[0] < 0 || c[0] >= n || c[1] < 0 || c[1] >= n {
            throw "a connection is [site, site] with both from 0 to sites − 1";
        }
        let gone = id[c[0]];
        let stays = id[c[1]];
        let cost = 2;
        let moved = 0;
        if gone != stays {
            for v in 0..n {
                if id[v] == gone {
                    id[v] = stays;
                    moved += 1;
                }
            }
            cost += n + moved;
            left -= 1;
        } else {
            gone = -1;
        }
        accesses += cost;
        steps.push(#{
            first: c[0],
            second: c[1],
            root: stays,
            under: gone,
            moved: moved,
            left: left,
            accesses: cost,
        });
    }
    #{ sites: n, components: left, accesses: accesses, id: id, steps: steps }
}

// Independent of `run`: each set is a list of its sites, and a union pours the first list into the
// second. No array of ids is scanned; at the end every site of a list must carry the list's name.
fn check(input, output) {
    let n = input.sites;
    if output.sites != n || output.id.len() != n || output.steps.len() != input.pairs.len() {
        return false;
    }
    let set = [];
    let members = [];
    for v in 0..n {
        set.push(v);
        members.push([v]);
    }
    let left = n;
    let accesses = n;
    for i in 0..output.steps.len() {
        let c = input.pairs[i];
        let stays = set[c[1]];
        let gone = -1;
        let moved = 0;
        let cost = 2;
        if set[c[0]] != stays {
            gone = set[c[0]];
            moved = members[gone].len();
            for v in members[gone] {
                set[v] = stays;
                members[stays].push(v);
            }
            members[gone] = [];
            cost += moved + n;
            left -= 1;
        }
        if output.steps[i] != #{
            first: c[0],
            second: c[1],
            root: stays,
            under: gone,
            moved: moved,
            left: left,
            accesses: cost,
        } {
            return false;
        }
        accesses += cost;
    }
    output.id == set && output.components == left && output.accesses == accesses
}
