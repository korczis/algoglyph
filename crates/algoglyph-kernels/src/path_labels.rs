//! The paths from a source to every vertex of a directed graph, counted by the labels they pass.
//!
//! Each edge carries a label, a set of up to eight flags (a `u8`); a path's labels are the union
//! of its edges' labels. For every vertex the answer is a list of `(labels, paths)`: how many
//! paths from the source arrive having passed exactly those flags. This is the kernel of the
//! package `algorithms/dag-path-labels`: the same search (depth first from the source, each
//! vertex's edges in the order given), the same carrying in the reverse of its finishing order,
//! the same cap at 2^53 − 1 and the same answer as its `algorithm.rhai`, so the package's oracle,
//! cases and Lean model speak for both. A cycle the source reaches has infinitely many paths: it is
//! named instead. No recursion, no dependency, no export. Meant for Grand Finale
//! (github.com/korczis/grand-finale, same author, MIT), whose validator asks whether every route
//! to an effect passes a waiting period and a quorum and none passes an unknown outcome.

/// Where a count stops: the largest whole number a JavaScript reader is sure to keep exactly.
pub const CAP: u64 = (1 << 53) - 1;

/// What [`path_labels`] refuses.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PathLabelError {
    /// The source is not one of the vertices.
    SourceOutOfRange { source: usize, vertices: usize },
    /// An edge names a vertex that does not exist; `index` counts from 0.
    EdgeOutOfRange {
        index: usize,
        from: usize,
        to: usize,
        vertices: usize,
    },
}

impl std::fmt::Display for PathLabelError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::SourceOutOfRange { source, vertices } => write!(
                f,
                "source {source} is not a vertex: the vertices are 0 to {}",
                vertices.saturating_sub(1)
            ),
            Self::EdgeOutOfRange {
                index,
                from,
                to,
                vertices,
            } => write!(
                f,
                "edge {} is [{from}, {to}]: both ends must be in 0 to {}",
                index + 1,
                vertices.saturating_sub(1)
            ),
        }
    }
}

impl std::error::Error for PathLabelError {}

/// The paths by labels and what the run that found them saw. `paths` and `total` are indexed by
/// vertex; a vertex the source does not reach, and every vertex when a cycle is reached, has an
/// empty list and a total of 0.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PathLabels {
    /// The vertices the source reaches in topological order, `order[0]` the source; empty when a
    /// cycle is reached.
    pub order: Vec<usize>,
    /// A cycle the source reaches, its vertices in edge order; empty when there is none.
    pub cycle: Vec<usize>,
    /// For each vertex, `(labels, paths)` in increasing labels, every count above 0.
    pub paths: Vec<Vec<(u8, u64)>>,
    /// For each vertex, its number of paths whatever their labels, capped at [`CAP`].
    pub total: Vec<u64>,
    /// Whether some vertex has more than [`CAP`] paths with one union of labels.
    pub saturated: bool,
    /// The edges the search followed: every edge whose start the source reaches, up to a cycle.
    pub edges_examined: usize,
    /// The entries carried: for each edge out of a reached vertex, one per union at its tail.
    pub carried: usize,
}

impl PathLabels {
    /// Whether no cycle is reached, so that every count is the number of paths.
    pub fn acyclic(&self) -> bool {
        self.cycle.is_empty()
    }

    /// Whether the source reaches `v` (false whenever a cycle is reached).
    pub fn reaches(&self, v: usize) -> bool {
        self.paths.get(v).is_some_and(|p| !p.is_empty())
    }

    /// Whether every path to `v` passes all the flags of `mask` (vacuously true where none arrives).
    pub fn every_path_has(&self, v: usize, mask: u8) -> bool {
        self.paths
            .get(v)
            .is_none_or(|p| p.iter().all(|&(f, _)| f & mask == mask))
    }

    /// Whether no path to `v` passes any flag of `mask`.
    pub fn no_path_has(&self, v: usize, mask: u8) -> bool {
        self.paths
            .get(v)
            .is_none_or(|p| p.iter().all(|&(f, _)| f & mask == 0))
    }
}

