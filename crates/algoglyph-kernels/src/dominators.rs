//! The dominator tree of a flowgraph, by Lengauer and Tarjan's simple algorithm.
//!
//! A vertex `d` dominates `w` when every path from the root to `w` passes `d`; the immediate
//! dominator of `w` is the dominator of `w` other than `w` that every other one dominates. This is
//! the kernel of the package `algorithms/dominator-tree`: the same search (depth first from the
//! root, each vertex's edges in the order given), the same semidominators and the same answer as
//! its `algorithm.rhai`, so the package's oracle, cases and Lean model speak for both. No
//! recursion (a chain of a million vertices is fine), no dependency, no export. Meant for Grand
//! Finale (github.com/korczis/grand-finale, same author, MIT), which asks which outcomes every
//! route to an effect must pass.

/// What [`dominator_tree`] refuses.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DominatorError {
    /// The root is not one of the vertices.
    RootOutOfRange { root: usize, vertices: usize },
    /// An edge names a vertex that does not exist; `index` counts from 0.
    EdgeOutOfRange {
        index: usize,
        from: usize,
        to: usize,
        vertices: usize,
    },
}

impl std::fmt::Display for DominatorError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::RootOutOfRange { root, vertices } => write!(
                f,
                "root {root} is not a vertex: the vertices are 0 to {}",
                vertices.saturating_sub(1)
            ),
            Self::EdgeOutOfRange {
                index,
                from,
                to,
                vertices,
            } => {
                write!(
                    f,
                    "edge {} is [{from}, {to}]: both ends must be in 0 to {}",
                    index + 1,
                    vertices.saturating_sub(1)
                )
            }
        }
    }
}

impl std::error::Error for DominatorError {}

/// The dominator tree and what the search that found it saw. Every list is indexed by vertex;
/// `None` stands where the package writes -1: the root and a vertex the root does not reach.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DominatorTree {
    /// The vertices the search reached, in the order it entered them; `order[0]` is the root.
    pub order: Vec<usize>,
    /// Each vertex's position in `order`.
    pub number: Vec<Option<usize>>,
    /// The vertex the search entered each vertex from.
    pub parent: Vec<Option<usize>>,
    /// Each vertex's semidominator, as a vertex.
    pub semi: Vec<Option<usize>>,
    /// Each vertex's immediate dominator.
    pub idom: Vec<Option<usize>>,
    /// Each vertex's distance from the root along its immediate dominators.
    pub depth: Vec<Option<usize>>,
    /// The edges the search followed: every edge whose start the root reaches.
    pub edges_examined: usize,
}

impl DominatorTree {
    /// Whether `d` dominates `w`: `d` is `w` or lies on the chain of immediate dominators above it.
    /// A vertex the root does not reach is dominated by nothing.
    pub fn dominates(&self, d: usize, w: usize) -> bool {
        if self.number.get(w).copied().flatten().is_none() {
            return false;
        }
        let mut x = Some(w);
        while let Some(v) = x {
            if v == d {
                return true;
            }
            x = self.idom[v];
        }
        false
    }

    /// The dominators of `w` from the root down to `w` itself; empty when the root does not reach it.
    pub fn dominators(&self, w: usize) -> Vec<usize> {
        if self.number.get(w).copied().flatten().is_none() {
            return Vec::new();
        }
        let mut chain = vec![w];
        while let Some(d) = self.idom[*chain.last().expect("never empty")] {
            chain.push(d);
        }
        chain.reverse();
        chain
    }
}

const NONE: usize = usize::MAX;

