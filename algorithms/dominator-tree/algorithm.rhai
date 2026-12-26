//! # Dominator tree (Lengauer–Tarjan)
//!
//! In a directed graph with a root, a vertex d dominates a vertex w when every path from the root
//! to w passes d. Of the vertices that dominate w and are not w itself, one is dominated by all the
//! others: the immediate dominator, idom(w). The edges idom(w) → w form a tree, the dominator tree.
//!
//! Lengauer and Tarjan find it in three passes. A depth-first search from the root numbers the
//! vertices it reaches in the order it enters them. Then, from the last number down, each vertex w
//! gets its semidominator: the least-numbered vertex v from which a path reaches w through vertices
//! numbered above w only. A forest of the vertices already passed answers "the least semidominator
//! on the tree path up to here" (eval, here `lowest`), compressing its paths as it goes. Each vertex waits in its
//! semidominator's bucket; when its DFS parent is linked, the bucket is emptied, and a vertex whose
//! path minimum has its own semidominator gets that as its immediate dominator, the others a
//! provisional one. A last pass in increasing number corrects the provisional ones.
//!
//! The search starts at `root` and follows each vertex's edges in the order they are listed. Each
//! row of `events` is one step: a vertex numbered by the search (`visit`), a semidominator found
//! (`semi`, from the last number down) and an immediate dominator fixed (`idom`, in increasing
//! number). A vertex the root does not reach has no number, no semidominator and no dominator:
//! -1 in every list. The root has none either.

fn example() {
    #{
        vertices: 13,
        root: 0,
        edges: [
            [0, 1], [0, 2], [0, 3], [1, 4], [2, 1], [2, 4], [2, 5], [3, 6], [3, 7], [4, 12],
            [5, 8], [6, 9], [7, 9], [7, 10], [8, 5], [8, 11], [9, 11], [10, 9], [11, 0], [11, 9],
            [12, 8],
        ],
    }
}

fn meta() {
    #{
        entry: "dominator-tree",
        params: #{
            vertices: #{ min: 1, max: 200, help: "the vertices are 0 to n − 1" },
            root: #{ min: 0, max: 199, help: "the vertex every path starts from" },
            edges: #{ max_items: 1000, help: "directed edges [from, to]" },
        },
    }
}

// The forest of eval and link: `ancestor` (-1 at a tree's root), `label` (the vertex of least
// semidominator number on the compressed path) and `semi` (a semidominator's DFS number), indexed
// by vertex; each function is called on it (`f.lowest(v)`) and changes it in place.
fn lowest(v) {
    if this.ancestor[v] == -1 {
        return v;
    }
    // compress the path from v up, the vertex nearest the tree's root first
    let path = [];
    let x = v;
    while this.ancestor[this.ancestor[x]] != -1 {
        path.push(x);
        x = this.ancestor[x];
    }
    let i = path.len();
    while i > 0 {
        i -= 1;
        let y = path[i];
        let a = this.ancestor[y];
        if this.semi[this.label[a]] < this.semi[this.label[y]] {
            this.label[y] = this.label[a];
        }
        this.ancestor[y] = this.ancestor[a];
    }
    this.label[v]
}

