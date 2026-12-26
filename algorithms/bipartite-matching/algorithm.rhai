//! # Bipartite matching
//!
//! Pair as many vertices of the left side with vertices of the right side as the edges allow, no
//! vertex twice: from each left vertex in turn, search for a free right vertex along edges that may
//! ask a paired left vertex to take another partner (Kuhn's algorithm).
//!
//! The way found is an augmenting path: its edges out of the left side join the matching, the others
//! leave it, and the matching grows by one. A left vertex whose search fails is never tried again.
//! `cover_left` and `cover_right` are König's vertex cover: they touch every edge and are as many as
//! the pairs, and since each pair needs a vertex of its own in any cover, no matching is larger. Each
//! row of `searches` is one left vertex: the edges examined, the length of the path in edges (0 when
//! the search failed) and the size of the matching after it.

fn example() {
    #{
        left: 6,
        right: 6,
        edges: [
            [0, 0], [0, 1], [1, 0], [2, 1], [2, 2], [3, 2], [3, 4], [4, 4], [4, 3], [5, 0], [5, 1],
        ],
    }
}

fn meta() {
    #{
        entry: "bipartite-matching",
        params: #{
            left: #{ min: 1, max: 100, help: "the left vertices are 0 to left − 1" },
            right: #{ min: 1, max: 100, help: "the right vertices are 0 to right − 1" },
            edges: #{ max_items: 2000, help: "edges [left vertex, right vertex]" },
        },
        examples: #{
            // three left vertices want the same right one
            star: #{ left: 3, right: 1, edges: [[0, 0], [1, 0], [2, 0]] },
        },
    }
}

fn run(input) {
    let left = input.left;
    let right = input.right;
    let adj = [];
    for u in 0..left {
        adj.push([]);
    }
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= left || e[1] < 0 || e[1] >= right {
            throw "an edge is [left vertex, right vertex], both on their side";
        }
        adj[e[0]].push(e[1]);
    }
    let partner = []; // of each right vertex
    partner.pad(right, -1);
    let seen = []; // the last search that met each right vertex
    seen.pad(right, -1);
    let size = 0;
    let edge_checks = 0;
    let searches = [];
    for root in 0..left {
        // the left vertices on the way, each with the number of its edges examined
        let way = [[root, 0]];
        let examined = 0;
        let length = 0;
        while way.len() > 0 {
            let top = way.len() - 1;
            let u = way[top][0];
            let k = way[top][1];
            if k == adj[u].len() {
                way.pop();
                continue;
            }
            way[top][1] = k + 1;
            examined += 1;
            let r = adj[u][k];
            if seen[r] == root {
                continue;
            }
            seen[r] = root;
            if partner[r] == -1 {
                // the edge each left vertex examined last leads to its new partner
                for step in way {
                    partner[adj[step[0]][step[1] - 1]] = step[0];
                }
                length = 2 * way.len() - 1;
                size += 1;
                break;
            }
            way.push([partner[r], 0]);
        }
        edge_checks += examined;
        searches.push(#{ left: root, examined: examined, path: length, size: size });
    }
    // König: what a free left vertex reaches along such ways; the cover is the rest of the left side
    // and the reached part of the right
    let mate = [];
    mate.pad(left, -1);
    for r in 0..right {
        if partner[r] != -1 {
            mate[partner[r]] = r;
        }
    }
    let reached = [];
    let queue = [];
    for u in 0..left {
        reached.push(mate[u] == -1);
        if mate[u] == -1 {
            queue.push(u);
        }
    }
    let met = [];
    met.pad(right, false);
    while queue.len() > 0 {
        for r in adj[queue.pop()] {
            met[r] = true;
            let back = partner[r];
            if back != -1 && !reached[back] {
                reached[back] = true;
                queue.push(back);
            }
        }
    }
    let pairs = [];
    let cover_left = [];
    for u in 0..left {
        if mate[u] != -1 {
            pairs.push([u, mate[u]]);
        }
        if !reached[u] {
            cover_left.push(u);
        }
    }
    let cover_right = [];
    for r in 0..right {
        if met[r] {
            cover_right.push(r);
        }
    }
    #{
        size: size,
        pairs: pairs,
        cover_left: cover_left,
        cover_right: cover_right,
        edge_checks: edge_checks,
        searches: searches,
    }
}

// Whether `list` holds ascending numbers below `most`.
fn ascending(list, most) {
    let last = -1;
    for x in list {
        if x <= last || x >= most {
            return false;
        }
        last = x;
    }
    true
}

// Independent of `run`: the pairs are edges and share no vertex, and the cover touches every edge with
// as many vertices as there are pairs. Each pair needs a vertex of its own in any cover, so no matching
// is larger. The searches take the left vertices in order, a path has an odd number of edges and adds
// one pair, and a search examines each edge at most once and at least the ones its path is made of.
fn check(input, output) {
    let pairs = output.pairs;
    let a = output.cover_left;
    let b = output.cover_right;
    if output.size != pairs.len() || a.len() + b.len() != pairs.len() || !ascending(a, input.left)
        || !ascending(b, input.right) || !ascending(pairs.map(|p| p[0]), input.left) {
        return false;
    }
    let taken = [];
    for p in pairs {
        if taken.contains(p[1]) || !input.edges.contains(p) {
            return false;
        }
        taken.push(p[1]);
    }
    for e in input.edges {
        if !a.contains(e[0]) && !b.contains(e[1]) {
            return false;
        }
    }
    if output.searches.len() != input.left {
        return false;
    }
    let size = 0;
    let examined = 0;
    let u = 0;
    for s in output.searches {
        if s.path != 0 {
            size += 1;
        }
        if s.left != u || s.size != size || s.path < 0 || (s.path != 0 && s.path % 2 == 0)
            || s.path > 2 * size
            || s.examined < (s.path + 1) / 2 || s.examined > input.edges.len() {
            return false;
        }
        examined += s.examined;
        u += 1;
    }
    size == output.size && examined == output.edge_checks
}
