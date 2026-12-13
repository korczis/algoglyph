//! Best-first search on a [`Digraph`]: Dijkstra, and A* with an estimate. Both run the same
//! loop and are measured by the one definition of an expansion (the catalogue's metric
//! `expansions`, the same rule as `processed` in `algoglyph.pathfinding.compare`):
//!
//! - the queue is a binary heap with lazy deletion: a vertex is pushed again whenever its cost
//!   so far improves; equal priorities pop in push order (first pushed, first popped);
//! - an expansion is an accepted pop, a vertex not expanded before, whose outgoing edges are then
//!   relaxed in input order; a pop of a vertex already expanded is stale, skipped and counted
//!   apart; the start and the goal count;
//! - the search stops when it expands the goal or the queue is empty; a path's cost is the sum
//!   of the edges it returns, and no path is `cost: null`, never 0.
use std::cmp::{Ordering, Reverse};
use std::collections::BinaryHeap;

use super::digraph::Digraph;

/// A run: the path as vertex indices, its cost, and the counts.
#[derive(Clone, Debug, PartialEq)]
pub struct Run {
    pub path: Vec<usize>,
    pub cost: Option<f64>,
    pub expansions: u32,
    pub stale_skipped: u32,
    pub pushed: u32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
struct Key(f64);

impl Eq for Key {}

impl PartialOrd for Key {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for Key {
    fn cmp(&self, other: &Self) -> Ordering {
        self.0.total_cmp(&other.0)
    }
}

/// Search from `start` to `goal`; `h` estimates the cost left from a vertex (0 for Dijkstra).
/// The caller has checked the preconditions: finite, non-negative costs, and an `h` that never
/// overestimates.
pub fn search(g: &Digraph, start: usize, goal: usize, h: &dyn Fn(usize) -> f64) -> Run {
    let n = g.vertices.len();
    let adj = g.adjacency();
    let mut dist = vec![f64::INFINITY; n];
    let mut via = vec![usize::MAX; n];
    let mut done = vec![false; n];
    let mut heap: BinaryHeap<Reverse<(Key, u32, usize)>> = BinaryHeap::new();
    let (mut pushed, mut expansions, mut stale) = (0u32, 0u32, 0u32);
    dist[start] = 0.0;
    heap.push(Reverse((Key(h(start)), pushed, start)));
    pushed += 1;
    let mut found = false;
    while let Some(Reverse((_, _, v))) = heap.pop() {
        if done[v] {
            stale += 1;
            continue;
        }
        done[v] = true;
        expansions += 1;
        if v == goal {
            found = true;
            break;
        }
        for &k in &adj[v] {
            let e = &g.edges[k];
            let w = g.index(&e.to).expect("an edge's ends are vertices");
            let d = dist[v] + e.cost;
            if !done[w] && d < dist[w] {
                dist[w] = d;
                via[w] = k;
                heap.push(Reverse((Key(d + h(w)), pushed, w)));
                pushed += 1;
            }
        }
    }
    let (path, cost) = if found {
        let mut path = vec![goal];
        let mut cost_edges = Vec::new();
        while *path.last().expect("not empty") != start {
            let k = via[*path.last().expect("not empty")];
            cost_edges.push(g.edges[k].cost);
            path.push(g.index(&g.edges[k].from).expect("a vertex"));
        }
        path.reverse();
        // the cost counted from the path it returns, from the start outwards
        let cost = cost_edges.iter().rev().fold(0.0, |a, c| a + c);
        (path, Some(cost))
    } else {
        (Vec::new(), None)
    };
    Run {
        path,
        cost,
        expansions,
        stale_skipped: stale,
        pushed,
    }
}

/// The Euclidean distance to `goal`, when every vertex has a position.
pub fn euclidean(g: &Digraph, goal: usize) -> impl Fn(usize) -> f64 + '_ {
    let c = g
        .coordinates
        .as_ref()
        .expect("euclidean needs coordinates (fact has_coordinates)");
    move |v| (c[v][0] - c[goal][0]).hypot(c[v][1] - c[goal][1])
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workflow::digraph::{EdgeIn, TypedGraph};

    fn graph(rows: &str) -> Digraph {
        Digraph::from_csv(&format!("from,to,cost\n{rows}")).unwrap()
    }

    #[test]
    fn start_equals_goal_costs_nothing_and_expands_one() {
        let g = graph("A,B,1\n");
        let r = search(&g, 0, 0, &|_| 0.0);
        assert_eq!(
            (r.path, r.cost, r.expansions, r.pushed),
            (vec![0], Some(0.0), 1, 1)
        );
    }

    #[test]
    fn no_path_is_null_never_zero() {
        let g = graph("A,B,1\nC,A,1\n");
        let r = search(&g, 0, 2, &|_| 0.0);
        assert_eq!((r.path.len(), r.cost, r.expansions), (0, None, 2));
    }

    #[test]
    fn a_stale_entry_is_skipped_and_counted_apart() {
        // B is pushed at 5 by A, then improved to 2 through C: its first entry pops stale
        let g = graph("A,B,5\nA,C,1\nC,B,1\nB,D,10\n");
        let r = search(&g, 0, 3, &|_| 0.0);
        assert_eq!(r.cost, Some(12.0));
        assert_eq!((r.expansions, r.stale_skipped, r.pushed), (4, 1, 5));
    }

    #[test]
    fn a_parallel_edge_takes_the_cheaper_one() {
        let g = graph("A,B,3\nA,B,1\n");
        assert_eq!(search(&g, 0, 1, &|_| 0.0).cost, Some(1.0));
    }

    #[test]
    fn euclidean_expands_fewer_on_a_line_with_a_detour() {
        let t = TypedGraph {
            edges: [
                ("S", "M", 1.0),
                ("M", "G", 1.0),
                ("S", "X", 1.0),
                ("X", "Y", 1.0),
            ]
            .iter()
            .map(|(a, b, c)| EdgeIn {
                from: a.to_string(),
                to: b.to_string(),
                cost: *c,
            })
            .collect(),
            coordinates: [
                ("S", [0.0, 0.0]),
                ("M", [1.0, 0.0]),
                ("G", [2.0, 0.0]),
                ("X", [-1.0, 0.0]),
                ("Y", [-1.0, 1.0]),
            ]
            .iter()
            .map(|(k, v)| (k.to_string(), *v))
            .collect(),
        };
        let g = Digraph::from_typed(&t).unwrap();
        let goal = g.index("G").unwrap();
        let zero = search(&g, 0, goal, &|_| 0.0);
        let h = euclidean(&g, goal);
        let informed = search(&g, 0, goal, &h);
        assert_eq!((zero.cost, informed.cost), (Some(2.0), Some(2.0)));
        assert!(
            informed.expansions < zero.expansions,
            "{} < {}",
            informed.expansions,
            zero.expansions
        );
    }
}
