//! Constellations: which point of the plane stands for which bits, the nearest point to a sample,
//! and how sure each bit is. A point's index is its label, so a table is the whole mapping.

use super::super::C32;
use super::bits::gray;

/// Why a constellation is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MapError {
    /// The number of points is not a power of two the family has.
    Order,
    /// Rings that do not hold a power of two of points, or a radius that is not positive and growing.
    Rings,
    /// Labels that do not name each point once.
    Labels,
    /// A point that is no number, or all points at zero.
    Points,
}

/// The levels of an amplitude keying.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Levels {
    /// From zero up: 2 levels are on-off keying.
    Unipolar,
    /// Evenly about zero: 2 levels are BPSK.
    Bipolar,
}

/// A ring of an APSK constellation.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ring {
    pub points: u32,
    pub radius: f64,
    /// The angle of its first point, radians.
    pub phase: f64,
}

/// How the nearest point is found without looking at all of them.
#[derive(Clone, Debug, PartialEq)]
enum Shape {
    /// Points on odd integers times `unit`: `cells` gives the label at a lattice cell, `side` a row.
    Lattice { unit: f64, side: i32, cells: Vec<Option<u32>> },
    /// `labels` by angle, the first at `phase`.
    Circle { phase: f64, labels: Vec<u32> },
    Any,
}

/// The largest QAM here.
pub const MAX_QAM: u32 = 4096;
/// The largest ASK and PSK here.
pub const MAX_KEYED: u32 = 64;

/// The points of a modulation by label, with mean energy 1.
#[derive(Clone, Debug, PartialEq)]
pub struct Constellation {
    points: Vec<C32>,
    bits: u32,
    shape: Shape,
}

fn order(m: u32, least: u32, most: u32) -> Result<u32, MapError> {
    if m.is_power_of_two() && (least..=most).contains(&m) {
        Ok(m.trailing_zeros())
    } else {
        Err(MapError::Order)
    }
}

/// A level of one QAM axis, an odd integer, from its bits, most significant first: the recursion of
/// 3GPP TS 38.211, clause 5.1. The first bit is the sign.
fn axis(bits: &[u32]) -> i32 {
    let sign = 1 - 2 * bits[0] as i32;
    match bits.len() {
        1 => sign,
        n => sign * ((1 << (n - 1)) - axis(&bits[1..])),
    }
}

impl Constellation {
    /// Points given by label. Scaled to mean energy 1.
    pub fn from_points(points: &[(f64, f64)]) -> Result<Self, MapError> {
        let bits = order(points.len() as u32, 2, MAX_QAM)?;
        Self::scaled(points, bits, |_| Shape::Any)
    }

    fn scaled(p: &[(f64, f64)], bits: u32, shape: impl Fn(f64) -> Shape) -> Result<Self, MapError> {
        let energy = p.iter().map(|(x, y)| x * x + y * y).sum::<f64>() / p.len() as f64;
        if !energy.is_finite() || energy <= 0.0 {
            return Err(MapError::Points);
        }
        let k = energy.sqrt().recip();
        let points = p.iter().map(|(x, y)| C32::new((x * k) as f32, (y * k) as f32)).collect();
        Ok(Self { points, bits, shape: shape(k) })
    }

    /// Amplitude keying with `m` levels, Gray coded from the lowest up.
    pub fn ask(m: u32, levels: Levels) -> Result<Self, MapError> {
        let bits = order(m, 2, MAX_KEYED)?;
        let mut p = vec![(0.0, 0.0); m as usize];
        for i in 0..m {
            p[gray(i) as usize].0 = match levels {
                Levels::Unipolar => f64::from(i),
                Levels::Bipolar => f64::from(2 * i) - f64::from(m - 1),
            };
        }
        Self::scaled(&p, bits, |_| Shape::Any)
    }

    /// Phase keying with `m` points, Gray coded by angle, the label 0 at `phase` radians.
    pub fn psk(m: u32, phase: f64) -> Result<Self, MapError> {
        let bits = order(m, 2, MAX_KEYED)?;
        let labels: Vec<u32> = (0..m).map(gray).collect();
        let mut p = vec![(0.0, 0.0); m as usize];
        for (i, &l) in labels.iter().enumerate() {
            let (s, c) = (phase + core::f64::consts::TAU * i as f64 / f64::from(m)).sin_cos();
            p[l as usize] = (c, s);
        }
        Self::scaled(&p, bits, |_| Shape::Circle { phase, labels: labels.clone() })
    }

