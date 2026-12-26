//! # Signed margin to a geofence
//!
//! How far a position is inside a geofence, in metres, or how far outside (negative), and what
//! that says about the side it is on once the accuracy of the position is counted: inside,
//! outside or unknown.
//!
//! Positions are `[latitude, longitude]` in degrees times 10^7, integers. `geometry` is a list of
//! lists of them: a circle has one list holding its centre, a corridor one list holding its path,
//! a polygon its outline and then its holes. `size_m` is the circle's radius or the corridor's half
//! width, and 0 for a polygon.
//!
//! A circle uses the haversine great-circle distance to its centre. A polygon tests even-odd
//! containment over all its rings, so a hole is outside, and takes the distance to the nearest
//! edge in a planar frame centred on the outline's bounding box. A corridor takes the distance to
//! each segment in a frame centred on that segment, and subtracts the nearest from its half width.
//! `steps` has one row for each edge, in the order they are tried.
//!
//! The side is decided only beyond a band of `hysteresis_m + accuracy_m` around the boundary.
//! Inside the band, its ends included, the answer is unknown, never a guess.
//!
//! The planar frames do not hold across the antimeridian or at a pole, so a shape that spans one
//! or touches the other is refused. Sine, cosine and arc tangent are computed here with the four
//! operations, `floor` and the square root, in the same order as the Rust kernel
//! (`algoglyph_kernels::geo`), so both give the same bits.

fn example() {
    #{
        shape: "polygon",
        geometry: [
            [[950_000, 950_000], [950_000, 1_050_000], [1_050_000, 1_050_000], [1_050_000, 950_000]],
            [[990_000, 990_000], [990_000, 1_010_000], [1_010_000, 1_010_000], [1_010_000, 990_000]],
        ],
        size_m: 0,
        point: [1_005_000, 1_030_000],
        hysteresis_m: 15,
        accuracy_m: 10,
    }
}

fn meta() {
    #{
        entry: "geofence-margin",
        params: #{
            shape: #{ options: ["circle", "polygon", "corridor"] },
            geometry: #{ max_items: 32, help: "a list of lists of positions: [[centre]], [path] or [outline, hole, …]" },
            size_m: #{ min: 0, max: 4_294_967_295, unit: "m", help: "the radius or the half width; 0 for a polygon" },
            point: #{ max_items: 2, help: "the position [latitude, longitude], degrees times 10^7" },
            hysteresis_m: #{ min: 0, max: 4_294_967_295, unit: "m", help: "extra band around the boundary" },
            accuracy_m: #{ min: 0, max: 4_294_967_295, unit: "m", help: "how far the true position may be from the measured one" },
        },
        examples: #{
            // 20 m from the edge with a band of 25 m: the side cannot be told
            circle: #{
                shape: "circle", geometry: [[[1_000_000, 1_000_000]]], size_m: 100,
                point: [1_007_195, 1_000_000], hysteresis_m: 15, accuracy_m: 10,
            },
            // past the end of the path the distance is to its end point
            corridor: #{
                shape: "corridor", geometry: [[[1_000_000, 1_000_000], [1_000_000, 1_179_865], [1_050_000, 1_250_000]]], size_m: 60,
                point: [1_052_000, 1_259_000], hysteresis_m: 5, accuracy_m: 5,
            },
        },
    }
}

// A Rhai function sees no global constant, so each constant is a function.
fn pi() { 3.141592653589793 }
fn radian() { pi() / 180.0 }
fn earth_radius() { 6371008.8 }
fn lat_max() { 900_000_000 }
fn lon_max() { 1_800_000_000 }

// a < b, exactly. Rhai's own `<` on fractions allows a tolerance (1e-300 > 0.0 is false there), and
// a nearest edge or a side must not depend on it; the sign of a difference of two fractions is exact.
fn less(a, b) { (a - b).sign() < 0 }

// --- trigonometry, operation by operation as crates/algoglyph-kernels/src/geo/trig.rs ------------

fn kernel_sin(r) {
    let z = r * r;
    r + r * z * (-1.6666666666666632e-1 + z * (8.33333333332249e-3 + z * (-1.984126982985795e-4
            + z * (2.7557313707070068e-6 + z * (-2.5050760253406863e-8 + z * 1.58969099521155e-10)))))
}

fn kernel_cos(r) {
    let z = r * r;
    1.0 - 0.5 * z + z * z * (4.16666666666666e-2 + z * (-1.388888888887411e-3 + z * (2.480158728947673e-5
            + z * (-2.7557314351390663e-7 + z * (2.087572321298175e-9 + z * -1.1359647557788195e-11)))))
}

