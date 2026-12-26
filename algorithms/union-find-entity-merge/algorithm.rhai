//! # Merging duplicates with union-find
//!
//! Resolve noisy records to entities: take the candidate pairs from the most similar down, call a
//! pair at or above the threshold a match, and let each match unite the clusters of its two
//! records.
//!
//! `pairs` lists the two records of each candidate and `similarity` how alike they are, in the
//! same order; equally similar pairs are taken in the order they are listed. The clusters are kept
//! by weighted quick-union with path compression: the smaller cluster joins the larger, and on a
//! tie the second record's joins the first's. `comp` names each record's cluster by the record at
//! its root, `resolved` counts the clusters, `matches` the pairs at or above the threshold, and
//! `merges` lists the matches that united two clusters, by their place in `pairs`, in the order
//! they were taken; any other match lay inside one cluster already. `entities` says which entity
//! each record truly belongs to. Of the record pairs, `together` were placed in one cluster,
//! `alike` truly share an entity and `both` do both: `precision` is both / together and `recall`
//! both / alike, each 1 when it would divide by zero. `steps` tells what became of each pair, in the
//! order they were taken, and how many clusters were left after it.

fn example() {
    // the plate's 14 noisy records at its default seed and threshold
    #{
        entities: [0, 1, 2, 3, 4, 0, 0, 0, 2, 0, 3, 4, 0, 2],
        pairs: [
            [0, 5], [0, 6], [0, 7], [0, 9], [0, 12], [2, 8], [2, 13], [3, 10], [4, 11], [5, 6],
            [5, 7], [5, 9], [5, 12], [6, 7], [6, 9], [6, 12], [7, 9], [7, 12], [8, 13], [9, 12],
        ],
        similarity: [
            0.55, 0.55, 0.5, 0.75, 0.5, 1.0, 0.27, 0.38, 0.67, 1.0,
            0.31, 0.43, 0.21, 0.31, 0.43, 0.21, 0.4, 0.38, 0.27, 0.4,
        ],
        threshold: 0.45,
    }
}

fn meta() {
    #{
        entry: "union-find-entity-merge",
        params: #{
            entities: #{ max_items: 200, help: "the true entity of each record; the records are 0 to n − 1" },
            pairs: #{ max_items: 4000, help: "candidate pairs [record, record]" },
            similarity: #{ max_items: 4000, help: "how alike the two records of each pair are, from 0 to 1" },
            threshold: #{ min: 0.0, max: 1.0, step: 0.01, help: "a pair at least this similar is a match" },
        },
        examples: #{
            // 0 and 1 are one entity, 2 another; 1 resembles both, so a low threshold chains all three
            chained: #{
                entities: [0, 0, 1],
                pairs: [[0, 1], [1, 2], [0, 2]],
                similarity: [0.9, 0.5, 0.1],
                threshold: 0.45,
            },
        },
    }
}

// Whether pair i of similarity x is taken before pair j of similarity y: the more similar first,
// then the earlier listed. (Given the two numbers, as a list argument is copied at each call.)
fn before(x, i, y, j) {
    x > y || (x == y && i < j)
}

fn run(input) {
    let n = input.entities.len();
    let pairs = input.pairs;
    let similarity = input.similarity;
    let th = input.threshold;
    if n < 1 {
        throw "there is at least one record";
    }
    if similarity.len() != pairs.len() {
        throw "every pair has one similarity";
    }
    for p in pairs {
        if p.len() != 2 || p[0] < 0 || p[0] >= n || p[1] < 0 || p[1] >= n || p[0] == p[1] {
            throw "a pair is [record, record], two different records from 0 to n − 1";
        }
    }
    for x in similarity {
        if x < 0 || x > 1 {
            throw "a similarity is from 0 to 1";
        }
    }
    let order = [];
    for i in 0..pairs.len() {
        order.push([similarity[i], i]);
    }
    order.sort(|p, q| if p[1] == q[1] { 0 } else if before(p[0], p[1], q[0], q[1]) { -1 } else { 1 });

    let parent = [];
    let size = [];
    for v in 0..n {
        parent.push(v);
        size.push(1);
    }
    let scans = 0;
    let matches = 0;
    let merges = [];
    let steps = [];
    for taken in order {
        let i = taken[1];
        scans += 1;
        steps.push(#{ pair: i, first: pairs[i][0], second: pairs[i][1], outcome: "below", clusters: n - merges.len() });
        if similarity[i] < th {
            continue;
        }
        matches += 1;
        let ends = [];
        for k in 0..2 {
            let r = pairs[i][k];
            while parent[r] != r {
                r = parent[r];
            }
            // path compression: every record walked past now points at the root
            let v = pairs[i][k];
            while parent[v] != r {
                let up = parent[v];
                parent[v] = r;
                v = up;
            }
            ends.push(r);
        }
        let a = ends[0];
        let b = ends[1];
        if a == b {
            steps[steps.len() - 1].outcome = "same cluster";
            continue;
        }
        if size[a] < size[b] {
            a = ends[1];
            b = ends[0];
        }
        parent[b] = a;
        size[a] += size[b];
        merges.push(i);
        steps[steps.len() - 1].outcome = "merged";
        steps[steps.len() - 1].clusters = n - merges.len();
    }
    let comp = [];
    for v in 0..n {
        let r = v;
        while parent[r] != r {
            r = parent[r];
        }
        comp.push(r);
    }
    let together = 0;
    let alike = 0;
    let both = 0;
    for a in 0..n {
        for b in (a + 1)..n {
            let same = comp[a] == comp[b];
            let truly = input.entities[a] == input.entities[b];
            if same {
                together += 1;
            }
            if truly {
                alike += 1;
            }
            if same && truly {
                both += 1;
            }
        }
    }
    #{
        comp: comp,
        resolved: n - merges.len(),
        merges: merges,
        steps: steps,
        matches: matches,
        scans: scans,
        together: together,
        alike: alike,
        both: both,
        precision: if together > 0 { both.to_float() / together.to_float() } else { 1.0 },
        recall: if alike > 0 { both.to_float() / alike.to_float() } else { 1.0 },
    }
}