    /// Quadrature amplitude keying: square for 4, 16, 64, 256, 1024 and 4096 points, labelled as
    /// 3GPP TS 38.211 has it; a cross for 32, 128, 512 and 2048. The cross has no perfect Gray
    /// labelling; [`Self::neighbour_bits`] says how far it is from one.
    ///
    /// ```
    /// use algoglyph_kernels::dsp::modem::map::{Constellation, MapError};
    /// let qam = Constellation::qam(16).unwrap();
    /// let sent = qam.point(0b0111);
    /// assert_eq!(qam.nearest(sent), 0b0111);
    /// assert_eq!(Constellation::qam(8), Err(MapError::Order)); // no one standard geometry
    /// ```
    pub fn qam(m: u32) -> Result<Self, MapError> {
        let bits = order(m, 4, MAX_QAM)?;
        if m == 8 {
            return Err(MapError::Order);
        }
        let (wide, high) = (bits.div_ceil(2), bits / 2);
        // the side of the square, or of the square a cross is cut from
        let side = if bits % 2 == 0 { 1 << high } else { 3 << (high - 1) };
        let lattice: Vec<(i32, i32)> = (0..m)
            .map(|l| {
                let of = |first: u32, n: u32| -> i32 {
                    let b: Vec<u32> = (0..n).map(|i| (l >> (bits - 1 - first - 2 * i)) & 1).collect();
                    axis(&b)
                };
                let (x, y) = (of(0, wide), of(1, high));
                if x.abs() < side {
                    (x, y)
                } else {
                    // the outer columns of the rectangle, laid over its top and bottom
                    (x.signum() * y.abs(), y.signum() * (x.abs() - side + (1 << high)))
                }
            })
            .collect();
        let mut cells = vec![None; (side * side) as usize];
        for (l, &(x, y)) in lattice.iter().enumerate() {
            cells[(((y + side - 1) / 2) * side + (x + side - 1) / 2) as usize] = Some(l as u32);
        }
        let p: Vec<_> = lattice.iter().map(|&(x, y)| (f64::from(x), f64::from(y))).collect();
        Self::scaled(&p, bits, |unit| Shape::Lattice { unit, side, cells: cells.clone() })
    }

    /// Amplitude and phase keying on rings, from the inside out. `labels` names the points in that
    /// order, each ring by angle: `M` alone does not say a mapping, so it must be given.
    pub fn apsk(rings: &[Ring], labels: &[u32]) -> Result<Self, MapError> {
        let m: u64 = rings.iter().map(|r| u64::from(r.points)).sum();
        let bits = u32::try_from(m).map_err(|_| MapError::Rings)
            .and_then(|m| order(m, 4, MAX_QAM).map_err(|_| MapError::Rings))?;
        let mut inner = 0.0;
        for r in rings {
            let grows = r.radius > inner && r.radius.is_finite() && r.phase.is_finite();
            if !grows || r.points == 0 {
                return Err(MapError::Rings);
            }
            inner = r.radius;
        }
        let mut p = vec![None; m as usize];
        if labels.len() != p.len() {
            return Err(MapError::Labels);
        }
        let places = rings.iter().flat_map(|r| {
            (0..r.points).map(move |i| {
                let a = r.phase + core::f64::consts::TAU * f64::from(i) / f64::from(r.points);
                (r.radius * a.cos(), r.radius * a.sin())
            })
        });
        for (at, &l) in places.zip(labels) {
            match p.get_mut(l as usize) {
                Some(free @ None) => *free = Some(at),
                _ => return Err(MapError::Labels),
            }
        }
        let p: Vec<_> = p.into_iter().flatten().collect();
        Self::scaled(&p, bits, |_| Shape::Any)
    }

    /// The points, by label.
    pub fn points(&self) -> &[C32] {
        &self.points
    }

    /// Bits a symbol.
    pub fn bits(&self) -> u32 {
        self.bits
    }