// [k mod 4, r] with x = k·π/2 + r: the nearest k, half away from zero, and π/2 in two parts.
fn reduce(x) {
    let k = x * 0.6366197723675814;
    k = if !less(k, 0.0) { (k + 0.5).floor() } else { -((-k + 0.5).floor()) };
    let r = (x - k * 1.5707963267341256) - k * 6.077100506506192e-11;
    [((k.to_int() % 4) + 4) % 4, r]
}

fn sine(x) {
    let t = reduce(x);
    if t[0] == 0 { kernel_sin(t[1]) } else if t[0] == 1 { kernel_cos(t[1]) }
    else if t[0] == 2 { -kernel_sin(t[1]) } else { -kernel_cos(t[1]) }
}

fn cosine(x) {
    let t = reduce(x);
    if t[0] == 0 { kernel_cos(t[1]) } else if t[0] == 1 { -kernel_sin(t[1]) }
    else if t[0] == 2 { -kernel_cos(t[1]) } else { kernel_sin(t[1]) }
}

// The arc tangent of a ≥ 0: folded at 1, shifted by π/6 past tan(π/12), then 23 terms of the series.
fn arctan(a) {
    let inverted = less(1.0, a);
    if inverted { a = 1.0 / a; }
    let shifted = less(0.2679491924311227, a);
    if shifted { a = (a * 1.7320508075688772 - 1.0) / (1.7320508075688772 + a); }
    let z = a * a;
    let p = 0.0;
    let k = 22;
    while k >= 0 {
        p = p * (-z) + 1.0 / (2 * k + 1).to_float();
        k -= 1;
    }
    let r = a * p;
    if shifted { r += 0.5235987755982989; }
    if inverted { 1.5707963267948966 - r } else { r }
}

// The arc sine of x in [0, 1].
fn arcsin(x) {
    let c = ((1.0 - x) * (1.0 + x)).sqrt();
    if less(0.0, c) { arctan(x / c) } else { 1.5707963267948966 }
}

// --- positions and frames ------------------------------------------------------------------------

fn lat_rad(p) { p[0].to_float() / 10000000.0 * radian() }

// The longitude difference b − a, the short way round, in (−180°, 180°].
fn dlon(a, b) {
    let d = b[1] - a[1];
    if d > lon_max() { d -= 2 * lon_max(); }
    if d <= -lon_max() { d += 2 * lon_max(); }
    d
}

// Great-circle distance in metres, by the haversine.
fn distance(a, b) {
    let s_lat = sine((b[0] - a[0]).to_float() / 10000000.0 * radian() / 2.0);
    let s_lon = sine(dlon(a, b).to_float() / 10000000.0 * radian() / 2.0);
    let h = s_lat * s_lat + cosine(lat_rad(a)) * cosine(lat_rad(b)) * s_lon * s_lon;
    if less(1.0, h) { h = 1.0; }
    2.0 * earth_radius() * arcsin(h.sqrt())
}

// Metres east and north of the frame's origin, where `scale` is the cosine of its latitude.
fn to_xy(origin, scale, p) {
    [
        dlon(origin, p).to_float() / 10000000.0 * radian() * earth_radius() * scale,
        (p[0] - origin[0]).to_float() / 10000000.0 * radian() * earth_radius(),
    ]
}

// A ring without a closing point equal to the first.
fn open_ring(ring) {
    if ring.len() > 1 && ring[0] == ring[ring.len() - 1] { ring.pop(); }
    ring
}

fn bbox_centre(ring) {
    let lo = ring[0];
    let hi = ring[0];
    for p in ring {
        for k in 0..2 {
            if p[k] < lo[k] { lo[k] = p[k]; }
            if p[k] > hi[k] { hi[k] = p[k]; }
        }
    }
    [lo[0] + (hi[0] - lo[0]) / 2, lo[1] + (hi[1] - lo[1]) / 2]
}

// Every edge of the shape in metres, with the position in the same frame: [ring, edge, q, a, b].
fn edges_of(input) {
    let edges = [];
    if input.shape == "corridor" {
        let path = input.geometry[0];
        for i in 1..path.len() {
            let a = path[i - 1];
            let b = path[i];
            let mid = [a[0] + (b[0] - a[0]) / 2, a[1] + dlon(a, b) / 2];
            let scale = cosine(lat_rad(mid));
            edges.push([0, i - 1, to_xy(mid, scale, input.point), to_xy(mid, scale, a), to_xy(mid, scale, b)]);
        }
        return edges;
    }
    let centre = bbox_centre(open_ring(input.geometry[0]));
    let scale = cosine(lat_rad(centre));
    let q = to_xy(centre, scale, input.point);
    for r in 0..input.geometry.len() {
        let ring = open_ring(input.geometry[r]);
        for i in 0..ring.len() {
            let next = ring[(i + 1) % ring.len()];
            edges.push([r, i, q, to_xy(centre, scale, ring[i]), to_xy(centre, scale, next)]);
        }
    }
    edges
}

