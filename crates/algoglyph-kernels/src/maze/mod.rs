//! Perfect mazes on a rectangular grid, ported from github.com/korczis/maze-rs (MIT, the same
//! author): the binary tree, sidewinder, Aldous-Broder and Wilson generators, the distances of
//! every cell from a start and the route to a goal, and the maze as text, links and PNG.
//!
//! Every maze is a spanning tree of the grid: `cells - 1` passages, one route between any two
//! cells. x grows to the right and y downwards, as in maze-rs. The randomness is a seeded
//! SplitMix64, so one request gives one maze on every target.
//!
//! Wilson's generator is written anew: maze-rs looked a cell up in its unsorted path with a binary
//! search, so a loop was not always erased, and it left out the last link of each path.

#[cfg(target_arch = "wasm32")]
pub mod abi;
pub mod capability;
pub mod render;

use serde::{Deserialize, Serialize};

/// A passage to the cell on the right, in [`Maze::open`].
pub const EAST: u8 = 1;
/// A passage to the cell below.
pub const SOUTH: u8 = 2;

/// How the maze is carved.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "kebab-case")]
pub enum Algorithm {
    /// A random walk over the whole grid that opens a passage into every cell it enters first.
    AldousBroder,
    /// Every cell opens right or down, by a coin.
    Binary,
    /// Every row is cut into runs, and each run opens down from one random cell.
    Sidewinder,
    /// Loop-erased random walks, each from a cell outside the maze until it meets the maze.
    Wilson,
}

impl Algorithm {
    pub const ALL: [Algorithm; 4] = [
        Algorithm::AldousBroder,
        Algorithm::Binary,
        Algorithm::Sidewinder,
        Algorithm::Wilson,
    ];
}

/// SplitMix64 (Steele, Lea and Flood, 2014), with an unbiased draw below a bound.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// Uniform in `0..n` (Lemire's multiply-shift, rejecting the biased remainder); `n` ≥ 1.
    fn below(&mut self, n: u32) -> usize {
        let threshold = n.wrapping_neg() % n;
        loop {
            let m = (self.next() >> 32) * u64::from(n);
            if m as u32 >= threshold {
                return (m >> 32) as usize;
            }
        }
    }
}

/// A carved maze. A cell's index is `y * width + x`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Maze {
    pub width: usize,
    pub height: usize,
    /// Per cell, its passages right ([`EAST`]) and down ([`SOUTH`]).
    pub open: Vec<u8>,
    /// Every passage in the order it was opened, as two cell indices.
    pub carved: Vec<[u32; 2]>,
    /// Steps of the random walks (Aldous-Broder, Wilson); 0 for the generators that do not walk.
    pub walk_steps: u64,
}

impl Maze {
    /// Carve a maze of at least one cell.
    pub fn generate(width: usize, height: usize, algorithm: Algorithm, seed: u64) -> Maze {
        assert!(width > 0 && height > 0, "a maze has at least one cell");
        let n = width * height;
        let mut m = Maze {
            width,
            height,
            open: vec![0; n],
            carved: Vec::with_capacity(n - 1),
            walk_steps: 0,
        };
        let rng = &mut Rng(seed);
        match algorithm {
            Algorithm::AldousBroder => m.aldous_broder(rng),
            Algorithm::Binary => m.binary(rng),
            Algorithm::Sidewinder => m.sidewinder(rng),
            Algorithm::Wilson => m.wilson(rng),
        }
        m
    }

    pub fn cells(&self) -> usize {
        self.open.len()
    }

    fn link(&mut self, a: usize, b: usize) {
        self.open[a.min(b)] |= if a.abs_diff(b) == self.width {
            SOUTH
        } else {
            EAST
        };
        self.carved.push([a as u32, b as u32]);
    }

    /// The grid neighbours of a cell, left, right, up, down, and how many there are.
    fn around(&self, c: usize) -> ([usize; 4], usize) {
        let (x, y) = (c % self.width, c / self.width);
        let (mut out, mut n) = ([0; 4], 0);
        for (there, to) in [
            (x > 0, c.wrapping_sub(1)),
            (x + 1 < self.width, c + 1),
            (y > 0, c.wrapping_sub(self.width)),
            (y + 1 < self.height, c + self.width),
        ] {
            if there {
                out[n] = to;
                n += 1;
            }
        }
        (out, n)
    }

    /// One step of a random walk over the grid, walls or not.
    fn step(&mut self, c: usize, rng: &mut Rng) -> usize {
        self.walk_steps += 1;
        let (near, n) = self.around(c);
        near[rng.below(n as u32)]
    }

