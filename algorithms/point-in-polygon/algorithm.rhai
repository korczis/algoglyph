//! # Point in polygon
//!
//! Whether each query point lies inside a polygon, by the parity of the crossings of a horizontal
//! ray from the point to the right: odd is inside.
//!
//! The polygon is its vertices `[x, y]` in order, closed back to the first, on integer
//! coordinates. An edge counts when one end is strictly above the ray and the other on or below
//! it, so a vertex on the ray is counted once, not twice, and a horizontal edge never; whether the
//! crossing lies right of the point is one orientation test. `inside` is the answer for each
//! point and `crossings` its count; a point on the boundary gets whatever this rule gives it.
//! `edges_examined` is m per point for m edges, and `orientation_tests` one per spanning edge.
//! `steps` has one row per point: the edges at its height, how many of them lie right of it, and
//! the answer.

fn example() {
    #{
        polygon: [[0, 0], [8, 0], [8, 6], [6, 6], [6, 2], [2, 2], [2, 6], [0, 6]],
        points: [[1, 3], [4, 4], [7, 5], [4, 1], [9, 2], [-1, 2], [4, 2]],
    }
}

fn meta() {
    #{
        entry: "point-in-polygon",
        params: #{
            polygon: #{
                max_items: 400,
                help: "the vertices [x, y] in order, integers of at most 100 000 000 in size",
            },
            points: #{
                max_items: 1000,
                help: "the query points [x, y], integers of at most 100 000 000 in size",
            },
        },
        views: [
            #{ kind: "readouts", keys: ["count_inside", "edges_examined", "orientation_tests"] },
            #{ kind: "chart", key: "crossings" },
        ],
    }
}

fn orient(a, b, c) {
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}

fn points_of(list, least, what) {
    if list.len() < least {
        throw `at least ${least} ${what}`;
    }
    for p in list {
        if type_of(p) != "array" || p.len() != 2 {
            throw "a point is [x, y]";
        }
        for v in p {
            if type_of(v) != "i64" || v > 100_000_000 || v < -100_000_000 {
                throw "a coordinate is an integer of at most 100 000 000 in size";
            }
        }
    }
    list
}

fn run(input) {
    let poly = points_of(input.polygon, 3, "polygon vertices");
    let pts = points_of(input.points, 1, "query point");
    let m = poly.len();
    let inside = [];
    let crossings = [];
    let examined = 0;
    let tests = 0;
    let count_inside = 0;
    let steps = [];
    for p in pts {
        let before = tests;
        let odd = false;
        let hits = 0;
        let j = m - 1;
        for i in 0..m {
            examined += 1;
            let a = poly[j];
            let b = poly[i];
            j = i;
            let up = a[1] <= p[1] && b[1] > p[1];
            let down = b[1] <= p[1] && a[1] > p[1];
            if !up && !down {
                continue;
            }
            let o = orient(a, b, p);
            tests += 1;
            if (up && o > 0) || (down && o < 0) {
                odd = !odd;
                hits += 1;
            }
        }
        inside.push(odd);
        crossings.push(hits);
        steps.push(#{ x: p[0], y: p[1], spanning: tests - before, crossings: hits, outcome: if odd { "inside" } else { "outside" } });
        if odd {
            count_inside += 1;
        }
    }
    #{
        inside: inside,
        crossings: crossings,
        count_inside: count_inside,
        edges_examined: examined,
        orientation_tests: tests,
        steps: steps,
    }
}

// Independent of `run`: a vertical ray, upward. For a closed polygon the parity of the crossings
// of any ray from a point off the boundary is the same, so each point not on the boundary must
// get the answer an upward ray gives, an edge counting when one end is strictly right of the point
// and the other on or left of it (half-open again) and the crossing lies above. A point on an edge
// (orientation zero within the edge's box) is left out of that comparison: the two rays may
// disagree there. Each count's parity is its answer, and the totals are the tallies; an orientation
// test is due for each edge whose ends lie on two sides of a point's height.
fn check(input, output) {
    let poly = input.polygon;
    let pts = input.points;
    let m = poly.len();
    let q = pts.len();
    if output.inside.len() != q || output.crossings.len() != q || output.edges_examined != m * q || output.steps.len() != q {
        return false;
    }
    let tally = 0;
    let spanning = 0;
    for k in 0..q {
        let p = pts[k];
        let odd = output.inside[k];
        if (output.crossings[k] % 2 == 1) != odd {
            return false;
        }
        if odd {
            tally += 1;
        }
        let boundary = false;
        let earlier = spanning;
        let above = 0;
        let j = m - 1;
        for i in 0..m {
            let a = poly[j];
            let b = poly[i];
            j = i;
            if (a[1] > p[1]) != (b[1] > p[1]) {
                spanning += 1;
            }
            let o = orient(a, b, p);
            let lo_x = if a[0] < b[0] { a[0] } else { b[0] };
            let hi_x = if a[0] < b[0] { b[0] } else { a[0] };
            let lo_y = if a[1] < b[1] { a[1] } else { b[1] };
            let hi_y = if a[1] < b[1] { b[1] } else { a[1] };
            if o == 0 && lo_x <= p[0] && p[0] <= hi_x && lo_y <= p[1] && p[1] <= hi_y {
                boundary = true;
            }
            let rightward = a[0] <= p[0] && b[0] > p[0];
            let leftward = b[0] <= p[0] && a[0] > p[0];
            if (rightward && o < 0) || (leftward && o > 0) {
                above += 1;
            }
        }
        if !boundary && (above % 2 == 1) != odd {
            return false;
        }
        let told = #{ x: p[0], y: p[1], spanning: spanning - earlier, crossings: output.crossings[k], outcome: if odd { "inside" } else { "outside" } };
        if output.steps[k] != told {
            return false;
        }
    }
    tally == output.count_inside && spanning == output.orientation_tests
}