// --- the algorithm -------------------------------------------------------------------------------

fn segment_distance(p, a, b) {
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let len2 = dx * dx + dy * dy;
    let t = 0.0;
    if less(0.0, len2) {
        t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
        // the nearest point of a segment is never past its ends
        t = if less(t, 0.0) { 0.0 } else if less(1.0, t) { 1.0 } else { t };
    }
    let cx = a[0] + t * dx - p[0];
    let cy = a[1] + t * dy - p[1];
    (cx * cx + cy * cy).sqrt()
}

// Whether the ray from q to the east crosses the edge: one end strictly north of it, the other not.
fn crosses(q, a, b) {
    less(q[1], a[1]) != less(q[1], b[1]) && less(q[0], a[0] + (q[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
}

fn side_of(margin, band) {
    if less(band, margin) { "inside" } else if less(margin, -band) { "outside" } else { "unknown" }
}

fn run(input) {
    refuse_out_of_domain(input);
    let steps = [];
    let nearest = 0.0;
    let crossings = 0;
    if input.shape == "circle" {
        nearest = distance(input.geometry[0][0], input.point);
        steps.push(#{ ring: 0, edge: 0, distance_m: nearest, crosses: false, nearest_m: nearest });
    } else {
        for e in edges_of(input) {
            let d = segment_distance(e[2], e[3], e[4]);
            let hit = input.shape == "polygon" && crosses(e[2], e[3], e[4]);
            if hit { crossings += 1; }
            if steps.is_empty() || less(d, nearest) { nearest = d; }
            steps.push(#{ ring: e[0], edge: e[1], distance_m: d, crosses: hit, nearest_m: nearest });
        }
    }
    let margin = if input.shape != "polygon" {
        input.size_m.to_float() - nearest
    } else if crossings % 2 == 1 {
        nearest
    } else {
        -nearest
    };
    let band = (input.hysteresis_m + input.accuracy_m).to_float();
    #{
        margin_m: margin,
        side: side_of(margin, band),
        band_m: band,
        nearest_m: nearest,
        crossings: crossings,
        steps: steps,
    }
}

// --- what is refused -----------------------------------------------------------------------------

fn distinct(points) {
    let seen = [];
    for p in points {
        if !seen.contains(p) { seen.push(p); }
        if seen.len() == 3 { break; }
    }
    seen.len()
}

fn refuse_position(p) {
    if p.len() != 2 || p[0] > lat_max() || p[0] < -lat_max() || p[1] > lon_max() || p[1] < -lon_max() {
        throw "a position is [latitude, longitude], within ±90° and ±180° in degrees times 10^7";
    }
}

fn refuse_out_of_domain(input) {
    refuse_position(input.point);
    let polygon = input.shape == "polygon";
    if input.geometry.is_empty() || (!polygon && input.geometry.len() != 1) {
        throw "a circle and a corridor take one list of positions, a polygon at least its outline";
    }
    if polygon && input.size_m != 0 {
        throw "a polygon has no size_m; give 0";
    }
    let least = if polygon { 3 } else if input.shape == "corridor" { 2 } else { 1 };
    for list in input.geometry {
        if list.len() > 512 {
            throw "a list has at most 512 positions";
        }
        for p in list { refuse_position(p); }
        if distinct(list) < least || (input.shape == "circle" && list.len() != 1) {
            throw "a circle has one centre, a path at least 2 distinct points and a ring at least 3";
        }
        let lo = lon_max();
        let hi = -lon_max();
        for p in list {
            // the band around a position: none for a polygon's vertex, size_m otherwise
            let metres = input.size_m.to_float();
            if p[0].abs().to_float() + metres / 111195.0802335329 * 10000000.0 >= lat_max().to_float() {
                throw "the shape touches a pole, where the planar frames do not hold";
            }
            let wide = metres / (111195.0802335329 * cosine(lat_rad(p))) * 10000000.0;
            if p[1].abs().to_float() + wide > lon_max().to_float() {
                throw "the shape spans the antimeridian, where the planar frames do not hold";
            }
            if p[1] < lo { lo = p[1]; }
            if p[1] > hi { hi = p[1]; }
        }
        if hi - lo > lon_max() {
            throw "the shape spans the antimeridian, where the planar frames do not hold";
        }
    }
}

// --- the package's own check ---------------------------------------------------------------------

// Apart from `run`: a polygon's containment is the parity of the winding number, over the integer
// coordinates and so without rounding; a distance to a segment is the smaller of the distances to
// its ends and, where the foot of the perpendicular falls on it, twice the triangle's area over the
// segment's length; a circle's distance comes from the chord between two unit vectors. The nearest
// distance reported must be the one the margin implies. Each step is judged the same way, and its
// nearest distance is the least so far.
fn check(input, output) {
    let band = input.hysteresis_m + input.accuracy_m;
    let m = output.margin_m;
    let decided = less(band.to_float(), m.abs());
    if (output.side == "unknown") == decided || (decided && (output.side == "inside") != less(0.0, m)) {
        return false;
    }
    let implied = if input.shape == "polygon" { m.abs() } else { input.size_m - m };
    if output.band_m != band || (output.nearest_m - implied).abs() > 1e-5 {
        return false;
    }
    if input.shape == "circle" {
        let u = unit(input.geometry[0][0]);
        let v = unit(input.point);
        let chord2 = 0.0;
        for k in 0..3 { chord2 += (u[k] - v[k]) * (u[k] - v[k]); }
        let half = if chord2 < 4.0 { chord2.sqrt() / 2.0 } else { 1.0 };
        let d = 2.0 * earth_radius() * arcsin(half);
        // near the antipode both formulas lose half the digits
        let slack = if half < 0.9 { 1e-6 } else { 0.5 };
        let s = output.steps[0];
        return (input.size_m - d - m).abs() < slack && output.steps.len() == 1 && output.crossings == 0
            && s.ring == 0 && s.edge == 0 && !s.crosses && (s.distance_m - d).abs() < slack
            && s.distance_m == output.nearest_m && s.nearest_m == output.nearest_m;
    }
    let edges = edges_of(input);
    let turns = if input.shape == "polygon" { turns_of(input) } else { [] };
    if output.steps.len() != edges.len() {
        return false;
    }
    let best = ();
    let least = ();
    let crossings = 0;
    for k in 0..edges.len() {
        let e = edges[k];
        let s = output.steps[k];
        let d = by_area(e[2], e[3], e[4]);
        if best == () || d < best { best = d; }
        if least == () || less(s.distance_m, least) { least = s.distance_m; }
        if s.ring != e[0] || s.edge != e[1] || (s.distance_m - d).abs() > 1e-6 * (1.0 + d) || s.nearest_m != least {
            return false;
        }
        // on the edge itself, rounding decides which side of it the ray starts
        let crosses = if turns.is_empty() { false } else { turns[k] != 0 };
        if s.crosses != crosses && (turns.is_empty() || d > 1e-6) {
            return false;
        }
        if s.crosses { crossings += 1; }
    }
    if output.crossings != crossings || output.nearest_m != least {
        return false;
    }
    if input.shape == "corridor" {
        return (input.size_m - best - m).abs() < 1e-6 * (1.0 + best);
    }
    if (best - m.abs()).abs() > 1e-6 * (1.0 + best) {
        return false;
    }
    m.abs() < 1e-6 || (turns.reduce(|n, t| n + t, 0) % 2 != 0) == (m > 0.0)
}

fn unit(p) {
    let lon = p[1].to_float() / 10000000.0 * radian();
    let c = cosine(lat_rad(p));
    [c * cosine(lon), c * sine(lon), sine(lat_rad(p))]
}

fn length(a, b) { ((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])).sqrt() }

fn by_area(p, a, b) {
    let l = length(a, b);
    let pa = length(p, a);
    let pb = length(p, b);
    let ends = if pa < pb { pa } else { pb };
    let from_a = (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]);
    let from_b = (p[0] - b[0]) * (a[0] - b[0]) + (p[1] - b[1]) * (a[1] - b[1]);
    if l == 0.0 || from_a <= 0.0 || from_b <= 0.0 { return ends; }
    ((b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1])).abs() / l
}

// What each edge adds to the winding number of the rings around the position, over integers: 1 or
// −1 where it passes east of the position, northward or southward, and 0 elsewhere.
fn turns_of(input) {
    let centre = bbox_centre(open_ring(input.geometry[0]));
    let p = [input.point[0], dlon(centre, input.point)];
    let turns = [];
    for ring in input.geometry {
        let ring = open_ring(ring);
        for i in 0..ring.len() {
            let a = [ring[i][0], dlon(centre, ring[i])];
            let next = ring[(i + 1) % ring.len()];
            let b = [next[0], dlon(centre, next)];
            let left = (b[1] - a[1]) * (p[0] - a[0]) - (p[1] - a[1]) * (b[0] - a[0]);
            turns.push(if a[0] <= p[0] && b[0] > p[0] && left > 0 { 1 }
                else if a[0] > p[0] && b[0] <= p[0] && left < 0 { -1 } else { 0 });
        }
    }
    turns
}