/// The dominator tree of the graph on `vertices` vertices with the directed `edges`, from `root`.
/// Self-loops, repeated edges, cycles and vertices the root does not reach are all allowed.
pub fn dominator_tree(
    vertices: usize,
    root: usize,
    edges: &[(usize, usize)],
) -> Result<DominatorTree, DominatorError> {
    if root >= vertices {
        return Err(DominatorError::RootOutOfRange { root, vertices });
    }
    if let Some((index, &(from, to))) = edges
        .iter()
        .enumerate()
        .find(|(_, &(u, v))| u >= vertices || v >= vertices)
    {
        return Err(DominatorError::EdgeOutOfRange {
            index,
            from,
            to,
            vertices,
        });
    }
    let mut succ = vec![Vec::new(); vertices];
    for &(u, v) in edges {
        succ[u].push(v);
    }

    // the search: iterative, each vertex's edges in input order, numbered on entry
    let mut number = vec![NONE; vertices];
    let mut parent = vec![NONE; vertices];
    let mut order = Vec::new();
    let mut edges_examined = 0;
    number[root] = 0;
    order.push(root);
    let mut stack = vec![(root, 0usize)];
    while let Some(top) = stack.last_mut() {
        let (u, i) = *top;
        if i == succ[u].len() {
            stack.pop();
            continue;
        }
        top.1 += 1;
        edges_examined += 1;
        let v = succ[u][i];
        if number[v] == NONE {
            number[v] = order.len();
            parent[v] = u;
            order.push(v);
            stack.push((v, 0));
        }
    }

    let mut pred = vec![Vec::new(); vertices];
    for &(u, v) in edges {
        if number[u] != NONE {
            pred[v].push(u);
        }
    }

    // semidominators from the last number down, through a forest with path compression
    let mut semi: Vec<usize> = number.clone();
    let mut label: Vec<usize> = (0..vertices).collect();
    let mut ancestor = vec![NONE; vertices];
    let mut bucket = vec![Vec::new(); vertices];
    let mut idom = vec![NONE; vertices];
    let mut path = Vec::new();
    for k in (1..order.len()).rev() {
        let w = order[k];
        for &u in &pred[w] {
            let x = lowest(u, &mut ancestor, &mut label, &semi, &mut path);
            if semi[x] < semi[w] {
                semi[w] = semi[x];
            }
        }
        bucket[order[semi[w]]].push(w);
        let p = parent[w];
        ancestor[w] = p;
        for v in std::mem::take(&mut bucket[p]) {
            let u = lowest(v, &mut ancestor, &mut label, &semi, &mut path);
            idom[v] = if semi[u] < semi[v] { u } else { p };
        }
    }
    // the provisional answers corrected, in increasing number
    let mut depth = vec![NONE; vertices];
    depth[root] = 0;
    for &w in &order[1..] {
        if idom[w] != order[semi[w]] {
            idom[w] = idom[idom[w]];
        }
        depth[w] = depth[idom[w]] + 1;
    }

    let some = |v: usize| (v != NONE).then_some(v);
    let mut semi_vertex: Vec<Option<usize>> =
        semi.iter().map(|&s| some(s).map(|s| order[s])).collect();
    semi_vertex[root] = None;
    Ok(DominatorTree {
        number: number.iter().map(|&k| some(k)).collect(),
        parent: parent.iter().map(|&p| some(p)).collect(),
        semi: semi_vertex,
        idom: idom.iter().map(|&d| some(d)).collect(),
        depth: depth.iter().map(|&d| some(d)).collect(),
        order,
        edges_examined,
    })
}

/// Lengauer and Tarjan's `eval`: the vertex of least semidominator on the forest path from `v` up
/// to, not including, its tree's root; `v` itself at a root. Compresses the path, without recursion.
fn lowest(
    v: usize,
    ancestor: &mut [usize],
    label: &mut [usize],
    semi: &[usize],
    path: &mut Vec<usize>,
) -> usize {
    if ancestor[v] == NONE {
        return v;
    }
    let mut x = v;
    while ancestor[ancestor[x]] != NONE {
        path.push(x);
        x = ancestor[x];
    }
    while let Some(y) = path.pop() {
        let a = ancestor[y];
        if semi[label[a]] < semi[label[y]] {
            label[y] = label[a];
        }
        ancestor[y] = ancestor[a];
    }
    label[v]
}

#[cfg(test)]
mod tests {
    use super::*;

    const REF: [(usize, usize); 21] = [
        (0, 1),
        (0, 2),
        (0, 3),
        (1, 4),
        (2, 1),
        (2, 4),
        (2, 5),
        (3, 6),
        (3, 7),
        (4, 12),
        (5, 8),
        (6, 9),
        (7, 9),
        (7, 10),
        (8, 5),
        (8, 11),
        (9, 11),
        (10, 9),
        (11, 0),
        (11, 9),
        (12, 8),
    ];

    /// Whether the root reaches `w` with `gone` taken out: the definition, by search.
    fn reaches(n: usize, edges: &[(usize, usize)], root: usize, w: usize, gone: usize) -> bool {
        if root == gone {
            return false;
        }
        let mut seen = vec![false; n];
        seen[root] = true;
        let mut todo = vec![root];
        while let Some(u) = todo.pop() {
            for &(a, b) in edges {
                if a == u && b != gone && !seen[b] {
                    seen[b] = true;
                    todo.push(b);
                }
            }
        }
        seen[w]
    }

    /// The immediate dominators by taking each vertex out: the strict dominator with the most strict dominators.
    fn by_removal(n: usize, edges: &[(usize, usize)], root: usize) -> Vec<Option<usize>> {
        let strict: Vec<Vec<usize>> = (0..n)
            .map(|w| {
                if w == root || !reaches(n, edges, root, w, usize::MAX) {
                    return Vec::new();
                }
                (0..n)
                    .filter(|&d| d != w && !reaches(n, edges, root, w, d))
                    .collect()
            })
            .collect();
        (0..n)
            .map(|w| strict[w].iter().copied().max_by_key(|&d| strict[d].len()))
            .collect()
    }