// The pieces of the records joined by the listed pairs, by breadth-first search from each record
// not yet reached: `piece` numbers them from 0, and each record reached has the record it was
// reached from (`from`), the pair used (`via`) and its distance from the start (`depth`).
fn search(n, pairs, listed) {
    let near = [];
    for v in 0..n {
        near.push([]);
    }
    for i in listed {
        near[pairs[i][0]].push([pairs[i][1], i]);
        near[pairs[i][1]].push([pairs[i][0], i]);
    }
    let piece = [];
    piece.pad(n, -1);
    let from = piece;
    let via = piece;
    let depth = [];
    depth.pad(n, 0);
    let count = 0;
    for start in 0..n {
        if piece[start] >= 0 {
            continue;
        }
        piece[start] = count;
        let queue = [start];
        let head = 0;
        while head < queue.len() {
            let u = queue[head];
            head += 1;
            for step in near[u] {
                let v = step[0];
                if piece[v] < 0 {
                    piece[v] = count;
                    from[v] = u;
                    via[v] = step[1];
                    depth[v] = depth[u] + 1;
                    queue.push(v);
                }
            }
        }
        count += 1;
    }
    #{ piece: piece, from: from, via: via, depth: depth, count: count }
}

// Independent of `run`: graph search, with no union-find. The clusters are the connected pieces of
// the graph of matches, each named by one of its own records. The merges, taken in order, reach the
// same pieces with n − pieces pairs, so they form a forest; and every other match comes after all
// the merges on the path between its records, so it lay inside a cluster when it was taken. The
// record pairs are counted by the sizes of the pieces, the entities and their intersections.
fn check(input, output) {
    let n = input.entities.len();
    let pairs = input.pairs;
    let similarity = input.similarity;
    let comp = output.comp;
    let merges = output.merges;
    if comp.len() != n || output.scans != pairs.len() {
        return false;
    }
    let matched = [];
    for i in 0..pairs.len() {
        if similarity[i] >= input.threshold {
            matched.push(i);
        }
    }
    let whole = search(n, pairs, matched);
    if output.matches != matched.len() || output.resolved != whole.count {
        return false;
    }
    let name = [];
    name.pad(whole.count, -1);
    for v in 0..n {
        let p = whole.piece[v];
        if name[p] < 0 {
            name[p] = comp[v];
        }
        if comp[v] != name[p] || comp[v] < 0 || comp[v] >= n || whole.piece[comp[v]] != p {
            return false;
        }
    }
    if merges.len() != n - whole.count {
        return false;
    }
    let merging = [];
    merging.pad(pairs.len(), false);
    for k in 0..merges.len() {
        let i = merges[k];
        if i < 0 || i >= pairs.len() || similarity[i] < input.threshold {
            return false;
        }
        if k > 0 && !before(similarity[merges[k - 1]], merges[k - 1], similarity[i], i) {
            return false;
        }
        merging[i] = true;
    }
    let forest = search(n, pairs, merges);
    if forest.piece != whole.piece {
        return false;
    }
    for i in matched {
        if merging[i] {
            continue;
        }
        let u = pairs[i][0];
        let v = pairs[i][1];
        while u != v {
            if forest.depth[u] < forest.depth[v] {
                let w = u;
                u = v;
                v = w;
            }
            if !before(similarity[forest.via[u]], forest.via[u], similarity[i], i) {
                return false;
            }
            u = forest.from[u];
        }
    }
    // every pair is told once, in the order of similarity, with what the merges make of it
    if output.steps.len() != pairs.len() {
        return false;
    }
    let left = n;
    for k in 0..output.steps.len() {
        let s = output.steps[k];
        let i = s.pair;
        if k > 0 && !before(similarity[output.steps[k - 1].pair], output.steps[k - 1].pair, similarity[i], i) {
            return false;
        }
        let outcome = if merging[i] { "merged" } else if similarity[i] < input.threshold { "below" } else { "same cluster" };
        if merging[i] {
            left -= 1;
        }
        if s != #{ pair: i, first: pairs[i][0], second: pairs[i][1], outcome: outcome, clusters: left } {
            return false;
        }
    }
    let placed = #{};
    let truly = #{};
    let cell = #{};
    for v in 0..n {
        let p = `${whole.piece[v]}`;
        let t = `${input.entities[v]}`;
        let c = `${p}/${t}`;
        placed[p] = (placed[p] ?? 0) + 1;
        truly[t] = (truly[t] ?? 0) + 1;
        cell[c] = (cell[c] ?? 0) + 1;
    }
    let together = pairs_within(placed);
    let alike = pairs_within(truly);
    let both = pairs_within(cell);
    if output.together != together || output.alike != alike || output.both != both {
        return false;
    }
    let precision = if together == 0 { 1.0 } else { both.to_float() / together.to_float() };
    let recall = if alike == 0 { 1.0 } else { both.to_float() / alike.to_float() };
    output.precision == precision && output.recall == recall
}

// The pairs of records inside the groups of the given sizes: c(c − 1)/2 each.
fn pairs_within(sizes) {
    let total = 0;
    for c in sizes.values() {
        total += c * (c - 1) / 2;
    }
    total
}
