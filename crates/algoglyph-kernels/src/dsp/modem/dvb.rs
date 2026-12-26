//! The amplitude and phase keyings of DVB-S2 and DVB-S2X, whose rings, angles and labels no formula
//! gives. Read from ETSI EN 302 307-1 V1.4.1 (2014-11), clauses 5.4.3 and 5.4.4, and ETSI EN 302 307-2
//! V1.4.1 (2024-08), clauses 5.4.5 to 5.4.7. The radii depend on the code rate.

use core::f64::consts::PI;

use super::map::{Constellation, MapError, Ring};

/// Points by ring and angle: ring from 1, and the angle over pi as a fraction. They stand in the order
/// of the label without its two bits `sign_i` and `sign_q`, which turn over the signs of I and Q.
struct Mirrored {
    points: u32,
    sign_i: u32,
    sign_q: u32,
    rows: &'static [(u8, u16, u16)],
    /// Code rates, and the radii of the rings over the innermost, which is 1.
    radii: &'static [(&'static str, &'static [f64])],
}

const TABLES: [Mirrored; 6] = [
    // Part 1, figure 11 and table 9
    Mirrored { points: 16, sign_i: 1, sign_q: 0, rows: &[(2, 1, 4), (2, 1, 12), (2, 5, 12), (1, 1, 4)],
        radii: &[("2/3", &[1.0, 3.15]), ("3/4", &[1.0, 2.85]), ("4/5", &[1.0, 2.75]), ("5/6", &[1.0, 2.70]), ("8/9", &[1.0, 2.60]), ("9/10", &[1.0, 2.57])] },
    // Part 2, tables 13a and 13b
    Mirrored { points: 64, sign_i: 2, sign_q: 3, rows: &[
        (1, 1, 16), (1, 3, 16), (1, 7, 16), (1, 5, 16), (2, 1, 16), (2, 3, 16), (2, 7, 16), (2, 5, 16),
        (4, 1, 16), (4, 3, 16), (4, 7, 16), (4, 5, 16), (3, 1, 16), (3, 3, 16), (3, 7, 16), (3, 5, 16),
        ], radii: &[("128/180", &[1.0, 1.88, 2.72, 3.95])] },
    // Part 2, tables 13c and 13d
    Mirrored { points: 64, sign_i: 3, sign_q: 5, rows: &[
        (2, 25, 16), (4, 7, 4), (2, 27, 16), (3, 7, 4), (4, 31, 20), (4, 33, 20), (3, 31, 20), (3, 33, 20),
        (1, 13, 8), (4, 37, 20), (2, 29, 16), (3, 37, 20), (1, 15, 8), (4, 39, 20), (2, 31, 16), (3, 39, 20),
        ], radii: &[("7/9", &[1.0, 2.2, 3.6, 5.2]), ("4/5", &[1.0, 2.2, 3.6, 5.2]), ("5/6", &[1.0, 2.2, 3.5, 5.0])] },
    // Part 2, tables 13e and 13f
    Mirrored { points: 64, sign_i: 1, sign_q: 0, rows: &[
        (4, 1, 4), (4, 13, 28), (4, 1, 28), (1, 1, 4), (4, 9, 28), (4, 11, 28), (3, 1, 20), (2, 1, 12),
        (4, 5, 28), (3, 9, 20), (4, 3, 28), (2, 5, 12), (3, 1, 4), (3, 7, 20), (3, 3, 20), (2, 1, 4),
        ], radii: &[("132/180", &[1.0, 2.4, 4.3, 7.0])] },
    // Part 2, tables 14a and 14b
    Mirrored { points: 128, sign_i: 5, sign_q: 6, rows: &[
        (1, 83, 1260), (6, 11, 105), (6, 37, 1680), (6, 11, 168), (2, 121, 2520), (3, 23, 280), (5, 19, 720), (4, 61, 720),
        (1, 103, 560), (6, 61, 420), (6, 383, 1680), (6, 929, 5040), (2, 113, 560), (3, 169, 1008), (5, 563, 2520), (4, 139, 840),
        (1, 243, 560), (6, 1993, 5040), (6, 43, 90), (6, 73, 168), (2, 1139, 2520), (3, 117, 280), (5, 341, 720), (4, 349, 840),
        (1, 177, 560), (6, 1789, 5040), (6, 49, 180), (6, 53, 168), (2, 167, 560), (3, 239, 720), (5, 199, 720), (4, 281, 840),
        ], radii: &[("135/180", &[1.0, 1.715, 2.118, 2.681, 2.75, 3.819]), ("140/180", &[1.0, 1.715, 2.118, 2.681, 2.75, 3.733])] },
    // Part 2, tables 15a to 15c: each ring in table 15b's order, eight angles in table 15c's
    Mirrored { points: 256, sign_i: 3, sign_q: 4, rows: &[
        (1, 1, 32), (1, 3, 32), (1, 7, 32), (1, 5, 32), (1, 15, 32), (1, 13, 32), (1, 9, 32), (1, 11, 32),
        (2, 1, 32), (2, 3, 32), (2, 7, 32), (2, 5, 32), (2, 15, 32), (2, 13, 32), (2, 9, 32), (2, 11, 32),
        (4, 1, 32), (4, 3, 32), (4, 7, 32), (4, 5, 32), (4, 15, 32), (4, 13, 32), (4, 9, 32), (4, 11, 32),
        (3, 1, 32), (3, 3, 32), (3, 7, 32), (3, 5, 32), (3, 15, 32), (3, 13, 32), (3, 9, 32), (3, 11, 32),
        (8, 1, 32), (8, 3, 32), (8, 7, 32), (8, 5, 32), (8, 15, 32), (8, 13, 32), (8, 9, 32), (8, 11, 32),
        (7, 1, 32), (7, 3, 32), (7, 7, 32), (7, 5, 32), (7, 15, 32), (7, 13, 32), (7, 9, 32), (7, 11, 32),
        (5, 1, 32), (5, 3, 32), (5, 7, 32), (5, 5, 32), (5, 15, 32), (5, 13, 32), (5, 9, 32), (5, 11, 32),
        (6, 1, 32), (6, 3, 32), (6, 7, 32), (6, 5, 32), (6, 15, 32), (6, 13, 32), (6, 9, 32), (6, 11, 32),
        ], radii: &[
            ("116/180", &[1.0, 1.791, 2.405, 2.980, 3.569, 4.235, 5.078, 6.536]),
            ("124/180", &[1.0, 1.791, 2.405, 2.980, 3.569, 4.235, 5.078, 6.536]),
            ("128/180", &[1.0, 1.794, 2.409, 2.986, 3.579, 4.045, 4.6, 5.4]),
            ("135/180", &[1.0, 1.794, 2.409, 2.986, 3.579, 4.045, 4.5, 5.2]),
        ] },
];