    /// The cells one passage away.
    pub fn linked(&self, c: usize) -> impl Iterator<Item = usize> + '_ {
        let (near, n) = self.around(c);
        near.into_iter()
            .take(n)
            .filter(move |&b| self.is_linked(c, b))
    }

    /// Whether two neighbouring cells share a passage.
    pub fn is_linked(&self, a: usize, b: usize) -> bool {
        let (lo, hi) = (a.min(b), a.max(b));
        // one cell to the right on the same row, or one row down
        (hi == lo + 1 && hi % self.width != 0 && self.open[lo] & EAST != 0)
            || (hi == lo + self.width && self.open[lo] & SOUTH != 0)
    }

    fn aldous_broder(&mut self, rng: &mut Rng) {
        let n = self.cells();
        let mut seen = vec![false; n];
        let mut at = rng.below(n as u32);
        seen[at] = true;
        let mut left = n - 1;
        while left > 0 {
            let to = self.step(at, rng);
            if !seen[to] {
                seen[to] = true;
                self.link(at, to);
                left -= 1;
            }
            at = to;
        }
    }

    fn binary(&mut self, rng: &mut Rng) {
        for c in 0..self.cells() {
            let right = c % self.width + 1 < self.width;
            let down = c / self.width + 1 < self.height;
            match (right, down) {
                (true, true) => {
                    let to = if rng.below(2) == 0 {
                        c + 1
                    } else {
                        c + self.width
                    };
                    self.link(c, to);
                }
                (true, false) => self.link(c, c + 1),
                (false, true) => self.link(c, c + self.width),
                (false, false) => {}
            }
        }
    }

    fn sidewinder(&mut self, rng: &mut Rng) {
        for y in 0..self.height {
            let last_row = y + 1 == self.height;
            let mut run = 0;
            for x in 0..self.width {
                let c = y * self.width + x;
                run += 1;
                let at_edge = x + 1 == self.width;
                if at_edge || (!last_row && rng.below(2) == 0) {
                    if !last_row {
                        let member = c - rng.below(run);
                        self.link(member, member + self.width);
                    }
                    run = 0;
                } else {
                    self.link(c, c + 1);
                }
            }
        }
    }

    fn wilson(&mut self, rng: &mut Rng) {
        let n = self.cells();
        // the cells outside the maze, and where each stands in that list
        let mut outside: Vec<usize> = (0..n).collect();
        let mut place: Vec<usize> = (0..n).collect();
        let mut inside = vec![false; n];
        let mut enter = |c: usize, outside: &mut Vec<usize>, inside: &mut Vec<bool>| {
            let at = place[c];
            outside.swap_remove(at);
            if let Some(&moved) = outside.get(at) {
                place[moved] = at;
            }
            inside[c] = true;
        };
        enter(rng.below(n as u32), &mut outside, &mut inside);
        // a walk remembers only its last way out of a cell, which is what erases its loops
        let mut exit = vec![0usize; n];
        while !outside.is_empty() {
            let start = outside[rng.below(outside.len() as u32)];
            let mut at = start;
            while !inside[at] {
                exit[at] = self.step(at, rng);
                at = exit[at];
            }
            at = start;
            while !inside[at] {
                enter(at, &mut outside, &mut inside);
                self.link(at, exit[at]);
                at = exit[at];
            }
        }
    }

    /// Steps from `start` to every cell. Every passage costs one, so Dijkstra's algorithm is a
    /// breadth-first flood, one frontier after another, as in maze-rs.
    pub fn distances(&self, start: usize) -> Vec<u32> {
        let mut dist = vec![u32::MAX; self.cells()];
        dist[start] = 0;
        let mut frontier = vec![start];
        while !frontier.is_empty() {
            let mut next = Vec::new();
            for c in frontier {
                for b in self.linked(c) {
                    if dist[b] == u32::MAX {
                        dist[b] = dist[c] + 1;
                        next.push(b);
                    }
                }
            }
            frontier = next;
        }
        dist
    }

    /// The route to `goal`, walked back downhill over the distances from its start.
    pub fn route(&self, dist: &[u32], goal: usize) -> Vec<usize> {
        let mut route = vec![goal];
        let mut at = goal;
        while let Some(b) = self.linked(at).find(|&b| dist[b] < dist[at]) {
            route.push(b);
            at = b;
        }
        route.reverse();
        route
    }

    /// Cells with exactly one passage.
    pub fn dead_ends(&self) -> usize {
        (0..self.cells())
            .filter(|&c| self.linked(c).count() == 1)
            .count()
    }
}

#[cfg(test)]
mod tests;
