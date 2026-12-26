//! # Weighted quick-union with path compression
//!
//! Keep track of which sites are connected as connections arrive, in a forest of parents, hang the smaller
//! tree under the larger, and after each find point every site on its way straight at the root.
//!
//! A find climbs from a site to its root, the site that is its own parent, and then climbs the same way once
//! more, writing the root into each site it passes. The next find from any of them takes one link. The root
//! also keeps how many sites its tree holds; the tree with fewer goes under, and on a tie the second site's
//! tree goes under the first's. `size` holds the count at each root, and at any other site the count from when it
//! was last a root; `deepest` tells how many links the deepest site is below its root in the end. `accesses`
//! counts every read and write of the two arrays, the first two for each site to fill them: a find reads one
//! entry for each link and one for the root, its second pass reads and writes one for each link, and a union
//! reads two sizes and writes a parent and a size.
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
        entry: "path-compression",
        params: #{
            sites: #{ min: 1, max: 300, help: "the sites are 0 to n − 1" },
            pairs: #{ max_items: 3000, help: "connections [site, site], made in this order" },
        },
        examples: #{
            // balanced pairs make a deep tree, and two finds from its bottom flatten it
            flattened: #{ sites: 8, pairs: [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [4, 6], [0, 4], [7, 7], [7, 3]] },
        },
    }
}

fn run(input) {
    let n = input.sites;
    let parent = [];
    let size = [];
    for v in 0..n {
        parent.push(v);
        size.push(1);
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
            // the second pass: every site on the way points straight at the root
            let y = site;
            while y != x {
                let up = parent[y];
                parent[y] = x;
                accesses += 2;
                y = up;
            }
            roots.push(x);
        }
        let root = roots[0];
        let under = -1;
        if roots[0] != roots[1] {
            under = roots[1];
            if size[root] < size[under] {
                root = roots[1];
                under = roots[0];
            }
            parent[under] = root;
            size[root] += size[under];
            accesses += 4;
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
        size: size,
        steps: steps,
    }
}

// Independent of `run`: no parent is followed while the connections are replayed. Each set is kept as a
// plain label, the name of its root, and each site with the depth it would have without compression, which
// a find can only undercut. The parents are then walked once from every site: no more links than that, and to
// the root of its set.
fn check(input, output) {
    let n = input.sites;
    let parent = output.parent;
    if output.sites != n || parent.len() != n || output.size.len() != n || output.steps.len() != input.pairs.len() {
        return false;
    }
    let set = [];
    let depth = [];
    let held = [];
    for v in 0..n {
        set.push(v);
        depth.push(0);
        held.push(1);
    }
    let left = n;
    let accesses = 2 * n;
    for i in 0..output.steps.len() {
        let c = input.pairs[i];
        let row = output.steps[i];
        let links = row.links;
        // compression only shortens a way, and never to nothing below a root
        let most = depth[c[0]] + depth[c[1]];
        let least = min(depth[c[0]], 1) + min(depth[c[1]], 1);
        if links < least || links > most {
            return false;
        }
        let root = set[c[0]];
        let under = -1;
        let looks = 2 + 3 * links;
        if set[c[0]] != set[c[1]] {
            under = set[c[1]];
            if held[root] < held[under] {
                root = under;
                under = set[c[0]];
            }
            held[root] += held[under];
            looks += 4;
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
        if x != set[v] || parent[x] != x {
            return false;
        }
        deepest = max(deepest, links);
    }
    output.components == left && output.deepest == deepest && output.accesses == accesses && output.size == held
}
