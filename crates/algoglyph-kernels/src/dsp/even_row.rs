//! Rows of evenly spaced, steady, narrow lines in a spectrum, as a switched supply puts them there.
//!
//! [`Lines`] follows the lines of one tuning look by look: where each stands, how often it is there, how much it
//! scatters and whether it is wider than a bare line can be. [`find`] takes places alone and answers the fullest row
//! among them. It is the kernel of the package `algorithms/evenly-spaced-lines`: the same search, rounding and answer
//! as its Rhai, whose proofs (`algorithm.lean`) say what a row is. What a row means, and which channels a band has, is
//! the caller's to say.
//!
//! Made for waveglass, which has the same in JavaScript; `fixtures/even-row-cases.json` is its file of cases and holds
//! them together.
//!
//! ```
//! use algoglyph_kernels::dsp::even_row::find;
//!
//! // eight lines of a supply, measured in bins of 2344 Hz, and two strangers
//! let lines = [
//!     150_002_700, 150_041_300, 150_098_800, 150_190_200, 150_286_300, 150_384_800, 150_480_900, 150_577_000,
//!     150_611_900, 150_673_000,
//! ];
//! let (spacing, row) = find(&lines, 2930, &[12_500, 25_000, 100_000]).unwrap();
//! assert_eq!((spacing, row.len()), (95_877, 8));
//! // the channels of a raster are even too, and no row
//! let channels: Vec<i64> = (0..8).map(|k| 150_000_000 + 100_000 * k).collect();
//! assert!(find(&channels, 2930, &[12_500]).is_none());
//! ```

/// Places a row has taken at least.
pub const LINES: usize = 5;
/// And one more for every so many lines in view: among 42 at random some five always stand evenly.
const CROWD: usize = 6;
/// A spacing of so many tolerances and more: strangers seldom fit it.
const FAR: i64 = 20;
/// The closest that is searched. Between the two a fifth of all places fits by chance, so a row needs more lines.
const CLOSE: i64 = 9;
/// Places a close row has taken at least, and one more than a far one among many.
const CLOSE_LINES: usize = 7;
/// The share of a row's places that must be taken.
const FULL: (i64, i64) = (4, 5);
/// Looks before a line counts as steady.
pub const READINGS: u32 = 50;
/// How far from its place a line's mean may be: half a bin for the bin itself, and what a free-running supply wanders.
const OFF_BINS: f64 = 1.25;
/// Of the looks a line stood in.
const ALWAYS: f64 = 0.95;
/// Of the looks it may seem wider in: noise beside a weak line.
const WIDE: f64 = 0.1;
/// How much its place may scatter from look to look.
const HELD_BINS: f64 = 1.0;
/// A raster of fewer tolerances than this would fit any row: the display cannot tell.
const CLEAR: i64 = 4;
/// Transform bins a bare line fills 20 dB down: the Blackman-Harris window's own width.
const LOBE: usize = 5;
/// A line is followed from here, and is there while it stands this high.
const ENTER_DB: f32 = 8.0;
const KEEP_DB: f32 = 6.0;
/// Bins to each side a line is the highest of.
const APART: usize = 4;
/// Lines searched, the most lasting first.
const MOST: usize = 64;
/// Looks a mean reaches back.
const MEMORY: u32 = 100;

