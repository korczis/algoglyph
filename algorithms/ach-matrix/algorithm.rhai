//! # Analysis of competing hypotheses
//!
//! Rank rival hypotheses by the weighted evidence that contradicts each: every cell rates one item
//! of evidence against one hypothesis, a cell rated inconsistent counts against its hypothesis,
//! and the hypothesis with the least against it leads.
//!
//! `cells[e][h]` is −2 (II, very inconsistent), −1 (I), 0 (N, neutral), 1 (C) or 2 (CC, very
//! consistent), and `weights[e]` the item's credibility and relevance. An I adds the weight to the
//! hypothesis's `inconsistency`, an II twice the weight, and N, C and CC add nothing, so evidence
//! that fits is never counted in favour. Weights go in steps of 0.5, which keeps every score exact
//! and a tie a tie.
//!
//! Hypotheses are numbered from 0 in column order. `ranking` lists them from least to most
//! contradicted, equal scores in column order; `place` is 1 plus the number of hypotheses strictly
//! less contradicted, so tied hypotheses share a place, and `least_contradicted` lists all that
//! share the first. `lead` is the runner-up's score minus the leader's. `diagnosticity` is each
//! item's highest rating minus its lowest: an item at 0 rates every hypothesis alike, cannot tell
//! them apart, and is counted in `rated_alike`. Row r of `running` holds the scores over the first
//! r items. `steps` has one row per item: its diagnosticity, and who leads after it and by how much,
//! the first of equal leaders.

fn example() {
    // the plate's case at its default seed and settings; it was built on hypothesis 2
    #{
        weights: [0.5, 1, 1.5, 0.5, 1, 1.5, 1, 1.5, 1.5, 0.5, 1.5, 0.5],
        cells: [
            [0, 1, 0, -1],
            [1, 1, 2, -1],
            [-1, 0, -1, -1],
            [-2, -1, 1, 0],
            [-1, -2, 0, 0],
            [1, -2, 0, -1],
            [-1, 1, 2, -1],
            [-2, -1, 0, 1],
            [-1, 1, 2, 1],
            [1, -1, 2, -1],
            [1, 1, 1, 1],
            [1, 1, 1, 0],
        ],
    }
}

fn meta() {
    #{
        entry: "ach-matrix",
        params: #{
            weights: #{ max_items: 100, help: "one weight per item of evidence, credibility × relevance: 0.5 to 100 in steps of 0.5" },
            cells: #{ max_items: 100, help: "one row per item of evidence, one rating per hypothesis (2 to 12): −2 II, −1 I, 0 N, 1 C, 2 CC" },
        },
        examples: #{
            // every item fits every hypothesis alike: nothing is ranked, all share first place
            all_alike: #{ weights: [1, 1.5, 0.5], cells: [[1, 1, 1], [0, 0, 0], [1, 1, 1]] },
            // hypothesis 1 has the most evidence in favour and is still the most contradicted
            fit_is_not_counted: #{ weights: [1, 1, 1, 1], cells: [[0, 2, 0], [0, 2, 0], [0, 2, -1], [0, -2, 0]] },
        },
    }
}

fn run(input) {
    let cells = input.cells;
    let n = cells.len();
    if n < 1 {
        throw "the matrix has at least one item of evidence";
    }
    if input.weights.len() != n {
        throw "there is one weight for each row of cells";
    }
    // weights in half units, so every sum below is an integer
    let halves = [];
    for w in input.weights {
        let d = w * 2.0;
        if d < 1.0 || d > 200.0 || d != d.floor() {
            throw "a weight is 0.5 to 100 in steps of 0.5";
        }
        halves.push(d.to_int());
    }
    let k = cells[0].len();
    if k < 2 || k > 12 {
        throw "the matrix compares 2 to 12 hypotheses";
    }
    let score = [];
    score.pad(k, 0);
    let running = [in_units(score)];
    let diagnosticity = [];
    let alike = 0;
    let steps = [];
    for e in 0..n {
        let row = cells[e];
        if row.len() != k {
            throw "every item of evidence rates every hypothesis";
        }
        let low = 2;
        let high = -2;
        for h in 0..k {
            let r = row[h];
            if type_of(r) != "i64" || r < -2 || r > 2 {
                throw "a rating is an integer from -2 (II) to 2 (CC)";
            }
            if r < 0 {
                score[h] -= r * halves[e];
            }
            if r < low { low = r; }
            if r > high { high = r; }
        }
        running.push(in_units(score));
        diagnosticity.push(high - low);
        if high == low {
            alike += 1;
        }
        let leader = 0;
        for h in 1..k {
            if score[h] < score[leader] { leader = h; }
        }
        let gap = -1;
        for h in 0..k {
            let behind = score[h] - score[leader];
            if h != leader && (gap < 0 || behind < gap) { gap = behind; }
        }
        steps.push(#{ item: e, diagnosticity: high - low, leader: leader, lead: gap / 2.0 });
    }
    // insertion sort, stable: equal scores keep their column order
    let ranking = [];
    for h in 0..k {
        let at = ranking.len();
        while at > 0 && score[ranking[at - 1]] > score[h] {
            at -= 1;
        }
        ranking.insert(at, h);
    }
    let place = [];
    place.pad(k, 1);
    let first = [];
    for i in 0..k {
        let h = ranking[i];
        if i > 0 {
            let g = ranking[i - 1];
            place[h] = if score[g] == score[h] { place[g] } else { i + 1 };
        }
        if place[h] == 1 {
            first.push(h);
        }
    }
    #{
        items: n,
        hypotheses: k,
        inconsistency: in_units(score),
        ranking: ranking,
        place: place,
        least_contradicted: first,
        lead: (score[ranking[1]] - score[ranking[0]]) / 2.0,
        diagnosticity: diagnosticity,
        rated_alike: alike,
        running: running,
        steps: steps,
    }
}