    /// The point of a label; the bits above [`Self::bits`] are ignored.
    pub fn point(&self, label: u32) -> C32 {
        self.points[label as usize & (self.points.len() - 1)]
    }

    /// The label of the point nearest to `z`. A sample that is no number gives some label.
    pub fn nearest(&self, z: C32) -> u32 {
        match &self.shape {
            Shape::Lattice { unit, side, cells } => {
                let cell = |v: f32| {
                    let c = (f64::from(v) / unit + f64::from(*side)) / 2.0;
                    (c.floor() as i32).clamp(0, side - 1)
                };
                cells[(cell(z.im) * side + cell(z.re)) as usize]
                    .unwrap_or_else(|| self.nearest_of_all(z))
            }
            Shape::Circle { phase, labels } => {
                let m = labels.len() as f64;
                let turn = (f64::from(z.arg()) - phase) / core::f64::consts::TAU;
                labels[(turn * m).round().rem_euclid(m) as usize % labels.len()]
            }
            Shape::Any => self.nearest_of_all(z),
        }
    }

    /// The same by looking at every point: what [`Self::nearest`] is held to.
    pub fn nearest_of_all(&self, z: C32) -> u32 {
        let mut best = (f32::INFINITY, 0);
        for (l, &p) in self.points.iter().enumerate() {
            let d = (z - p).norm_sqr();
            if d < best.0 {
                best = (d, l as u32);
            }
        }
        best.1
    }

    /// The soft bits of `z` in noise of total power `noise` (both axes), most significant first, by
    /// the max-log rule: (nearest point with a 1 - nearest with a 0, squared distances) / noise.
    /// `out` takes as many as it is long, at most [`Self::bits`].
    pub fn soft(&self, z: C32, noise: f32, out: &mut [f32]) {
        for (i, o) in out.iter_mut().enumerate().take(self.bits as usize) {
            let mut d = [f32::INFINITY; 2];
            for (l, &p) in self.points.iter().enumerate() {
                let b = (l >> (self.bits as usize - 1 - i)) & 1;
                d[b] = d[b].min((z - p).norm_sqr());
            }
            *o = (d[1] - d[0]) / noise;
        }
    }

    /// How near the two nearest points lie.
    pub fn least_distance(&self) -> f64 {
        let to_others = |(i, &p): (usize, &C32)| self.points[..i].iter().map(move |&o| (p - o).norm_sqr()).fold(f32::INFINITY, f32::min);
        f64::from(self.points.iter().enumerate().map(to_others).fold(f32::INFINITY, f32::min)).sqrt()
    }