/// 32APSK by angle, ring after ring: part 1, figure 12. Its outer ring has no mirrored labels.
const LABELS_32: [u32; 32] = [
    0b10001, 0b10101, 0b10111, 0b10011,
    0b10000, 0b00000, 0b00001, 0b00101, 0b00100, 0b10100, 0b10110, 0b00110, 0b00111, 0b00011, 0b00010, 0b10010,
    0b11000, 0b01000, 0b11001, 0b01001, 0b01101, 0b11101, 0b01100, 0b11100, 0b11110, 0b01110, 0b11111, 0b01111, 0b01011, 0b11011, 0b01010, 0b11010,
];
/// Its radii: part 1, table 10.
const RADII_32: [(&str, f64, f64); 5] = [("3/4", 2.84, 5.27), ("4/5", 2.72, 4.87), ("5/6", 2.64, 4.64), ("8/9", 2.54, 4.33), ("9/10", 2.53, 4.30)];

/// The constellation of `points` for a code rate as the standards write it. `Rings` when they have none.
pub fn apsk(points: u32, code: &str) -> Result<Constellation, MapError> {
    if points == 32 {
        let &(_, r2, r3) = RADII_32.iter().find(|r| r.0 == code).ok_or(MapError::Rings)?;
        let ring = |points, radius, phase| Ring { points, radius, phase };
        return Constellation::apsk(&[ring(4, 1.0, PI / 4.0), ring(12, r2, PI / 12.0), ring(16, r3, 0.0)], &LABELS_32);
    }
    let (table, radii) = TABLES.iter().filter(|t| t.points == points)
        .find_map(|t| t.radii.iter().find(|r| r.0 == code).map(|r| (t, r.1))).ok_or(MapError::Rings)?;
    let all: Vec<(f64, f64)> = (0..points).map(|label| {
        // the label without its sign bits
        let (low, high) = (table.sign_i.min(table.sign_q), table.sign_i.max(table.sign_q));
        let less = |l: u32, bit: u32| (l >> (bit + 1) << bit) | (l & ((1 << bit) - 1));
        let (ring, n, d) = table.rows[less(less(label, high), low) as usize];
        let (s, c) = (PI * f64::from(n) / f64::from(d)).sin_cos();
        let sign = |bit: u32| 1.0 - 2.0 * f64::from(label >> bit & 1);
        let r = radii[usize::from(ring) - 1];
        (r * c * sign(table.sign_i), r * s * sign(table.sign_q))
    }).collect();
    Constellation::from_points(&all)
}