// Scores held in half units, in units of weight.
fn in_units(halves) {
    let out = [];
    for s in halves {
        out.push(s / 2.0);
    }
    out
}

// Independent of `run`: each hypothesis's score is rebuilt from its own column of the raw matrix,
// as the weight rated I plus twice the weight rated II; nothing is sorted, for a hypothesis's
// position in the ranking is the number of hypotheses that beat it in a pairwise comparison
// (a lower score, or an equal one in an earlier column) and its place 1 plus the number with a
// lower score; the lead is the least difference any rival has to the leader; an item is alike when
// no two neighbouring ratings differ, and its diagnosticity is the largest difference of a pair;
// and each running row differs from the one before by that item's own share. The steps are then read
// off the running rows: the least score of a row, where it first stands, and the next above it.
fn check(input, output) {
    let cells = input.cells;
    let weights = input.weights;
    let n = cells.len();
    let k = cells[0].len();
    if output.items != n || output.hypotheses != k || output.inconsistency.len() != k
        || output.ranking.len() != k || output.place.len() != k
        || output.diagnosticity.len() != n || output.running.len() != n + 1 {
        return false;
    }
    let score = [];
    for h in 0..k {
        let rated_i = 0.0;
        let rated_ii = 0.0;
        for e in 0..n {
            switch cells[e][h] {
                -1 => rated_i += weights[e],
                -2 => rated_ii += weights[e],
            }
        }
        score.push(rated_i + 2.0 * rated_ii);
        if output.inconsistency[h] != score[h] {
            return false;
        }
    }
    let leaders = [];
    for h in 0..k {
        let below = 0;
        let before = 0;
        for j in 0..k {
            if score[j] < score[h] {
                below += 1;
            }
            if score[j] < score[h] || (score[j] == score[h] && j < h) {
                before += 1;
            }
        }
        if output.ranking[before] != h || output.place[h] != below + 1 {
            return false;
        }
        if below == 0 {
            leaders.push(h);
        }
    }
    if output.least_contradicted != leaders {
        return false;
    }
    let attained = false;
    for j in 0..k {
        if j != leaders[0] {
            let gap = score[j] - score[leaders[0]];
            if gap < output.lead {
                return false;
            }
            if gap == output.lead {
                attained = true;
            }
        }
    }
    if !attained {
        return false;
    }
    let alike = 0;
    for e in 0..n {
        let same = true;
        let widest = 0;
        for h in 0..k {
            if h > 0 && cells[e][h] != cells[e][h - 1] {
                same = false;
            }
            for j in 0..k {
                let d = cells[e][h] - cells[e][j];
                if d > widest {
                    widest = d;
                }
            }
        }
        if same {
            alike += 1;
        }
        if output.diagnosticity[e] != widest {
            return false;
        }
    }
    if output.rated_alike != alike {
        return false;
    }
    for r in 0..=n {
        if output.running[r].len() != k {
            return false;
        }
        for h in 0..k {
            let share = 0.0;
            if r > 0 && cells[r - 1][h] < 0 {
                share = -cells[r - 1][h] * weights[r - 1];
            }
            let earlier = if r > 0 { output.running[r - 1][h] } else { 0.0 };
            if output.running[r][h] != earlier + share {
                return false;
            }
        }
    }
    if output.steps.len() != n {
        return false;
    }
    for e in 0..n {
        // one type for the sort, which refuses a row that mixes 0 with 0.0
        let row = output.running[e + 1].map(|score| score * 1.0);
        let sorted = row;
        sorted.sort();
        let want = #{
            item: e,
            diagnosticity: output.diagnosticity[e],
            leader: row.index_of(sorted[0]),
            lead: sorted[1] - sorted[0],
        };
        if output.steps[e] != want {
            return false;
        }
    }
    true
}
