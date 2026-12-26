//! The waves of a dependency graph, by Kahn's algorithm: what can be done at once, round by round.
//!
//! [`waves`] is the kernel of `algorithms/kahn-waves`, with the same answer as its Rhai. [`order_by`]
//! takes one vertex at a time instead, always the best-ranked of those nothing holds back. An edge
//! `(u, v)` says that `v` depends on `u`. A cycle stops neither: the vertices on one or behind one
//! are left, and named.

use crate::components::EdgeOutOfRange;
use std::cmp::Reverse;
use std::collections::BinaryHeap;

/// What can be done in parallel, wave by wave.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Waves {
    /// Each vertex's wave: the number of edges on the longest chain of dependencies that ends at
    /// it. `None` for a vertex on a directed cycle or behind one.
    pub wave: Vec<Option<usize>>,
    /// The vertices of each wave, in increasing order.
    pub waves: Vec<Vec<usize>>,
    /// The vertices never freed, in increasing order.
    pub left: Vec<usize>,
}

/// One order that respects every dependency, and what no order can hold.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Order {
    /// The vertices that can be done, each after everything it depends on.
    pub order: Vec<usize>,
    /// The vertices on a directed cycle or behind one, best-ranked first.
    pub left: Vec<usize>,
}

/// For each vertex what depends on it, and on how many edges it waits.
type Links = (Vec<Vec<usize>>, Vec<usize>);

fn links(vertices: usize, edges: &[(usize, usize)]) -> Result<Links, EdgeOutOfRange> {
    let mut ahead = vec![Vec::new(); vertices];
    let mut waits = vec![0; vertices];
    for (i, &(u, v)) in edges.iter().enumerate() {
        if u >= vertices || v >= vertices {
            return Err(EdgeOutOfRange(i));
        }
        ahead[u].push(v);
        waits[v] += 1;
    }
    Ok((ahead, waits))
}

/// The waves of the graph on `0..vertices` with these dependencies; repeated edges are allowed.
/// Linear in vertices and edges, but for sorting each wave.
///
/// ```
/// use algoglyph_kernels::waves::waves;
/// let w = waves(5, &[(0, 2), (1, 2), (3, 4), (4, 3)]).unwrap();
/// assert_eq!(w.waves, [vec![0, 1], vec![2]]);
/// assert_eq!(w.left, [3, 4]);
/// ```
pub fn waves(vertices: usize, edges: &[(usize, usize)]) -> Result<Waves, EdgeOutOfRange> {
    let (ahead, mut waits) = links(vertices, edges)?;
    let mut wave = vec![None; vertices];
    let mut waves: Vec<Vec<usize>> = Vec::new();
    let mut current: Vec<usize> = (0..vertices).filter(|&v| waits[v] == 0).collect();
    while !current.is_empty() {
        let mut next = Vec::new();
        for &u in &current {
            wave[u] = Some(waves.len());
            for &v in &ahead[u] {
                waits[v] -= 1;
                if waits[v] == 0 {
                    next.push(v);
                }
            }
        }
        next.sort_unstable();
        waves.push(std::mem::replace(&mut current, next));
    }
    let left = (0..vertices).filter(|&v| wave[v].is_none()).collect();
    Ok(Waves { wave, waves, left })
}

