//! # Evenly spaced lines
//!
//! The fullest row of evenly spaced lines the search finds among the lines of a spectrum, or none.
//!
//! `lines` are where narrow, steady lines stand in whole hertz, lowest first. Two of them and a number of
//! steps between them suggest a spacing. Where the lines from the one to the other take enough of its places, a
//! straight line through all lines on places gives a new start and spacing, by least squares and in whole hertz,
//! and a second one, without the strangers of the first, the last. A place is taken when a line stands within `tolerance` of it, and of
//! several lines there only the nearest counts, of two as near the lower. The lines on taken places are the row,
//! without those far outside that leave too many places empty. A row takes four of every five places from its
//! first to its last and at least five in all, and more the more lines there are in view: a sixth of them and
//! four. Where its places stand closer than twenty tolerances it needs one more, and never fewer than seven.
//! Lines that follow one of the `rasters` from the row's first line on are channels and no row. Of the rows met the one
//! with the most lines is kept, and of two as full the wider; two lines with fewer between them than the best row
//! has are passed over. `spacing` is the step of the row, or 0; `start` its first place; `at` its lines, one to a
//! place; `places` how many places lie from the first taken one to the last. `steps` holds every row that was the
//! best so far, with the two lines that suggested it.

fn example() {
    #{
        lines: [
            149995300, 150002700, 150098800, 150190200, 150286300, 150384800,
            150440800, 150480900, 150565400, 150577000, 150673000, 150681000,
        ],
        tolerance: 2930,
        rasters: [12500, 25000, 100000],
    }
}

fn meta() {
    #{
        entry: "evenly-spaced-lines",
        params: #{
            lines: #{ max_items: 42, help: "where the lines stand, whole hertz within ±1e10, lowest first, at most 42" },
            tolerance: #{ min: 1, max: 1000000, help: "how far a line may stand from its place, whole hertz, 1 to 1e6" },
            rasters: #{ max_items: 8, help: "spacings of channels, which make no row, whole hertz, each at least four tolerances" },
        },
        examples: #{
            // every eighth channel of 12.5 kHz: even, and no row
            channels: #{ lines: [150000000, 150100000, 150200000, 150300000, 150400000, 150500000], tolerance: 2930, rasters: [12500] },
            // four lines, however even, are too few
            four: #{ lines: [0, 96000, 192000, 288000], tolerance: 3000, rasters: [25000] },
        },
    }
}

/// The nearest whole number to a / b, for b > 0; a half goes up.
fn nearest(a, b) {
    let r = (2 * a + b) % (2 * b);
    (2 * a + b - if r < 0 { r + 2 * b } else { r }) / (2 * b)
}

/// Of several lines on one place only the one nearest to it, of two as near the lower.
fn one_each(ks, at, up, d, tol) {
    let kept = 0;
    let others = [];
    for (k, i) in ks {
        if k != ks[kept] {
            kept = i;
        } else if i > kept {
            if abs((at[i] + up) % d - tol) < abs((at[kept] + up) % d - tol) {
                at[kept] = at[i];
            }
            others.push(i);
        }
    }
    while others.len() > 0 {
        let i = others.pop();
        ks.remove(i);
        at.remove(i);
    }
    #{ ks: ks, at: at }
}