    #[test]
    fn the_reference_graph_has_the_packages_tree() {
        let t = dominator_tree(13, 0, &REF).unwrap();
        let idom: Vec<i64> = t.idom.iter().map(|d| d.map_or(-1, |d| d as i64)).collect();
        assert_eq!(idom, [-1, 0, 0, 0, 0, 0, 3, 3, 0, 0, 7, 0, 4]);
        assert_eq!(t.order, [0, 1, 4, 12, 8, 5, 11, 9, 2, 3, 6, 7, 10]);
        assert_eq!(t.edges_examined, 21);
        assert_eq!(t.dominators(10), [0, 3, 7, 10]);
        assert!(t.dominates(3, 10) && t.dominates(10, 10) && !t.dominates(2, 10));
        assert_eq!(t.depth[10], Some(3));
    }

    #[test]
    fn agrees_with_taking_vertices_out_on_seeded_graphs() {
        let mut x: u32 = 1;
        let mut next = |m: usize| {
            x = x.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (x >> 8) as usize % m
        };
        for _ in 0..400 {
            let n = 1 + next(12);
            let edges: Vec<(usize, usize)> =
                (0..next(3 * n + 1)).map(|_| (next(n), next(n))).collect();
            let root = next(n);
            let t = dominator_tree(n, root, &edges).unwrap();
            assert_eq!(t.idom, by_removal(n, &edges, root), "{n} {root} {edges:?}");
            for w in 0..n {
                assert_eq!(
                    t.number[w].is_some(),
                    reaches(n, &edges, root, w, usize::MAX)
                );
                if let (Some(s), Some(k)) = (t.semi[w], t.number[w]) {
                    assert!(
                        t.number[s].unwrap() < k,
                        "a semidominator is numbered below its vertex"
                    );
                    assert!(
                        t.dominates(t.idom[w].unwrap(), s),
                        "the immediate dominator dominates the semidominator"
                    );
                }
            }
        }
    }

    #[test]
    fn the_root_and_what_it_does_not_reach_have_no_dominator() {
        let t = dominator_tree(4, 2, &[(2, 0), (0, 2), (1, 3)]).unwrap();
        assert_eq!(t.idom, [Some(2), None, None, None]);
        assert_eq!(t.depth, [Some(1), None, Some(0), None]);
        assert_eq!((t.order.len(), t.edges_examined), (2, 2));
        assert!(t.dominators(3).is_empty() && !t.dominates(3, 3));
        let one = dominator_tree(1, 0, &[(0, 0), (0, 0)]).unwrap();
        assert_eq!(
            (one.idom, one.semi, one.edges_examined),
            (vec![None], vec![None], 2)
        );
    }

    #[test]
    fn a_semidominator_is_corrected_where_a_path_climbs_above_it() {
        let t = dominator_tree(
            6,
            0,
            &[(0, 1), (1, 2), (2, 3), (0, 4), (4, 3), (3, 5), (1, 5)],
        )
        .unwrap();
        assert_eq!((t.semi[5], t.idom[5]), (Some(1), Some(0)));
    }

    #[test]
    fn a_long_chain_needs_no_recursion() {
        let n = 200_000;
        let mut edges: Vec<(usize, usize)> = (1..n).map(|v| (v - 1, v)).collect();
        edges.push((n - 1, 0));
        edges.push((0, n - 1));
        let t = dominator_tree(n, 0, &edges).unwrap();
        assert_eq!(
            (t.idom[1], t.idom[n - 2], t.idom[n - 1]),
            (Some(0), Some(n - 3), Some(0))
        );
        assert_eq!(t.depth[n - 2], Some(n - 2));
    }

    #[test]
    fn refuses_a_root_or_an_edge_outside_the_graph() {
        assert_eq!(
            dominator_tree(2, 2, &[]),
            Err(DominatorError::RootOutOfRange {
                root: 2,
                vertices: 2
            })
        );
        let e = dominator_tree(2, 0, &[(0, 1), (1, 2)]).unwrap_err();
        assert_eq!(
            e,
            DominatorError::EdgeOutOfRange {
                index: 1,
                from: 1,
                to: 2,
                vertices: 2
            }
        );
        assert_eq!(
            e.to_string(),
            "edge 2 is [1, 2]: both ends must be in 0 to 1"
        );
        assert_eq!(
            dominator_tree(0, 0, &[]).unwrap_err().to_string(),
            "root 0 is not a vertex: the vertices are 0 to 0"
        );
    }
}