/// Every table: its points and code rate.
pub fn every() -> impl Iterator<Item = (u32, &'static str)> {
    let mirrored = TABLES.iter().flat_map(|t| t.radii.iter().map(|r| (t.points, r.0)));
    mirrored.chain(RADII_32.iter().map(|r| (32, r.0)))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Rows of the standards' other columns, as printed.
    #[test]
    fn points_stand_where_the_standards_print_them() {
        for (m, code, label, radius, over_pi) in [
            (16, "2/3", 0b1100, 1.0, 0.25), (16, "2/3", 0b0111, 3.15, 13.0 / 12.0), (16, "3/4", 0b1001, 2.85, 19.0 / 12.0),
            (32, "3/4", 0b11000, 5.27, 0.0), (32, "3/4", 0b01101, 5.27, 0.5), (32, "4/5", 0b00110, 2.72, 1.25), (32, "9/10", 0b10011, 1.0, 1.75),
            (64, "128/180", 0b101110, 3.95, 23.0 / 16.0), (64, "128/180", 0b111100, 2.72, 17.0 / 16.0),
            (64, "7/9", 0b000000, 2.2, 25.0 / 16.0), (64, "7/9", 0b110100, 1.0, 1.0 / 8.0), (64, "5/6", 0b111111, 3.5, 19.0 / 20.0),
            (64, "132/180", 0b001010, 7.0, 27.0 / 28.0), (64, "132/180", 0b101111, 2.4, 17.0 / 12.0),
            (128, "135/180", 0b0100001, 3.819, 94.0 / 105.0), (128, "140/180", 0b1011111, 2.681, 1399.0 / 840.0),
            (256, "116/180", 0b10000000, 6.536, 1.0 / 32.0), (256, "135/180", 0b01110101, 2.409, 2.0 - 13.0 / 32.0), (256, "124/180", 0b01001010, 2.980, 25.0 / 32.0),
        ] {
            let c = apsk(m, code).unwrap();
            let least = c.points().iter().fold(f32::INFINITY, |a, p| a.min(p.norm_sqr())).sqrt();
            let p = c.point(label);
            let what = format!("{m} {code} {label:b}");
            assert!((f64::from(p.norm_sqr().sqrt() / least) - radius).abs() < 1e-5, "{what}");
            let turn = (f64::from(p.arg()) / PI - over_pi).rem_euclid(2.0);
            assert!(turn.min(2.0 - turn) < 1e-5, "{what}: {turn}");
        }
    }

    #[test]
    fn every_table_has_distinct_points_and_nothing_else_is_answered() {
        assert_eq!(every().count(), 6 + 1 + 3 + 1 + 2 + 4 + 5);
        for (m, code) in every() {
            let c = apsk(m, code).unwrap();
            assert_eq!(c.points().len() as u32, m);
            for (l, &p) in c.points().iter().enumerate() {
                assert_eq!(c.nearest(p), l as u32, "{m} {code}");
            }
        }
        for (m, code) in [(16, "1/2"), (32, "1/2"), (8, "2/3")] {
            assert_eq!(apsk(m, code), Err(MapError::Rings));
        }
    }
}