/// How far `x` is from the nearest place of a row that starts at `from`, Hz; `d`, above 0, is its spacing.
pub fn off(from: i64, d: i64, x: i64) -> i64 {
    let r = (x - from).rem_euclid(d);
    r.min(d - r)
}
/// A line and the place it is on, counted from one of them.
#[derive(Clone, Copy)]
struct Mark {
    k: i64,
    x: i64,
}
/// The lines within `tol` of a place, one to a place: of several the nearest to it, of two as near the lower. Without
/// the strangers far outside that happen to stand on places: while more than one place in five is empty the end with the
/// wider gap goes.
fn near((from, d): (i64, i64), tol: i64, xs: &[i64]) -> Vec<Mark> {
    let mut row: Vec<Mark> = vec![];
    for x in xs.iter().copied().filter(|x| off(from, d, *x) <= tol) {
        let k = (x - from + tol).div_euclid(d);
        match row.last_mut().filter(|m| m.k == k) {
            Some(m) if off(from, d, x) < off(from, d, m.x) => m.x = x,
            Some(_) => {}
            None => row.push(Mark { k, x }),
        }
    }
    while row.len() >= LINES && !full(&row) {
        let last = row.len() - 1;
        row.remove(if row[1].x - row[0].x > row[last].x - row[last - 1].x { 0 } else { last });
    }
    row
}
/// Whether few places between the first taken one and the last are empty.
fn full(row: &[Mark]) -> bool {
    FULL.1 * row.len() as i64 >= FULL.0 * (row[row.len() - 1].k - row[0].k + 1)
}
/// Whether lines stand as channels of a raster do, all shifted alike by the radio's own error. A raster of nothing, or
/// less, has no channels.
fn on_raster(r: i64, tol: i64, xs: &[i64]) -> bool {
    r > 0 && xs.iter().all(|x| off(xs[0], r, *x) <= tol)
}
/// The places a row of this spacing has to take `among` so many lines: chance makes longer rows of more lines.
fn needed(d: i64, tol: i64, among: usize) -> usize {
    let crowd = LINES - 1 + among.div_ceil(CROWD);
    if d >= FAR * tol { LINES.max(crowd) } else { CLOSE_LINES.max(crowd + 1) }
}
/// Whether lines, each on a place of its own, are a row: enough for one `among` so many, few places empty, no raster.
fn holds(d: i64, tol: i64, rasters: &[i64], row: &[Mark], among: usize) -> bool {
    let at: Vec<i64> = row.iter().map(|m| m.x).collect();
    at.len() >= needed(d, tol, among) && full(row) && !rasters.iter().any(|r| on_raster(*r, tol, &at))
}
/// Whether `xs`, lowest first, are a row of this spacing, `among` so many lines in view: enough places taken, few of them
/// empty, and no raster. The places are counted from the first line; several lines on one take it once.
pub fn is_row(d: i64, tol: i64, rasters: &[i64], xs: &[i64], among: usize) -> bool {
    if d < 1 || xs.is_empty() {
        return false;
    }
    let mut row: Vec<Mark> = xs.iter().map(|x| Mark { k: (x - xs[0] + tol).div_euclid(d), x: *x }).collect();
    row.dedup_by_key(|m| m.k);
    holds(d, tol, rasters, &row, among)
}
/// The nearest whole number to `a / b`, for `b` above 0; a half goes up.
fn nearest(a: i128, b: i128) -> i128 {
    (2 * a + b).div_euclid(2 * b)
}
/// The straight line through a row's places, by least squares in whole numbers: its start and its spacing. None for
/// fewer than [`LINES`]. No two are on one place, so it has a slope.
fn through(row: &[Mark]) -> Option<(i64, i64)> {
    if row.len() < LINES {
        return None;
    }
    let (mut sk, mut sx, mut skk, mut skx) = (0i128, 0i128, 0i128, 0i128);
    for m in row {
        let (k, x) = (i128::from(m.k - row[0].k), i128::from(m.x - row[0].x));
        (sk, sx, skk, skx) = (sk + k, sx + x, skk + k * k, skx + k * x);
    }
    let n = row.len() as i128;
    let (below, above) = (n * skk - sk * sk, n * skx - sk * sx);
    Some((row[0].x + nearest(sx * below - above * sk, n * below) as i64, nearest(above, below) as i64))
}
/// The fullest row the search meets among `xs`, lowest first and no two alike: its spacing and its lines, one to a
/// place; of two as full, the wider. `tol` is how far a line may stand from its place; the least is 1 Hz, and a display
/// whose bins are narrower than 0.4 Hz asks for less. `rasters` are spacings of channels, which make no row; one of 0 or less is passed over. Two lines
/// and the steps between them suggest a spacing: the lines from the one to the other take enough of its places. Two with
/// fewer between them than the best row has are passed over, so a row of a line more can be missed.
pub fn find(xs: &[i64], tol: i64, rasters: &[i64]) -> Option<(i64, Vec<i64>)> {
    let tol = tol.max(1);
    let mut best: Option<(i64, Vec<i64>)> = None;
    for (i, a) in xs.iter().enumerate() {
        for (j, b) in xs.iter().enumerate().skip(i + 1) {
            let inside = j - i + 1;
            let least = needed(i64::MAX, tol, xs.len()).max(best.as_ref().map_or(0, |(_, at)| at.len()));
            for m in least as i64 - 1..=(FULL.1 * inside as i64 / FULL.0 - 1).min((b - a) / (CLOSE * tol)) {
                let d = nearest(i128::from(b - a), i128::from(m)) as i64;
                let must = least.max((FULL.0 * (m + 1) + FULL.1 - 1) as usize / FULL.1 as usize);
                // both ends may be off: the line through all is not
                let (mut taken, mut last) = (1, 0);
                for x in &xs[i + 1..=j] {
                    let k = (x - a + 2 * tol).div_euclid(d);
                    if k != last && off(*a, d, *x) <= 2 * tol {
                        (taken, last) = (taken + 1, k);
                    }
                }
                if taken < must {
                    continue;
                }
                // the second time without the strangers of the first
                let Some(first) = through(&near((*a, d), 2 * tol, xs)) else { continue };
                let Some(last) = through(&near(first, tol, xs)) else { continue };
                let (d, row) = (last.1, near(last, tol, xs));
                let better = best.as_ref().is_none_or(|(was, at)| (row.len(), d) > (at.len(), *was));
                if better && holds(d, tol, rasters, &row, xs.len()) {
                    best = Some((d, row.iter().map(|m| m.x).collect()));
                }
            }
        }
    }
    best
}

