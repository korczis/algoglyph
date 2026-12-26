//! # Union by rank
//!
//! Keep track of which sites are connected as connections arrive, in a forest of parents, and always hang
//! the root of lower rank under the other.
//!
//! A find climbs from a site to its root, the site that is its own parent. Every root carries a rank, 0 at first.
//! The root of lower rank goes under and nothing else changes; on a tie the second site's root goes under the
//! first's, whose rank grows by one. A root of rank r stands over at least 2^r sites, so no rank passes lg n.
//! Finds leave the links alone here, so a root's rank is exactly how deep its tree is, and `deepest` is the
//! largest; the plate can also compress paths, and then a rank only bounds the depth from above. `rank` holds
//! the rank of each root, and at any other site the rank from when it was last a root. `accesses` counts every
//! read and write of the two arrays, the first two for each site to fill them.
//! Each row of `steps` is one connection: the links its two finds climbed, the root that stays, the root
//! that went under it (−1 when the two sites were connected already), the components left and the
//! accesses it cost.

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
        entry: "union-by-rank",
        params: #{
            sites: #{ min: 1, max: 300, help: "the sites are 0 to n − 1" },
            pairs: #{ max_items: 3000, help: "connections [site, site], made in this order" },
        },
        examples: #{
            // every union is a tie, so the rank grows as fast as it can
            balanced: #{ sites: 8, pairs: [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [4, 6], [0, 4], [1, 7]] },
        },
    }
}

fn run(input) {
    let n = input.sites;
    let parent = [];
    let rank = [];
    for v in 0..n {
        parent.push(v);
        rank.push(0);
    }
    let accesses = 2 * n;
    let left = n;
    let steps = [];
    for c in input.pairs {
        if c.len() != 2 || c[0] < 0 || c[0] >= n || c[1] < 0 || c[1] >= n {
            throw "a connection is [site, site] with both from 0 to sites − 1";
        }
        let before = accesses;
        let roots = [];
        let links = 0;
        for site in c {
            let x = site;
            while parent[x] != x {
                x = parent[x];
                links += 1;
                accesses += 1;
            }
            accesses += 1;
            roots.push(x);
        }
        let root = roots[0];
        let under = -1;
        if roots[0] != roots[1] {
            under = roots[1];
            if rank[root] < rank[under] {
                root = roots[1];
                under = roots[0];
            }
            parent[under] = root;
            accesses += 3;
            if rank[root] == rank[under] {
                rank[root] += 1;
                accesses += 1;
            }
            left -= 1;
        }
        steps.push(#{
            first: c[0],
            second: c[1],
            links: links,
            root: root,
            under: under,
            left: left,
            accesses: accesses - before,
        });
    }
    let deepest = 0;
    for v in 0..n {
        let x = v;
        let links = 0;
        while parent[x] != x {
            x = parent[x];
            links += 1;
        }
        deepest = max(deepest, links);
    }
    #{
        sites: n,
        components: left,
        deepest: deepest,
        accesses: accesses,
        parent: parent,
        rank: rank,
        steps: steps,
    }
}

// Independent of `run`: no parent is followed while the connections are replayed. Each set is kept as a
// plain label, the name of its root, and each site with its depth, which grows by one when its tree goes
// under another. The parents are then walked once from every site: as many links as its depth, to the root
// of its set.
fn check(input, output) {
    let n = input.sites;
    let parent = output.parent;
    if output.sites != n || parent.len() != n || output.rank.len() != n || output.steps.len() != input.pairs.len() {
        return false;
    }
    let set = [];
    let depth = [];
    let tall = [];
    for v in 0..n {
        set.push(v);
        depth.push(0);
        tall.push(0);
    }
    let left = n;
    let accesses = 2 * n;
    for i in 0..output.steps.len() {
        let c = input.pairs[i];
        let row = output.steps[i];
        let links = depth[c[0]] + depth[c[1]];
        let root = set[c[0]];
        let under = -1;
        let looks = 2 + links;
        if set[c[0]] != set[c[1]] {
            under = set[c[1]];
            if tall[root] < tall[under] {
                root = under;
                under = set[c[0]];
            }
            looks += 3;
            if tall[root] == tall[under] {
                tall[root] += 1;
                looks += 1;
            }
            for v in 0..n {
                if set[v] == under {
                    set[v] = root;
                    depth[v] += 1;
                }
            }
            left -= 1;
        }
        if row != #{ first: c[0], second: c[1], links: links, root: root, under: under, left: left, accesses: looks } {
            return false;
        }
        accesses += looks;
    }
    let deepest = 0;
    for v in 0..n {
        let x = v;
        let links = 0;
        while links < depth[v] && parent[x] != x {
            x = parent[x];
            links += 1;
        }
        if x != set[v] || parent[x] != x || links != depth[v] {
            return false;
        }
        deepest = max(deepest, links);
    }
    output.components == left && output.deepest == deepest && output.accesses == accesses && output.rank == tall
}
