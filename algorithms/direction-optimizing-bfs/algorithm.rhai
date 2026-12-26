//! # Direction-optimizing BFS
//!
//! How many links away from a source every vertex of a directed graph is, found level by level.
//! A level may be found from either side. Top-down, every link out of the frontier is followed, and
//! most of them end in vertices already seen once the frontier is large. Bottom-up, every vertex
//! not yet reached looks among the links into it for one from the frontier and stops at the first.
//!
//! Beamer, Asanović and Patterson choose the side before each level. Going down, the search turns
//! up when the frontier grows and the links out of it, times `alpha`, outnumber the links into the
//! vertices not yet reached. Going up, it turns down when the frontier shrinks and its size, times
//! `beta`, is below the number of vertices. The first level is always found top-down. An `alpha` of
//! 0 never turns up, which is the plain breadth-first search; 14 and 24 are the paper's values.
//! The distances are the same whichever side is chosen; a vertex may name another parent as near.
//!
//! The runtime stops a script at 200 million operations. A deep search that stays bottom-up beside
//! many links into vertices it cannot reach may meet that limit; with an `alpha` of 0 none does.
//!
//! `links[v]` lists the vertices v links to; a link may repeat or lead back to v. `distance` is the
//! fewest links from the source and `parent` the vertex a shortest path comes from, both -1 where
//! the source does not reach. `edges_examined` counts the links looked at, `top_down_edges` those a
//! plain search would have looked at. Each row of `events` is one step: a vertex reached (`reach`)
//! or a level finished (`level`), with the side it was found from and what that cost.

fn example() {
    #{
        links: [
            [1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4],
            [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11],
            [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14],
        ],
        source: 0,
        alpha: 14,
        beta: 24,
    }
}

fn meta() {
    #{
        entry: "direction-optimizing-bfs",
        params: #{
            links: #{ max_items: 4096, help: "for each vertex, the vertices it links to; 200000 links at most in all" },
            source: #{ min: 0, max: 4095, help: "the vertex distances are counted from" },
            alpha: #{ min: 0, max: 1000000, help: "how soon the search turns bottom-up; 0 never does" },
            beta: #{ min: 1, max: 1000000, help: "how late the search turns back top-down" },
        },
    }
}