/// The paths from `source` to every vertex of the graph on `vertices` vertices with the directed
/// `edges` `(from, to, label)`, counted by the union of the labels they pass. Self-loops, repeated
/// edges, cycles and vertices the source does not reach are all allowed.
pub fn path_labels(
    vertices: usize,
    source: usize,
    edges: &[(usize, usize, u8)],
) -> Result<PathLabels, PathLabelError> {
    if source >= vertices {
        return Err(PathLabelError::SourceOutOfRange { source, vertices });
    }
    if let Some((index, &(from, to, _))) = edges
        .iter()
        .enumerate()
        .find(|(_, &(u, v, _))| u >= vertices || v >= vertices)
    {
        return Err(PathLabelError::EdgeOutOfRange {
            index,
            from,
            to,
            vertices,
        });
    }
    let mut out = vec![Vec::new(); vertices];
    for (k, &(u, _, _)) in edges.iter().enumerate() {
        out[u].push(k);
    }

    // 1. the vertices the source reaches, in topological order, or a cycle
    const NEW: u8 = 0;
    const ON_PATH: u8 = 1;
    const DONE: u8 = 2;
    let mut state = vec![NEW; vertices];
    let mut finished = Vec::new();
    let mut cycle = Vec::new();
    let mut edges_examined = 0;
    state[source] = ON_PATH;
    let mut stack = vec![(source, 0usize)];
    while let Some(&(u, i)) = stack.last() {
        if !cycle.is_empty() {
            break;
        }
        if i < out[u].len() {
            stack.last_mut().expect("the stack is not empty").1 = i + 1;
            let w = edges[out[u][i]].1;
            edges_examined += 1;
            if state[w] == NEW {
                state[w] = ON_PATH;
                stack.push((w, 0));
            } else if state[w] == ON_PATH {
                let from = stack
                    .iter()
                    .position(|&(x, _)| x == w)
                    .expect("w is on the path");
                cycle = stack[from..].iter().map(|&(x, _)| x).collect();
            }
        } else {
            stack.pop();
            state[u] = DONE;
            finished.push(u);
        }
    }
    let order: Vec<usize> = if cycle.is_empty() {
        finished.into_iter().rev().collect()
    } else {
        Vec::new()
    };

    // 2. each vertex's paths by labels, carried forward in that order
    let mut count: Vec<Vec<u64>> = vec![Vec::new(); vertices];
    let mut saturated = false;
    let mut carried = 0;
    if cycle.is_empty() {
        for &v in &order {
            count[v] = vec![0; 256];
        }
        count[source][0] = 1;
        for &u in &order {
            for &k in &out[u] {
                let (_, w, label) = edges[k];
                let from = count[u].clone();
                for (f, &c) in from.iter().enumerate() {
                    if c == 0 {
                        continue;
                    }
                    let g = f | label as usize;
                    let sum = count[w][g] + c;
                    count[w][g] = if sum > CAP {
                        saturated = true;
                        CAP
                    } else {
                        sum
                    };
                    carried += 1;
                }
            }
        }
    }
    let paths: Vec<Vec<(u8, u64)>> = count
        .iter()
        .map(|row| {
            row.iter()
                .enumerate()
                .filter(|&(_, &c)| c > 0)
                .map(|(f, &c)| (f as u8, c))
                .collect()
        })
        .collect();
    let total = paths
        .iter()
        .map(|p| p.iter().fold(0u64, |t, &(_, c)| (t + c).min(CAP)))
        .collect();
    Ok(PathLabels {
        order,
        cycle,
        paths,
        total,
        saturated,
        edges_examined,
        carried,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The package's reference request.
    const REF: [(usize, usize, u8); 12] = [
        (0, 1, 0),
        (1, 2, 0),
        (2, 3, 0),
        (2, 4, 1),
        (2, 8, 4),
        (3, 8, 0),
        (4, 5, 0),
        (4, 6, 0),
        (5, 6, 2),
        (6, 7, 0),
        (5, 8, 0),
        (8, 7, 0),
    ];

    /// Every path walked one by one: the definition, for small acyclic graphs.
    fn walked(n: usize, s: usize, edges: &[(usize, usize, u8)]) -> Vec<Vec<(u8, u64)>> {
        let mut by = vec![[0u64; 256]; n];
        let mut todo = vec![(s, 0u8)];
        while let Some((v, f)) = todo.pop() {
            by[v][f as usize] += 1;
            for &(a, b, l) in edges {
                if a == v {
                    todo.push((b, f | l));
                }
            }
        }
        by.iter()
            .map(|row| {
                row.iter()
                    .enumerate()
                    .filter(|&(_, &c)| c > 0)
                    .map(|(f, &c)| (f as u8, c))
                    .collect()
            })
            .collect()
    }

    #[test]
    fn the_reference_request_gives_the_package_s_answer() {
        let r = path_labels(9, 0, &REF).unwrap();
        assert!(r.acyclic());
        assert_eq!(r.paths[7], vec![(0, 1), (1, 2), (3, 1), (4, 1)]);
        assert_eq!(r.paths[8], vec![(0, 1), (1, 1), (4, 1)]);
        assert_eq!(r.total[7], 5);
        assert_eq!((r.order.len(), r.edges_examined), (9, 12));
        assert!(!r.every_path_has(7, 1) && !r.no_path_has(7, 4) && r.every_path_has(6, 1));
    }

    #[test]
    fn agrees_with_every_path_walked_on_random_dags() {
        let mut seed: u64 = 11;
        let mut next = |k: usize| {
            seed = seed
                .wrapping_mul(6364136223846793005)
                .wrapping_add(1442695040888963407);
            (seed >> 33) as usize % k
        };
        for _ in 0..500 {
            let n = 1 + next(10);
            let mut edges = Vec::new();
            for _ in 0..next(3 * n + 1) {
                let (a, b) = (next(n), next(n));
                if a < b {
                    let label = if next(3) == 0 { 1u8 << next(4) } else { 0 };
                    edges.push((a, b, label));
                }
            }
            let s = next(n);
            let r = path_labels(n, s, &edges).unwrap();
            assert!(r.acyclic());
            assert_eq!(r.paths, walked(n, s, &edges), "{n} {s} {edges:?}");
            assert!(!r.saturated);
            for v in 0..n {
                assert_eq!(r.reaches(v), r.order.contains(&v));
                assert_eq!(r.total[v], r.paths[v].iter().map(|&(_, c)| c).sum::<u64>());
            }
        }
    }

    #[test]
    fn a_reached_cycle_is_named_and_an_unreached_one_changes_nothing() {
        let r = path_labels(4, 0, &[(0, 1, 0), (1, 2, 0), (2, 1, 4), (2, 3, 0)]).unwrap();
        assert_eq!((r.acyclic(), r.cycle.clone()), (false, vec![1, 2]));
        assert!(r.order.is_empty() && r.paths.iter().all(Vec::is_empty) && !r.reaches(0));
        let r = path_labels(5, 0, &[(0, 1, 0), (1, 2, 1), (3, 4, 0), (4, 3, 0)]).unwrap();
        assert!(r.acyclic());
        assert_eq!(r.paths[2], vec![(1, 1)]);
        assert!(r.paths[3].is_empty() && r.every_path_has(3, 0xff) && r.no_path_has(3, 0xff));
        let r = path_labels(1, 0, &[(0, 0, 0)]).unwrap();
        assert_eq!(r.cycle, vec![0]);
    }

    #[test]
    fn counts_stop_at_the_cap_and_say_so() {
        let n = 57;
        let edges: Vec<_> = (0..n - 1)
            .flat_map(|v| [(v, v + 1, 0u8), (v, v + 1, 1u8)])
            .collect();
        let r = path_labels(n, 0, &edges).unwrap();
        assert!(r.saturated);
        assert_eq!(r.paths[n - 1], vec![(0, 1), (1, CAP)]);
        assert_eq!(r.total[n - 1], CAP);
        // 2^53 − 1 paths exactly is not more than the cap
        let r = path_labels(54, 0, &edges[..2 * 53]).unwrap();
        assert_eq!(
            (r.saturated, r.paths[53].clone()),
            (false, vec![(0, 1), (1, CAP)])
        );
    }

    #[test]
    fn repeated_edges_are_different_paths_and_labels_join() {
        let r = path_labels(3, 0, &[(0, 1, 0), (0, 1, 1), (1, 2, 2)]).unwrap();
        assert_eq!(r.paths[2], vec![(2, 1), (3, 1)]);
        assert_eq!(r.carried, 1 + 1 + 2);
        let r = path_labels(4, 0, &[(0, 1, 1), (1, 2, 1), (2, 3, 2), (0, 3, 3)]).unwrap();
        assert_eq!(r.paths[3], vec![(3, 2)]);
    }

    #[test]
    fn refuses_a_source_or_an_edge_outside_the_graph() {
        assert_eq!(
            path_labels(2, 2, &[]),
            Err(PathLabelError::SourceOutOfRange {
                source: 2,
                vertices: 2
            })
        );
        let e = path_labels(2, 0, &[(0, 1, 0), (1, 2, 0)]).unwrap_err();
        assert_eq!(
            e.to_string(),
            "edge 2 is [1, 2]: both ends must be in 0 to 1"
        );
        assert_eq!(
            path_labels(0, 0, &[]).unwrap_err().to_string(),
            "source 0 is not a vertex: the vertices are 0 to 0"
        );
    }
}