    /// Over all pairs of points at the least distance: how many bits differ, on average and at most.
    /// (1.0, 1) is a Gray labelling.
    pub fn neighbour_bits(&self) -> (f64, u32) {
        let pairs = || {
            self.points.iter().enumerate().flat_map(|(a, &p)| {
                self.points[..a].iter().enumerate()
                    .map(move |(b, &q)| ((p - q).norm_sqr(), (a ^ b).count_ones()))
            })
        };
        let least = pairs().fold(f32::INFINITY, |m, (d, _)| m.min(d));
        let (mut n, mut sum, mut most) = (0u32, 0u32, 0u32);
        for (_, b) in pairs().filter(|(d, _)| *d < least * 1.01) {
            n += 1;
            sum += b;
            most = most.max(b);
        }
        (f64::from(sum) / f64::from(n), most)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const QAM: [u32; 10] = [4, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];

    fn every() -> Vec<Constellation> {
        let mut all: Vec<_> = QAM.iter().map(|&m| Constellation::qam(m).unwrap()).collect();
        for m in [2, 4, 8, 16, 32, 64] {
            all.push(Constellation::psk(m, 0.3).unwrap());
            all.push(Constellation::ask(m, Levels::Bipolar).unwrap());
            all.push(Constellation::ask(m, Levels::Unipolar).unwrap());
        }
        let labels: Vec<u32> = (0..16).rev().collect();
        all.push(Constellation::apsk(&rings(), &labels).unwrap());
        all
    }

    fn rings() -> [Ring; 2] {
        [Ring { points: 4, radius: 1.0, phase: 0.8 }, Ring { points: 12, radius: 2.7, phase: 0.26 }]
    }

    /// A grid of samples that reaches past the outermost points.
    fn samples() -> impl Iterator<Item = C32> {
        (0..61 * 61).map(|i| C32::new((i % 61) as f32 * 0.061 - 1.83, (i / 61) as f32 * 0.0613 - 1.84))
    }

    #[test]
    fn mean_energy_is_one_and_every_point_is_its_own_nearest() {
        for c in every() {
            let e: f32 = c.points().iter().map(|p| p.norm_sqr()).sum::<f32>() / c.points().len() as f32;
            assert!((e - 1.0).abs() < 1e-5, "{e}");
            assert_eq!(1 << c.bits(), c.points().len());
            for l in 0..c.points().len() as u32 {
                assert_eq!(c.nearest(c.point(l)), l);
                assert_eq!(c.nearest_of_all(c.point(l)), l);
            }
        }
    }

    #[test]
    fn the_quick_nearest_is_as_near_as_the_search_of_all() {
        for c in every() {
            for z in samples() {
                let (quick, all) = (c.point(c.nearest(z)), c.point(c.nearest_of_all(z)));
                let (a, b) = ((z - quick).norm_sqr().sqrt(), (z - all).norm_sqr().sqrt());
                assert!(a <= b + 2e-6, "{} points, {z:?}: {a} against {b}", c.points().len());
            }
        }
    }

    /// The formulas of 3GPP TS 38.211, clauses 5.1.3 to 5.1.5, written out as they stand there.
    #[test]
    fn square_qam_is_the_mapping_of_3gpp() {
        let s = |l: u32, n: u32, i: u32| 1.0 - 2.0 * f64::from((l >> (n - 1 - i)) & 1);
        let near = |p: C32, x: f64, y: f64| {
            assert!((f64::from(p.re) - x).abs() < 1e-6 && (f64::from(p.im) - y).abs() < 1e-6);
        };
        let c = Constellation::qam(4).unwrap();
        for l in 0..4 {
            let k = 2f64.sqrt().recip();
            near(c.point(l), k * s(l, 2, 0), k * s(l, 2, 1));
        }
        let c = Constellation::qam(16).unwrap();
        for l in 0..16 {
            let (k, b) = (10f64.sqrt().recip(), |i| s(l, 4, i));
            near(c.point(l), k * b(0) * (2.0 - b(2)), k * b(1) * (2.0 - b(3)));
        }
        let c = Constellation::qam(64).unwrap();
        for l in 0..64 {
            let (k, b) = (42f64.sqrt().recip(), |i| s(l, 6, i));
            near(c.point(l), k * b(0) * (4.0 - b(2) * (2.0 - b(4))), k * b(1) * (4.0 - b(3) * (2.0 - b(5))));
        }
    }

    #[test]
    fn gray_where_it_can_be_and_measured_where_it_cannot() {
        for m in [4, 16, 64, 256, 1024] {
            assert_eq!(Constellation::qam(m).unwrap().neighbour_bits(), (1.0, 1), "{m}");
        }
        for m in [2, 4, 8, 16, 32, 64] {
            assert_eq!(Constellation::psk(m, 0.0).unwrap().neighbour_bits(), (1.0, 1), "{m}");
            assert_eq!(Constellation::ask(m, Levels::Bipolar).unwrap().neighbour_bits(), (1.0, 1));
        }
        // measured: no labelling of a cross is a Gray one, and the most is at the folded columns
        for (m, mean, most) in [(32, 1.1538, 2), (128, 1.1379, 3), (512, 1.0984, 5), (2048, 1.0640, 7)] {
            let got = Constellation::qam(m).unwrap().neighbour_bits();
            assert!((got.0 - mean).abs() < 1e-4 && got.1 == most, "{m}: {got:?}");
        }
    }

    #[test]
    fn a_cross_is_its_square_without_the_corners() {
        for (m, side, corner) in [(32, 6, 1), (128, 12, 2), (512, 24, 4), (2048, 48, 8)] {
            let c = Constellation::qam(m).unwrap();
            let Shape::Lattice { side: s, cells, .. } = &c.shape else { panic!() };
            assert_eq!(*s, side);
            for (i, cell) in cells.iter().enumerate() {
                let (x, y) = (i as i32 % side, i as i32 / side);
                let out = |v: i32| v < corner || v >= side - corner;
                assert_eq!(cell.is_none(), out(x) && out(y), "{m}: {x} {y}");
            }
        }
    }

    #[test]
    fn identities_between_the_families() {
        let same = |a: &Constellation, b: &Constellation| {
            a.points().iter().zip(b.points()).all(|(p, q)| (*p - *q).norm_sqr() < 1e-10)
        };
        let ask = Constellation::ask(2, Levels::Bipolar).unwrap();
        assert!(same(&ask, &Constellation::psk(2, core::f64::consts::PI).unwrap()));
        let qpsk = Constellation::psk(4, core::f64::consts::FRAC_PI_4).unwrap();
        // the points are those of 4-QAM; the label 01 of the one is the 10 of the other
        let swapped: Vec<_> = [0, 2, 1, 3].map(|l| qpsk.point(l)).map(|p| (p.re.into(), p.im.into())).into();
        assert!(same(&Constellation::qam(4).unwrap(), &Constellation::from_points(&swapped).unwrap()));
        assert_eq!(Constellation::ask(2, Levels::Unipolar).unwrap().point(0), C32::default());
    }

    #[test]
    fn a_soft_bit_has_the_sign_of_the_hard_one_and_grows_as_noise_falls() {
        for c in every().iter().filter(|c| c.bits() <= 6) {
            let mut soft = vec![0.0; c.bits() as usize];
            for z in samples().step_by(7) {
                c.soft(z, 0.5, &mut soft);
                let hard = c.nearest_of_all(z);
                for (i, s) in soft.iter().enumerate() {
                    let bit = (hard >> (c.bits() as usize - 1 - i)) & 1;
                    assert!(if bit == 0 { *s >= 0.0 } else { *s <= 0.0 });
                }
            }
        }
        // BPSK has a closed form: 4 x / noise
        let (c, mut s) = (Constellation::psk(2, 0.0).unwrap(), [0.0]);
        c.soft(C32::new(0.3, 9.0), 0.25, &mut s);
        assert!((s[0] - 4.8).abs() < 1e-3, "{s:?}");
    }

    #[test]
    fn refusals() {
        for m in [0, 1, 3, 8, 12, 8192] {
            assert_eq!(Constellation::qam(m), Err(MapError::Order));
        }
        for m in [0, 1, 6, 128] {
            assert_eq!(Constellation::psk(m, 0.0), Err(MapError::Order));
            assert_eq!(Constellation::ask(m, Levels::Bipolar), Err(MapError::Order));
        }
        assert_eq!(Constellation::psk(4, f64::NAN), Err(MapError::Points));
        assert_eq!(Constellation::from_points(&[(0.0, 0.0); 2]), Err(MapError::Points));
        assert_eq!(Constellation::from_points(&[(1.0, 0.0); 3]), Err(MapError::Order));
        let labels: Vec<u32> = (0..16).collect();
        let bad = |change: fn(&mut [Ring; 2])| {
            let mut r = rings();
            change(&mut r);
            Constellation::apsk(&r, &labels)
        };
        assert_eq!(bad(|r| r[1].radius = 0.5), Err(MapError::Rings));
        assert_eq!(bad(|r| r[1].phase = f64::INFINITY), Err(MapError::Rings));
        assert_eq!(bad(|r| r[0].points = 5), Err(MapError::Rings));
        assert_eq!(bad(|r| (r[0].points, r[1].points) = (0, 16)), Err(MapError::Rings));
        assert_eq!(bad(|r| (r[0].points, r[1].points) = (u32::MAX, 17)), Err(MapError::Rings));
        assert_eq!(Constellation::apsk(&rings(), &labels[1..]), Err(MapError::Labels));
        assert_eq!(Constellation::apsk(&rings(), &[3; 16]), Err(MapError::Labels));
        assert_eq!(Constellation::apsk(&rings(), &[99; 16]), Err(MapError::Labels));
        // a sample that is no number is answered, not a panic
        for c in every() {
            assert!(c.nearest(C32::new(f32::NAN, f32::INFINITY)) < c.points().len() as u32);
        }
    }
}