fn run(input) {
    let links = input.links;
    let n = links.len();
    let source = input.source;
    if source < 0 || source >= n {
        throw "source is a vertex, 0 to one less than the number of lists";
    }
    // the same links the other way round: who links to v, in increasing order
    let into = [];
    for v in 0..n {
        into.push([]);
    }
    let total = 0;
    for u in 0..n {
        for v in links[u] {
            if v < 0 || v >= n {
                throw "a link leads to a vertex, 0 to one less than the number of lists";
            }
            into[v].push(u);
            total += 1;
        }
    }
    if total > 200000 {
        throw "at most 200000 links in all";
    }

    let distance = [];
    distance.pad(n, -1);
    let parent = [];
    parent.pad(n, -1);
    let events = [#{ event: "reach", vertex: source, distance: 0, parent: -1 }];
    distance[source] = 0;
    let frontier = [source];
    let before = 0;                          // the size of the frontier one level back
    let from_frontier = links[source].len(); // links out of the frontier
    let to_unseen = total - into[source].len(); // links into vertices not yet reached
    let down = true;
    let level = 0;
    let reachable = 1;
    let examined = 0;
    let plain = 0;
    let ups = 0;
    while frontier.len() > 0 {
        let size = frontier.len();
        if level > 0 {
            if down && size > before && from_frontier * input.alpha > to_unseen {
                down = false;
            } else if !down && size < before && size * input.beta < n {
                down = true;
            }
        }
        plain += from_frontier;
        let looked = 0;
        let next = [];
        if down {
            for u in frontier {
                for v in links[u] {
                    looked += 1;
                    if distance[v] == -1 {
                        distance[v] = level + 1;
                        parent[v] = u;
                        next.push(v);
                        events.push(#{ event: "reach", vertex: v, distance: level + 1, parent: u });
                    }
                }
            }
        } else {
            ups += 1;
            for v in 0..n {
                if distance[v] == -1 {
                    for u in into[v] {
                        looked += 1;
                        if distance[u] == level {
                            distance[v] = level + 1;
                            parent[v] = u;
                            next.push(v);
                            events.push(#{ event: "reach", vertex: v, distance: level + 1, parent: u });
                            break;
                        }
                    }
                }
            }
        }
        from_frontier = 0;
        for v in next {
            from_frontier += links[v].len();
            to_unseen -= into[v].len();
        }
        examined += looked;
        reachable += next.len();
        events.push(#{
            event: "level", level: level, direction: if down { "down" } else { "up" },
            frontier: size, examined: looked, found: next.len(),
        });
        before = size;
        frontier = next;
        level += 1;
    }
    #{
        vertices: n,
        edges: total,
        source: source,
        reachable: reachable,
        farthest: level - 1,
        edges_examined: examined,
        top_down_edges: plain,
        bottom_up_levels: ups,
        distance: distance,
        parent: parent,
        events: events,
    }
}

// The levels and the steps, from tallies over the distances alone. What a level cost follows from
// them: top-down, the links out of the level before; bottom-up, for each vertex found the links into
// it up to the first from that level, which is its parent, and for each not found all of them.
fn replays(input, output) {
    let links = input.links;
    let n = links.len();
    let d = output.distance;
    let p = output.parent;
    let levels = output.farthest + 1;
    if levels < 1 || levels > n {
        return false;
    }
    // of each level: its vertices, the links out of them and into them, and the links into them that
    // come no later than the first from the level before
    let size = [];
    size.pad(levels + 1, 0);
    let leave = size;
    let enter = size;
    let search = size;
    let total = 0;
    let plain = 0;
    for v in 0..n {
        total += links[v].len();
        if d[v] >= levels {
            return false;
        }
        if d[v] != -1 {
            size[d[v]] += 1;
            leave[d[v]] += links[v].len();
            plain += links[v].len();
        }
    }
    let turn = []; // the step that reached each vertex
    turn.pad(n, -1);
    for i in 0..output.events.len() {
        let e = output.events[i];
        if e.event == "reach" && e.vertex >= 0 && e.vertex < n {
            turn[e.vertex] = i;
        }
    }
    // of the vertices one level nearer that link to v, the least and the turn of the first reached
    let nearest = [];
    nearest.pad(n, -1);
    let soonest = nearest;
    for u in 0..n {
        let near = d[u] + 1;
        let now = turn[u];
        for v in links[u] {
            let k = d[v];
            if k > 0 {
                enter[k] += 1;
                if nearest[v] == -1 {
                    search[k] += 1;
                    if near == k {
                        nearest[v] = u;
                        soonest[v] = now;
                    }
                } else if near == k && now < soonest[v] {
                    soonest[v] = now;
                }
            } else if k == 0 {
                enter[0] += 1;
            }
        }
    }
    if output.vertices != n || output.source != input.source || output.edges != total
        || output.top_down_edges != plain || output.events.len() != output.reachable + levels {
        return false;
    }
    let e = output.events[0];
    if e.event != "reach" || e.vertex != input.source || e.distance != 0 || e.parent != -1 {
        return false;
    }
    let at = 1;
    let down = true;
    let ups = 0;
    let examined = 0;
    let unseen = total;
    for level in 0..levels {
        unseen -= enter[level];
        if level > 0 {
            if down {
                down = size[level] <= size[level - 1] || leave[level] * input.alpha <= unseen;
            } else {
                down = size[level] < size[level - 1] && size[level] * input.beta < n;
            }
        }
        let cost = leave[level];
        if !down {
            ups += 1;
            cost = search[level + 1] + unseen - enter[level + 1];
        }
        examined += cost;
        let last = -1;
        for i in 0..size[level + 1] {
            let e = output.events[at];
            let v = e.vertex;
            if e.event != "reach" || v < 0 || v >= n || turn[v] != at {
                return false;
            }
            if d[v] != level + 1 || e.distance != level + 1 || e.parent != p[v] {
                return false;
            }
            // down, in the order of the parents, each the first reached that links to the vertex; up, in
            // increasing order, the parent the least that does
            let key = if down { turn[p[v]] } else { v };
            if key < last || (if down { key != soonest[v] } else { p[v] != nearest[v] }) {
                return false;
            }
            last = key;
            at += 1;
        }
        let e = output.events[at];
        at += 1;
        if e.event != "level" || e.level != level || e.direction != (if down { "down" } else { "up" })
            || e.frontier != size[level] || e.examined != cost || e.found != size[level + 1] {
            return false;
        }
    }
    output.bottom_up_levels == ups && output.edges_examined == examined
}

// Independent of `run`: no search, only what each vertex and each link must satisfy. The source is
// at 0; a link leads at most one farther; and every other reached vertex names a parent one nearer
// that links to it. algorithm.lean proves that only the shortest distances satisfy all of it.
// `replays` then holds the sides, the counts and the steps to those distances.
fn check(input, output) {
    let links = input.links;
    let n = links.len();
    let d = output.distance;
    let p = output.parent;
    if d.len() != n || p.len() != n || d[input.source] != 0 || p[input.source] != -1 {
        return false;
    }
    let named = []; // named[v]: the parent v names does link to v
    named.pad(n, false);
    for u in 0..n {
        if d[u] == -1 {
            continue;
        }
        for v in links[u] {
            if d[v] == -1 || d[v] > d[u] + 1 {
                return false;
            }
            if p[v] == u && d[v] == d[u] + 1 {
                named[v] = true;
            }
        }
    }
    let count = 0;
    for v in 0..n {
        if d[v] != -1 {
            count += 1;
        }
        if v != input.source && ((d[v] == -1) != (p[v] == -1) || (d[v] != -1 && !named[v])) {
            return false;
        }
    }
    output.reachable == count && replays(input, output)
}