fn run(input) {
    let n = input.vertices;
    let root = input.root;
    if root < 0 || root >= n {
        throw "root is a vertex, 0 to vertices − 1";
    }
    let adj = [];
    let preds = [];
    for v in 0..n {
        adj.push([]);
        preds.push([]);
    }
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to] with both ends in 0 to vertices − 1";
        }
        adj[e[0]].push(e[1]);
        preds[e[1]].push(e[0]);
    }
    let events = [];

    // 1. the depth-first search: number each vertex as it is entered
    let number = [];
    number.pad(n, -1);
    let parent = [];
    parent.pad(n, -1);
    let order = [root];
    number[root] = 0;
    events.push(#{ event: "visit", vertex: root, number: 0, parent: -1 });
    let examined = 0;
    let stack = [[root, 0]];
    while stack.len() > 0 {
        let top = stack.len() - 1;
        let u = stack[top][0];
        let k = stack[top][1];
        if k < adj[u].len() {
            stack[top][1] = k + 1;
            let w = adj[u][k];
            examined += 1;
            if number[w] == -1 {
                number[w] = order.len();
                parent[w] = u;
                order.push(w);
                events.push(#{ event: "visit", vertex: w, number: number[w], parent: u });
                stack.push([w, 0]);
            }
        } else {
            stack.pop();
        }
    }
    let reached = order.len();

    // 2. semidominators from the last number down, and the first answers from the buckets
    let f = #{ ancestor: [], label: [], semi: [] };
    f.ancestor.pad(n, -1);
    for v in 0..n {
        f.label.push(v);
        f.semi.push(number[v]);
    }
    let bucket = [];
    for v in 0..n {
        bucket.push([]);
    }
    let idom = [];
    idom.pad(n, -1);
    let i = reached - 1;
    while i > 0 {
        let w = order[i];
        for v in preds[w] {
            if number[v] != -1 {
                let u = f.lowest(v);
                if f.semi[u] < f.semi[w] {
                    f.semi[w] = f.semi[u];
                }
            }
        }
        events.push(#{ event: "semi", vertex: w, semi: order[f.semi[w]] });
        bucket[order[f.semi[w]]].push(w);
        let p = parent[w];
        f.ancestor[w] = p;
        for v in bucket[p] {
            let u = f.lowest(v);
            idom[v] = if f.semi[u] < f.semi[v] { u } else { p };
        }
        bucket[p] = [];
        i -= 1;
    }

    // 3. the provisional answers corrected, in increasing number
    let semi = [];
    semi.pad(n, -1);
    let depth = [];
    depth.pad(n, -1);
    depth[root] = 0;
    for i in 1..reached {
        let w = order[i];
        semi[w] = order[f.semi[w]];
        if idom[w] != semi[w] {
            idom[w] = idom[idom[w]];
        }
        depth[w] = depth[idom[w]] + 1;
        events.push(#{ event: "idom", vertex: w, idom: idom[w] });
    }
    #{
        vertices: n,
        edges: input.edges.len(),
        root: root,
        reachable: reached,
        edges_examined: examined,
        order: order,
        number: number,
        parent: parent,
        semi: semi,
        idom: idom,
        depth: depth,
        events: events,
    }
}

// The depth-first search is one when its numbers are a preorder of the parents' tree and no edge leads
// from a vertex to one numbered later outside its subtree: such an edge would have been followed. The
// semidominators are judged from the last number down by Lengauer and Tarjan's theorem: w's is the
// least-numbered of the vertices with an edge to w and of the semidominators, judged before, of the
// tree ancestors numbered above w of those vertices. No forest compresses the walk up: it stops at a
// vertex already passed for w. The order in which a vertex's edges are tried is not judged.
fn replays(input, output) {
    let n = input.vertices;
    let root = input.root;
    let order = output.order;
    let number = output.number;
    let parent = output.parent;
    let count = order.len();
    if output.vertices != n || output.root != root || output.edges != input.edges.len()
        || number.len() != n || parent.len() != n || output.semi.len() != n
        || output.idom.len() != n || output.depth.len() != n || order[0] != root {
        return false;
    }
    let numbered = 0;
    for v in 0..n {
        if number[v] != -1 {
            numbered += 1;
        } else if parent[v] != -1 || output.semi[v] != -1 || output.depth[v] != -1 {
            return false;
        }
    }
    let end = []; // the last number in each vertex's subtree
    end.pad(n, count - 1);
    let path = [];
    for i in 0..count {
        let v = order[i];
        if v < 0 || v >= n || number[v] != i {
            return false;
        }
        while path.len() > 0 && path[path.len() - 1] != parent[v] {
            end[path.pop()] = i - 1;
        }
        if (path.len() == 0) != (i == 0) {
            return false;
        }
        path.push(v);
    }
    let back = [];
    let entered = []; // an edge leads to the vertex from its parent
    for v in 0..n {
        back.push([]);
        entered.push(v == root || number[v] == -1);
    }
    let examined = 0;
    for e in input.edges {
        let u = e[0];
        let v = e[1];
        if number[u] == -1 {
            continue;
        }
        examined += 1;
        back[v].push(u);
        if number[v] > end[u] {
            return false;
        }
        if parent[v] == u {
            entered[v] = true;
        }
    }
    if entered.contains(false) || numbered != count || examined != output.edges_examined
        || parent[root] != -1 || output.semi[root] != -1 || output.depth[root] != 0
        || output.events.len() != 3 * count - 2 {
        return false;
    }
    let climbed = []; // the last w whose walk passed the vertex
    climbed.pad(n, -1);
    let i = count;
    while i > 0 {
        i -= 1;
        let w = order[i];
        let e = output.events[i];
        if e.event != "visit" || e.vertex != w || e.number != i || e.parent != parent[w] {
            return false;
        }
        if i == 0 {
            continue;
        }
        let least = i;
        for v in back[w] {
            least = min(least, number[v]);
            let u = v;
            while number[u] > i && climbed[u] != w {
                climbed[u] = w;
                least = min(least, number[output.semi[u]]);
                u = parent[u];
            }
        }
        if output.semi[w] != order[least] || output.depth[w] != output.depth[output.idom[w]] + 1 {
            return false;
        }
        let s = output.events[2 * count - 1 - i];
        let d = output.events[2 * count - 2 + i];
        if s.event != "semi" || s.vertex != w || s.semi != output.semi[w] || d.event != "idom"
            || d.vertex != w || d.idom != output.idom[w] {
            return false;
        }
    }
    true
}

// Independent of `run`: d dominates w exactly when w cannot be reached once d is taken out. Each
// reported idom(w) must be such a vertex, every vertex that is one must dominate idom(w) too, and a
// vertex the root does not reach must have none. `replays` judges the search, the semidominators and
// the steps.
fn check(input, output) {
    let n = input.vertices;
    let adj = [];
    for v in 0..n {
        adj.push([]);
    }
    for e in input.edges {
        adj[e[0]].push(e[1]);
    }
    // reached[d][w]: w is reached from the root with d taken out; the last row takes nothing out
    let reached = [];
    for d in 0..=n {
        let seen = [];
        seen.pad(n, false);
        if d != input.root {
            seen[input.root] = true;
            let todo = [input.root];
            while todo.len() > 0 {
                let u = todo.pop();
                for x in adj[u] {
                    if x != d && !seen[x] {
                        seen[x] = true;
                        todo.push(x);
                    }
                }
            }
        }
        reached.push(seen);
    }
    let all = reached[n];
    let count = 0;
    for w in 0..n {
        let d = output.idom[w];
        if all[w] {
            count += 1;
        }
        if w == input.root || !all[w] {
            if d != -1 {
                return false;
            }
            continue;
        }
        if d < 0 || d >= n || d == w || reached[d][w] {
            return false;
        }
    }
    for x in 0..n {
        let kept = reached[x];
        for w in 0..n {
            // x strictly dominates w, so it must be idom(w) or dominate it
            if !kept[w] && all[w] && w != x && output.idom[w] != x && kept[output.idom[w]] {
                return false;
            }
        }
    }
    output.reachable == count && output.order.len() == count && replays(input, output)
}