/// The lines within `tol` of a place, one to a place, and which place each is on, counted from the first one's.
/// The places are `d` apart and one of them is at `start`, from 0 to d. Without those far outside: lines go from
/// the end with the wider gap until four of five places are taken.
fn near(start, d, tol, xs) {
    // moved up by the tolerance, a line near a place leaves a rest of no more than twice the tolerance
    let up = d - start + tol;
    let wide = 2 * tol;
    let at = xs.filter(|x| (x + up) % d <= wide);
    let first = ((at.get(0) ?? 0) + up) / d;
    let ks = at.map(|x| (x + up) / d - first);
    let single = ks;
    single.dedup();
    let row = if single.len() == ks.len() { #{ ks: ks, at: at } } else { one_each(ks, at, up, d, tol) };
    ks = row.ks;
    at = row.at;
    let low = 0;
    let high = at.len() - 1;
    while high - low >= 4 && 5 * (high - low + 1) < 4 * (ks[high] - ks[low] + 1) {
        if at[low + 1] - at[low] > at[high] - at[high - 1] {
            low += 1;
        } else {
            high -= 1;
        }
    }
    #{ ks: ks.extract(low..=high), at: at.extract(low..=high) }
}

/// The places that fit the lines best, by least squares in whole hertz: their start and how far apart they
/// are. Nothing for fewer than five lines. No product passes 4e18, so it stays within 64 bits.
fn through(row) {
    let n = row.at.len();
    if n < 5 {
        return ();
    }
    let ks = row.ks;
    let first = row.at[0];
    let sk = 0;
    let sx = 0;
    let skk = 0;
    let skx = 0;
    for (v, i) in row.at {
        let x = v - first;
        let k = ks[i] - ks[0];
        sk += k;
        sx += x;
        skk += k * k;
        skx += k * x;
    }
    // above 0, for no two lines are on one place
    let below = n * skk - sk * sk;
    let above = n * skx - sk * sx;
    let step = nearest(above, below);
    let start = (first + nearest(sx * below - above * sk, n * below)) % step;
    [if start < 0 { start + step } else { start }, step]
}

/// Whether at most `spare` of the lines take no new place and at most `empty` places are passed over. `ups` is how far
/// each line is above one that is on a place, lowest first, and the tolerance more, so that near a place it leaves a
/// rest of no more than `wide`, twice the tolerance. It takes the place when the line before it there does not.
fn few_spare(ups, d, wide, spare, empty) {
    let room = (empty + 1) * d;
    let last = 0;
    for up in ups {
        let rest = up % d;
        if rest > wide || up - rest == last {
            if spare == 0 {
                return false;
            }
            spare -= 1;
        } else {
            room -= up - rest - last - d;
            if room < d {
                return false;
            }
            last = up - rest;
        }
    }
    true
}

/// The taken places a row needs among n lines: a sixth of them and four, for of more lines more stand evenly by chance.
fn crowd(n) {
    max(5, 4 + (n + 5) / 6)
}

/// The same by how far apart its places are: strangers fit close ones more often.
fn needed(d, tol, n) {
    if d >= 20 * tol { crowd(n) } else { max(7, crowd(n) + 1) }
}

/// Whether all the lines stand as channels `r` apart do, with the first line on one of them.
fn on_raster(r, tol, at) {
    // moved up by the tolerance, a line near a channel leaves a rest of no more than twice the tolerance
    let up = tol - at[0];
    let wide = 2 * tol;
    for x in at {
        if (x + up) % r > wide {
            return false;
        }
    }
    true
}

/// Enough places taken for the n lines in view, few of `places` empty, and not the channels of a raster.
fn is_row(d, tol, rasters, at, places, n) {
    if at.len() < needed(d, tol, n) || 5 * at.len() < 4 * places {
        return false;
    }
    for r in rasters {
        if on_raster(r, tol, at) {
            return false;
        }
    }
    true
}

fn run(input) {
    let tol = input.tolerance;
    let n = input.lines.len();
    let zero = if n == 0 { 0 } else { input.lines[0] };
    let xs = [];
    for x in input.lines {
        // -0 is read as a number with a fraction too
        if type_of(x) != "i64" {
            throw "the lines are whole numbers, and -0 is not one";
        }
        xs.push(x - zero);
    }
    let spacing = 0;
    let best = 0;
    let steps = [];
    let places = 0;
    let tried = #{};
    // how far a line may be from a guessed place: its own error and that of the two lines
    let reach = 2 * tol;
    let wide = 2 * reach;
    for i in 0..n {
        let from = xs[i];
        let ups = [];
        let guessed = #{};
        for j in i + 1..n {
            ups.push(xs[j] - from + reach);
            let inside = j - i + 1;
            let least = max(crowd(n), best);
            let span = xs[j] - from;
            // m steps between the two lines
            let m = least - 1;
            while 4 * (m + 1) <= 5 * inside && span >= 9 * tol * m {
                let guess = (2 * span + m) / (2 * m);
                let taken = max(least, (4 * m + 8) / 5);
                m += 1;
                // of the places up to the upper line's the rest may be empty
                if taken > inside || !few_spare(ups, guess, wide, inside - taken, (span + reach) / guess + 1 - taken) {
                    continue;
                }
                // the same guess from the same line leads to the same row
                let name = guess.to_string();
                if name in guessed {
                    continue;
                }
                guessed[name] = true;
                let row = near(from % guess, guess, reach, xs);
                // the same lines on the same places lead to the same row
                let key = `${row}`;
                if key in tried {
                    continue;
                }
                tried[key] = true;
                let line = through(row);
                if line == () {
                    continue;
                }
                // once more, without the strangers of the first time
                line = through(near(line[0], line[1], tol, xs));
                if line == () {
                    continue;
                }
                let d = line[1];
                row = near(line[0], d, tol, xs);
                let count = row.at.len();
                // the second straight line can leave few lines on places, or none
                if count < 5 {
                    continue;
                }
                if count < best || count == best && d <= spacing {
                    continue;
                }
                let span = row.ks[count - 1] - row.ks[0] + 1;
                if is_row(d, tol, input.rasters, row.at, span, n) {
                    spacing = d;
                    best = count;
                    places = span;
                    // the place under the first line
                    let start = row.at[0] + tol - (row.at[0] - line[0] + d + tol) % d;
                    let at = [];
                    for x in row.at {
                        at.push(x + zero);
                    }
                    steps.push(#{ from: from + zero, to: xs[j] + zero, spacing: d, start: start + zero, at: at });
                }
            }
        }
    }
    let found = if steps.len() == 0 { #{ start: 0, at: [] } } else { steps[steps.len() - 1] };
    #{
        spacing: spacing,
        start: found.start,
        places: places,
        at: found.at,
        steps: steps,
    }
}

/// How many places the lines span, when they are given ones in order, each on a later place than the one before,
/// the first on the place at `start`, and a row of this spacing; else 0.
fn spans(input, d, start, at) {
    let k = 0;
    let places = 0;
    let tol = input.tolerance;
    for x in input.lines {
        if k < at.len() && at[k] == x {
            k += 1;
            let up = x - start + tol;
            // the first line on the first place, and every other on a later one than the last
            if d < 1 || up < 0 || up % d > 2 * tol || up / d < places || k == 1 && up / d > 0 {
                return 0;
            }
            places = up / d + 1;
        }
    }
    if k > 0 && k == at.len() && is_row(d, tol, input.rasters, at, places, input.lines.len()) { places } else { 0 }
}

fn check(input, output) {
    let best = #{ spacing: 0, start: 0, at: [] };
    let places = 0;
    for step in output.steps {
        let more = step.at.len() - best.at.len();
        places = spans(input, step.spacing, step.start, step.at);
        if !(more > 0 || more == 0 && step.spacing > best.spacing) || places == 0 {
            return false;
        }
        // suggested by two of the lines, the lower one first
        if !(step.from in input.lines) || !(step.to in input.lines) || step.from >= step.to {
            return false;
        }
        best = step;
    }
    output.spacing == best.spacing && output.start == best.start && output.at == best.at && output.places == places
}
