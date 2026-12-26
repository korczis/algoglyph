//! The strong components of a directed graph, by Tarjan's single depth-first search.
//!
//! The kernel of `algorithms/tarjan-scc`: the same search, numbering and answer as its Rhai. The
//! searches start from the vertices in increasing order and follow each vertex's edges in the order
//! they are given, so the same graph gives the same numbers. The path is a vector, not the call
//! stack, so a chain of a million vertices is no deeper than one.

/// The strong components of a graph, numbered in the order the search takes them off: no edge
/// leads into a component with a greater number.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StrongComponents {
    /// The number of each vertex's component.
    pub component: Vec<usize>,
    /// The vertices of each component, in increasing order.
    pub members: Vec<Vec<usize>>,
    /// The components that hold a directed cycle, in increasing order: those of two or more
    /// vertices, and single vertices with an edge to themselves.
    pub cyclic: Vec<usize>,
}

/// An edge whose end is not a vertex: its position in the list.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EdgeOutOfRange(pub usize);

impl std::fmt::Display for EdgeOutOfRange {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "edge {} has an end that is not a vertex", self.0 + 1)
    }
}

impl std::error::Error for EdgeOutOfRange {}

/// The strong components of the graph on `0..vertices` with these directed edges; self-loops and
/// repeated edges are allowed. Linear in vertices and edges.
///
/// ```
/// use algoglyph_kernels::components::strong_components;
/// let c = strong_components(4, &[(0, 1), (1, 0), (1, 2), (3, 3)]).unwrap();
/// assert_eq!(c.members, [vec![2], vec![0, 1], vec![3]]);
/// assert_eq!(c.cyclic, [1, 2]);
/// ```
pub fn strong_components(
    vertices: usize,
    edges: &[(usize, usize)],
) -> Result<StrongComponents, EdgeOutOfRange> {
    const NONE: usize = usize::MAX;
    let mut adjacent: Vec<Vec<usize>> = vec![Vec::new(); vertices];
    for (i, &(u, v)) in edges.iter().enumerate() {
        if u >= vertices || v >= vertices {
            return Err(EdgeOutOfRange(i));
        }
        adjacent[u].push(v);
    }
    let mut found = vec![NONE; vertices];
    let mut low = vec![NONE; vertices];
    let mut component = vec![NONE; vertices];
    let mut waiting: Vec<usize> = Vec::new();
    let mut path: Vec<(usize, usize)> = Vec::new();
    let (mut clock, mut count) = (0, 0);
    for start in 0..vertices {
        let mut next = (found[start] == NONE).then_some(start);
        loop {
            if let Some(v) = next.take() {
                found[v] = clock;
                low[v] = clock;
                clock += 1;
                waiting.push(v);
                path.push((v, 0));
            }
            let Some(&(u, k)) = path.last() else { break };
            if let Some(&w) = adjacent[u].get(k) {
                if let Some(top) = path.last_mut() {
                    top.1 += 1;
                }
                if found[w] == NONE {
                    next = Some(w);
                } else if component[w] == NONE {
                    low[u] = low[u].min(found[w]);
                }
                continue;
            }
            path.pop();
            if low[u] == found[u] {
                while let Some(w) = waiting.pop() {
                    component[w] = count;
                    if w == u {
                        break;
                    }
                }
                count += 1;
            }
            if let Some(&(parent, _)) = path.last() {
                low[parent] = low[parent].min(low[u]);
            }
        }
    }
    let mut members: Vec<Vec<usize>> = vec![Vec::new(); count];
    for (v, &c) in component.iter().enumerate() {
        members[c].push(v);
    }
    let mut holds: Vec<bool> = members.iter().map(|m| m.len() > 1).collect();
    for &(u, v) in edges {
        if u == v {
            holds[component[u]] = true;
        }
    }
    let cyclic = (0..count).filter(|&c| holds[c]).collect();
    Ok(StrongComponents {
        component,
        members,
        cyclic,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Who reaches whom, by Warshall's rounds: another method than the search.
    fn reach(n: usize, edges: &[(usize, usize)]) -> Vec<Vec<bool>> {
        let mut r = vec![vec![false; n]; n];
        for &(u, v) in edges {
            r[u][v] = true;
        }
        for k in 0..n {
            for i in 0..n {
                for j in 0..n {
                    r[i][j] |= r[i][k] && r[k][j];
                }
            }
        }
        r
    }

    fn agrees(n: usize, edges: &[(usize, usize)]) {
        let c = strong_components(n, edges).unwrap();
        let r = reach(n, edges);
        for u in 0..n {
            for v in 0..n {
                let mutual = u == v || (r[u][v] && r[v][u]);
                assert_eq!(
                    c.component[u] == c.component[v],
                    mutual,
                    "{edges:?} {u} {v}"
                );
            }
            assert_eq!(c.cyclic.contains(&c.component[u]), r[u][u], "{edges:?} {u}");
            assert!(c.members[c.component[u]].contains(&u));
        }
        assert!(edges.iter().all(|&(u, v)| c.component[v] <= c.component[u]));
        assert!(c.members.iter().all(|m| m.windows(2).all(|w| w[0] < w[1])));
        assert_eq!(c.members.iter().map(Vec::len).sum::<usize>(), n);
    }

    #[test]
    fn it_is_mutual_reachability_on_every_graph_of_three_vertices() {
        let pairs: Vec<(usize, usize)> = (0..9).map(|i| (i / 3, i % 3)).collect();
        for mask in 0..512u32 {
            let edges: Vec<_> = (0..9)
                .filter(|i| mask & (1 << i) != 0)
                .map(|i| pairs[i])
                .collect();
            agrees(3, &edges);
        }
    }

    #[test]
    fn it_is_mutual_reachability_on_scattered_graphs() {
        let mut x: u64 = 7;
        let mut draw = |below: usize| {
            x = x.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1);
            (x >> 33) as usize % below
        };
        for _ in 0..300 {
            let n = 1 + draw(14);
            let m = draw(2 * n + 1);
            let edges: Vec<_> = (0..m).map(|_| (draw(n), draw(n))).collect();
            agrees(n, &edges);
        }
    }

    #[test]
    fn a_long_chain_needs_no_deep_call_stack() {
        let n = 200_000;
        let mut edges: Vec<_> = (1..n).map(|v| (v - 1, v)).collect();
        assert_eq!(strong_components(n, &edges).unwrap().members.len(), n);
        edges.push((n - 1, 0));
        let whole = strong_components(n, &edges).unwrap();
        assert_eq!((whole.members.len(), whole.cyclic), (1, vec![0]));
    }

    #[test]
    fn an_edge_past_the_vertices_is_named() {
        let bad = strong_components(2, &[(0, 1), (2, 0)]).unwrap_err();
        assert_eq!(bad, EdgeOutOfRange(1));
        assert_eq!(bad.to_string(), "edge 2 has an end that is not a vertex");
        assert_eq!(strong_components(2, &[(0, 2)]), Err(EdgeOutOfRange(0)));
        assert_eq!(strong_components(0, &[]).unwrap().members.len(), 0);
    }
}