/// One vertex at a time, always the least by `rank`, then by number, of those nothing holds back.
///
/// ```
/// use algoglyph_kernels::waves::order_by;
/// // 2 is wanted most, but it waits for 1
/// let o = order_by(3, &[(1, 2)], |v| [1, 2, 0][v]).unwrap();
/// assert_eq!(o.order, [0, 1, 2]);
/// ```
pub fn order_by<K: Ord>(
    vertices: usize,
    edges: &[(usize, usize)],
    rank: impl Fn(usize) -> K,
) -> Result<Order, EdgeOutOfRange> {
    let (ahead, mut waits) = links(vertices, edges)?;
    let mut free: BinaryHeap<Reverse<(K, usize)>> = (0..vertices)
        .filter(|&v| waits[v] == 0)
        .map(|v| Reverse((rank(v), v)))
        .collect();
    let mut order = Vec::with_capacity(vertices);
    while let Some(Reverse((_, u))) = free.pop() {
        order.push(u);
        for &v in &ahead[u] {
            waits[v] -= 1;
            if waits[v] == 0 {
                free.push(Reverse((rank(v), v)));
            }
        }
    }
    // a vertex taken waits for nothing; one left still waits
    let mut left: Vec<usize> = (0..vertices).filter(|&v| waits[v] > 0).collect();
    left.sort_by_key(|&v| (rank(v), v));
    Ok(Order { order, left })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The longest chain ending at each vertex by relaxing every edge again and again: still
    /// growing after as many rounds as there are vertices means a cycle leads to it.
    fn longest(n: usize, edges: &[(usize, usize)]) -> Vec<Option<usize>> {
        let mut d = vec![0usize; n];
        for _ in 0..=2 * n {
            for &(u, v) in edges {
                d[v] = d[v].max(d[u] + 1);
            }
        }
        d.into_iter().map(|x| (x < n).then_some(x)).collect()
    }

    fn agrees(n: usize, edges: &[(usize, usize)]) {
        let w = waves(n, edges).unwrap();
        assert_eq!(w.wave, longest(n, edges), "{edges:?}");
        for (k, members) in w.waves.iter().enumerate() {
            assert!(!members.is_empty() && members.is_sorted());
            assert!(members.iter().all(|&v| w.wave[v] == Some(k)));
        }
        let taken: usize = w.waves.iter().map(Vec::len).sum();
        assert_eq!(taken + w.left.len(), n);
        assert!(w.left.iter().all(|&v| w.wave[v].is_none()));

        // the order: by falling number, each vertex after what it waits for, the first free one each time
        let o = order_by(n, edges, Reverse).unwrap();
        let mut left = o.left.clone();
        left.reverse();
        assert_eq!(left, w.left);
        for (i, &v) in o.order.iter().enumerate() {
            let free = |x: usize| {
                edges.iter().all(|&(a, b)| b != x || o.order[..i].contains(&a))
            };
            assert!(free(v), "{edges:?}: {v} waits");
            let better = (v + 1..n).find(|&x| !o.order[..i].contains(&x) && free(x));
            assert_eq!(better, None, "{edges:?}: {better:?} was free before {v}");
        }
    }

    #[test]
    fn it_is_the_longest_chain_on_every_graph_of_three_vertices() {
        let pairs: Vec<_> = (0..3).flat_map(|u| (0..3).map(move |v| (u, v))).collect();
        for mask in 0..512u32 {
            let edges: Vec<_> =
                (0..9).filter(|i| mask & (1 << i) != 0).map(|i| pairs[i]).collect();
            agrees(3, &edges);
        }
    }

    #[test]
    fn it_is_the_longest_chain_on_scattered_graphs() {
        // a fixed multiplicative sequence, so a failure repeats
        let mut x = 7u64;
        let mut draw = |n: usize| {
            x = x * 48271 % 2_147_483_647;
            usize::try_from(x).unwrap() % n
        };
        for round in 0..200 {
            let n = 2 + draw(14);
            let edges: Vec<_> = (0..draw(2 * n))
                .map(|_| (draw(n), draw(n)))
                .map(|(a, b)| if round % 2 == 0 { (a.min(b), a.max(b) + usize::from(a == b)) } else { (a, b) })
                .filter(|&(_, b)| b < n)
                .collect();
            agrees(n, &edges);
        }
    }

    #[test]
    fn an_edge_past_the_vertices_is_named_and_no_vertices_give_no_waves() {
        assert_eq!(waves(2, &[(0, 1), (0, 2)]), Err(EdgeOutOfRange(1)));
        assert_eq!(order_by(2, &[(2, 0)], |v| v), Err(EdgeOutOfRange(0)));
        assert!(waves(0, &[]).unwrap().waves.is_empty());
    }
}
