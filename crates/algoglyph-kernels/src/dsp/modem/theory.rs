//! The symbol error rates that theory gives in white noise, by Es/N0 as a plain ratio. Proakis and
//! Salehi, Digital Communications, 5th ed., chapter 4, unless it says otherwise.

use core::f64::consts::{FRAC_PI_2, PI};

use super::map::Constellation;

/// What a measured rate is held against.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Expected {
    /// The rate itself.
    Exact(f64),
    /// The rate as noise grows weak; near it before.
    Near(f64),
    /// A bound from above.
    AtMost(f64),
    /// No closed form for this receiver: why.
    Unknown(&'static str),
}

/// The integral of `f` from `a` to `b` by Simpson's rule on 2000 pieces.
fn integral(a: f64, b: f64, f: impl Fn(f64) -> f64) -> f64 {
    let n = 2000;
    let h = (b - a) / f64::from(n);
    let sum: f64 = (0..=n).map(|i| {
        f(a + h * f64::from(i)) * if i == 0 || i == n { 1.0 } else if i % 2 == 1 { 4.0 } else { 2.0 }
    }).sum();
    sum * h / 3.0
}

/// The mean of e^(-x / sin^2 a) over 0 to `to`, times `to` / pi: Craig's form (1991).
fn craig(x: f64, to: f64) -> f64 {
    integral(0.0, to, |a| if a == 0.0 { 0.0 } else { (-x / a.sin().powi(2)).exp() }) / PI
}

/// The tail of the normal distribution beyond `x`, not below 0.
pub fn q(x: f64) -> f64 {
    craig(x * x / 2.0, FRAC_PI_2)
}

/// `m` levels `step` apart, read by the nearest.
pub fn levels(m: u32, step: f64, es: f64) -> f64 {
    2.0 * (1.0 - 1.0 / f64::from(m)) * q(step * (es / 2.0).sqrt())
}

/// `m` phases, the carrier known.
pub fn phases(m: u32, es: f64) -> f64 {
    let m = f64::from(m);
    craig(es * (PI / m).sin().powi(2), PI - PI / m)
}

/// `m` phases by the step from the symbol before: Pawula, Rice and Roberts (1982).
pub fn phase_steps(m: u32, es: f64) -> f64 {
    let (s, c) = (PI / f64::from(m)).sin_cos();
    s / (2.0 * PI) * integral(-FRAC_PI_2, FRAC_PI_2, |a| {
        let d = 1.0 - c * a.cos();
        (-es * d).exp() / d
    })
}

/// A square of `m` points.
pub fn square(m: u32, es: f64) -> f64 {
    let one = levels(f64::from(m).sqrt() as u32, (6.0 / (f64::from(m) - 1.0)).sqrt(), es);
    1.0 - (1.0 - one).powi(2)
}

/// `m` orthogonal signals, no phase known: the chance that none of the others is stronger, over the
/// strength of the right one. Not the alternating sum of equation 4.5-44, which loses all its digits
/// for a large `m`.
pub fn orthogonal(m: u32, es: f64) -> f64 {
    let a = (2.0 * es).sqrt();
    // e^-x I0(x), as the mean of e^(x (cos t - 1)) over the circle
    let bessel = |x: f64| (0..200).map(|k| (x * ((2.0 * PI * f64::from(k) / 200.0).cos() - 1.0)).exp()).sum::<f64>() / 200.0;
    integral((a - 9.0).max(0.0), a + 9.0, |r| {
        // 1 - (1 - e^(-r^2/2))^(m-1), without losing a small one
        let miss = -(f64::from(m - 1) * (-(-r * r / 2.0).exp()).ln_1p()).exp_m1();
        miss * r * (-(r - a).powi(2) / 2.0).exp() * bessel(r * a)
    })
}

/// Any constellation: each point against each other, added up. Never less than the rate.
pub fn union(c: &Constellation, es: f64) -> f64 {
    let points = c.points();
    // pairs beyond this add less than 1e-14 of an error each
    let far = 60.0 / es;
    let mut near: Vec<f64> = Vec::new();
    for (i, &p) in points.iter().enumerate() {
        near.extend(points[..i].iter().map(|&o| f64::from((p - o).norm_sqr())).filter(|d| *d / 2.0 < far));
    }
    // Q falls fast: distances alike to 1e-4 share one value
    near.sort_by(f64::total_cmp);
    let shared: f64 = near.chunk_by(|a, b| b - a < 1e-4 * b)
        .map(|g| g.len() as f64 * q((g[0] * es / 2.0).sqrt())).sum();
    (2.0 * shared / points.len() as f64).min(1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn near(a: f64, b: f64, by: f64) {
        assert!((a / b - 1.0).abs() < by, "{a} against {b}");
    }

    #[test]
    fn the_tail_is_that_of_the_tables() {
        // Abramowitz and Stegun, table 26.1
        for (x, tail) in [(1.0, 0.158_655_253_9), (2.0, 0.022_750_131_9), (3.0, 1.349_898_03e-3), (5.0, 2.866_515_7e-7)] {
            near(q(x), tail, 1e-6);
        }
        near(q(0.0), 0.5, 1e-3);
    }

    #[test]
    fn the_formulas_agree_where_they_meet() {
        for es in [1.0, 4.0, 12.0] {
            // 2 phases are 2 levels, 4 phases a square of 4
            near(phases(2, es), q((2.0 * es).sqrt()), 1e-6);
            near(levels(2, 2.0, es), phases(2, es), 1e-6);
            near(phases(4, es), square(4, es), 1e-6);
            near(phase_steps(2, es), 0.5 * (-es).exp(), 1e-9);
            near(orthogonal(2, es), 0.5 * (-es / 2.0).exp(), 1e-6);
            // the alternating sum, while it holds
            for m in [4u32, 8, 16] {
                let (mut sum, mut choose) = (0.0, 1.0);
                for k in 1..m {
                    let k = f64::from(k);
                    choose *= (f64::from(m) - k) / k;
                    sum -= choose * (-1f64).powi(k as i32) / (k + 1.0) * (-es * k / (k + 1.0)).exp();
                }
                near(orthogonal(m, es), sum, 1e-6);
            }
        }
    }

    #[test]
    fn the_union_is_a_bound_that_closes_in() {
        for m in [4, 16, 64, 256] {
            let c = Constellation::qam(m).unwrap();
            for es in [10.0, 100.0, 1000.0] {
                let (bound, exact) = (union(&c, es), square(m, es));
                assert!(bound >= exact.min(1.0) * 0.999, "{m} {es}: {bound} {exact}");
                if exact < 1e-3 && exact > 1e-12 {
                    near(bound, exact, 0.02);
                }
            }
        }
        assert_eq!(union(&Constellation::qam(1024).unwrap(), 0.1), 1.0);
    }
}