/// One look at the spectrum around `freq`.
#[derive(Clone, Copy)]
pub struct Spectrum<'a> {
    /// The middle of what is received, Hz.
    pub freq: i64,
    /// How much of the band is received, Hz.
    pub rate: i64,
    /// Bins of the transform; `db` shows the most of several.
    pub fft: usize,
    /// The levels of the display, dBFS, lowest frequency first.
    pub db: &'a [f32],
    /// The floor under each level of `db`: the noise does not stand equally high all along a band.
    pub floor: &'a [f32],
}
impl Spectrum<'_> {
    fn low(&self) -> f64 {
        (self.freq - self.rate / 2) as f64
    }
    /// Whether a bin is the highest of those beside it, the first of as high ones.
    fn tops(&self, b: usize) -> bool {
        let (before, after) = (&self.db[b.saturating_sub(APART)..b], &self.db[b + 1..(b + APART + 1).min(self.db.len())]);
        before.iter().all(|d| *d < self.db[b]) && after.iter().all(|d| *d <= self.db[b])
    }
}
/// The bins of a display of `bins` a bare line may fill: one more than its lobe, since it may stand between two.
pub fn bare_bins(bins: usize, fft: usize) -> usize {
    1 + (LOBE * bins).div_ceil(fft)
}
struct Track {
    bin: f64,
    n: u32,
    present: f64,
    wide: f64,
    scatter: f64,
}
impl Track {
    fn follow(&mut self, s: &Spectrum) {
        let c = (self.bin + 0.5).floor() as usize;
        let low = c.saturating_sub(2);
        let mut top = low;
        for i in low..=(c + 2).min(s.db.len() - 1) {
            if s.db[i] > s.db[top] {
                top = i;
            }
        }
        let up = s.db[top] - s.floor[top];
        self.n += 1;
        let share = 1.0 / f64::from(self.n.min(MEMORY));
        self.present += (f64::from(u8::from(up >= KEEP_DB)) - self.present) * share;
        if up < KEEP_DB {
            return;
        }
        let edge = s.db[top] - (0.6 * up).clamp(6.0, 20.0);
        let wide = 1 + s.db[..top].iter().rev().take_while(|d| **d >= edge).count() + s.db[top + 1..].iter().take_while(|d| **d >= edge).count();
        self.wide += (f64::from(u8::from(wide > bare_bins(s.db.len(), s.fft))) - self.wide) * share;
        let d = top as f64 - self.bin;
        self.bin += d * share;
        self.scatter += (d * d - self.scatter) * share;
    }
}
/// A row of steady lines.
#[derive(Clone, Debug, PartialEq)]
pub struct Found {
    /// How far apart its lines stand, Hz.
    pub spacing: i64,
    /// The lines themselves, Hz, lowest first.
    pub at: Vec<i64>,
    /// The rasters too fine for this display to tell on which it may stand; whether channels are there is not known here.
    pub fine: Vec<i64>,
}
/// The lines of one tuning, look by look; a new tuning needs a new one.
#[derive(Default)]
pub struct Lines {
    tracks: Vec<Track>,
    looks: u32,
}
impl Lines {
    /// Takes one look. It finds the lines in the levels itself: a frame's list of peaks has the sixteen strongest only.
    pub fn look(&mut self, s: &Spectrum) {
        for (b, db) in s.db.iter().enumerate() {
            // the radio's own spike is in the middle
            if db - s.floor[b] < ENTER_DB || b.abs_diff(s.db.len() / 2) <= 1 || !s.tops(b) {
                continue;
            }
            let bin = b as f64;
            if !self.tracks.iter().any(|t| (t.bin - bin).abs() <= 3.0) {
                self.tracks.push(Track { bin, n: 0, present: 0.0, wide: 0.0, scatter: 0.0 });
            }
        }
        self.tracks.iter_mut().for_each(|t| t.follow(s));
        self.tracks.retain(|t| t.n < READINGS || t.present >= 0.5); // it came and went: no line
        self.looks += 1;
    }
    /// Whether it has looked long enough for a line to count as steady.
    pub fn settled(&self) -> bool {
        self.looks >= READINGS
    }
    /// Every row of the steady lines; `any_width`: of wide ones too, `skip`: a line to leave out.
    pub fn rows(&self, s: &Spectrum, rasters: &[i64], any_width: bool, skip: impl Fn(i64) -> bool) -> Vec<Found> {
        let bin = s.rate as f64 / s.db.len() as f64;
        let tol = (OFF_BINS * bin).round() as i64;
        let (clear, fine): (Vec<i64>, Vec<i64>) = rasters.iter().filter(|r| **r > 0).partition(|r| **r >= CLEAR * tol);
        let hz = |t: &Track| (s.low() + (t.bin + 0.5) * bin).round() as i64;
        let steady = |t: &&Track| t.n >= READINGS && t.present >= ALWAYS && t.scatter <= HELD_BINS * HELD_BINS && (any_width || t.wide <= WIDE) && !skip(hz(t));
        let mut lasting: Vec<&Track> = self.tracks.iter().filter(steady).collect();
        lasting.sort_by_key(|t| std::cmp::Reverse(t.n));
        let mut xs: Vec<i64> = lasting.into_iter().take(MOST).map(hz).collect();
        xs.sort_unstable();
        let mut rows = vec![];
        while let Some((spacing, at)) = find(&xs, tol, &clear) {
            xs.retain(|x| !at.contains(x));
            let fine = fine.iter().copied().filter(|r| on_raster(*r, tol, &at)).collect();
            rows.push(Found { spacing, at, fine });
        }
        rows
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FRAME: Spectrum = Spectrum { freq: 151_000_000, rate: 2_400_000, fft: 16_384, db: &[], floor: &[] };

    /// waveglass's own file of cases, which its page and its server answer too.
    #[cfg(feature = "contract")]
    mod shared {
        use super::*;
        use serde_json::Value;

        fn cases() -> Value {
            serde_json::from_str(include_str!("../../fixtures/even-row-cases.json")).expect("cases")
        }
        fn n(v: &Value) -> i64 {
            v.as_i64().expect("a whole number")
        }
        fn list(v: &Value) -> Vec<i64> {
            v.as_array().expect("a list").iter().map(n).collect()
        }

        #[test]
        fn the_row_among_places_alone() {
            for c in cases()["find"].as_array().unwrap() {
                let row = c["row"].as_object().map(|r| (n(&r["spacing"]), list(&r["at"])));
                assert_eq!(find(&list(&c["xs"]), n(&c["tol"]), &list(&c["rasters"])), row, "{}", c["what"]);
            }
        }

        /// The reference cases of the package, which its Rhai, its oracle and its Lean model answer too.
        #[test]
        fn the_cases_of_the_package() {
            let all: Value = serde_json::from_str(include_str!("../../../../algorithms/evenly-spaced-lines/cases.json")).expect("cases");
            let all = all["cases"].as_array().unwrap();
            assert!(all.len() > 15);
            for c in all {
                let (q, want) = (&c["input"], &c["expect"]);
                let (spacing, at) = find(&list(&q["lines"]), n(&q["tolerance"]), &list(&q["rasters"])).unwrap_or_default();
                assert_eq!((spacing, at), (n(&want["spacing"]), list(&want["at"])), "{}", c["id"]);
            }
        }

        /// The floor under each of 1024 bins: straight between the `floors` of a case, -60 dBFS where it has none.
        fn under(c: &Value) -> Vec<f32> {
            let points: Vec<f32> = c["floors"].as_array().map_or(vec![-60.0; 2], |p| p.iter().map(|v| n(v) as f32).collect());
            let mut out = vec![0.0; 1024];
            crate::dsp::floor::stretch(&points, &mut out);
            out
        }

        #[test]
        fn the_rows_off_a_spectrum() {
            for c in cases()["airs"].as_array().unwrap() {
                let (mut seen, skip, floor) = (Lines::default(), list(&c["skip"]), under(c));
                let mut db = floor.clone();
                for t in 1..=n(&c["looks"]) {
                    db.copy_from_slice(&floor);
                    // each line: its bin, dB over the noise, bins to each side, absent in every so-manyth look
                    for l in c["lines"].as_array().unwrap().iter().map(list).filter(|l| l[3] == 0 || t == 1 || t % l[3] != 0) {
                        db[(l[0] - l[2]).max(0) as usize..=(l[0] + l[2]).min(1023) as usize].fill(l[1] as f32 + floor[l[0] as usize]);
                    }
                    seen.look(&Spectrum { db: &db, floor: &floor, ..FRAME });
                }
                assert_eq!(seen.settled(), n(&c["looks"]) >= i64::from(READINGS));
                let skipped = |hz: i64| skip.iter().any(|x| (x - hz).abs() < 5_000);
                let rows = seen.rows(&Spectrum { db: &db, floor: &floor, ..FRAME }, &list(&c["rasters"]), c["anyWidth"] == true, skipped);
                let rows: Vec<_> = rows.into_iter().map(|r| (r.spacing, r.at.len() as i64, r.fine)).collect();
                let want: Vec<_> = c["rows"].as_array().unwrap().iter().map(|r| (n(&r[0]), n(&r[1]), list(&r[2]))).collect();
                assert_eq!(rows, want, "{}", c["what"]);
            }
        }
    }

    #[test]
    fn a_line_and_the_radios_own_spike() {
        let floor = [-60.0; 1024];
        let mut db = floor;
        // five places, the middle one the spike of the radio itself: four lines are no row
        for bin in [430, 471, 512, 553, 594] {
            db[bin] = -40.0;
        }
        let mut seen = Lines::default();
        (0..READINGS).for_each(|_| seen.look(&Spectrum { db: &db, floor: &floor, ..FRAME }));
        assert!(seen.settled());
        assert_eq!(seen.rows(&Spectrum { db: &db, floor: &floor, ..FRAME }, &[], false, |_| false), []);
        // of two lines as high beside each other the first is followed
        (db[635], db[637]) = (-40.0, -40.0);
        (0..READINGS).for_each(|_| seen.look(&Spectrum { db: &db, floor: &floor, ..FRAME }));
        let rows = seen.rows(&Spectrum { db: &db, floor: &floor, ..FRAME }, &[], false, |_| false);
        assert_eq!((rows.len(), rows[0].at.len()), (1, 5));
        assert_eq!([16_384, 4_096, 1_024].map(|fft| bare_bins(1_024, fft)), [2, 3, 6]);
    }

    #[test]
    fn what_stands_on_a_place_and_what_is_a_row() {
        assert_eq!([103, 98, 120].map(|x| off(100, 10, x)), [3, 2, 0]);
        let five = [0, 100, 200, 300, 400];
        assert!(is_row(100, 3, &[], &five, 5) && !is_row(100, 3, &[50], &five, 5) && !is_row(100, 3, &[], &five, 7));
        assert!(!is_row(50, 3, &[], &[0, 50, 100, 150, 200], 5), "close places ask for seven");
        assert!(is_row(100, 3, &[], &[7, 105, 207, 309, 507], 5) && !is_row(100, 3, &[], &[7, 107, 207, 307, 607], 5), "one place in five");
        assert!(!is_row(100, 3, &[], &[0, 1, 100, 200, 300], 5), "two lines on one place take it once");
        assert!(!is_row(0, 3, &[], &five, 5) && !is_row(100, 3, &[], &[], 0));
        // a raster of nothing has no channels
        assert!(is_row(100, 3, &[0, -50], &five, 5));
        assert_eq!(find(&five, 3, &[0]), Some((100, five.to_vec())));
    }

    #[test]
    fn several_lines_on_one_place_take_it_once() {
        // three places of six, though there are five lines
        assert_eq!(find(&[1, 98, 99, 100, 498], 2, &[]), None);
        // the nearest counts, of two as near the lower
        let row = near((0, 100), 5, &[0, 97, 99, 104, 198, 202, 303]);
        assert_eq!(row.iter().map(|m| (m.k, m.x)).collect::<Vec<_>>(), [(0, 0), (1, 99), (2, 198), (3, 303)]);
        assert_eq!(find(&[0, 1, 2, 3, 4, 5, 6, 90], 4, &[]), None);
        assert_eq!((nearest(-5, 2), nearest(5, 2), nearest(-7, 4)), (-2, 3, -2));
        // a tolerance of nothing is one of a hertz
        assert_eq!(find(&[0, 100, 200, 300, 401], 0, &[]).map(|r| r.0), Some(100));
    }

    #[test]
    fn far_ends_of_the_band_are_exact() {
        let off = |k: i64| match k { 10 => 2, 12..=27 => 1, _ => 0 };
        let xs: Vec<i64> = (0..39).map(|k| -10_000_000_000 + 510_000_000 * k + off(k)).collect();
        assert_eq!(find(&xs, 1, &[]), Some((510_000_000, xs)));
    }

    /// A speed to read, not a check: `just dsp-bench`.
    #[test]
    #[ignore = "a measurement, not a check: just dsp-bench"]
    fn throughput() {
        let mut a = 3u32;
        let mut xs: Vec<i64> = (0..42)
            .map(|_| {
                a = a.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                26_000_000 + i64::from(a) * 2_000_000 / (1i64 << 32)
            })
            .collect();
        xs.sort_unstable();
        xs.dedup();
        let mut best = f64::INFINITY;
        for _ in 0..50 {
            let start = std::time::Instant::now();
            std::hint::black_box(find(std::hint::black_box(&xs), 2_441, &[]));
            best = best.min(start.elapsed().as_secs_f64());
        }
        println!("the row among {} random lines: {:.0} us", xs.len(), best * 1e6);
    }
}
