//! Heights: the 13-bit code of a reply, the 12-bit one of a squitter, and Gillham's code in both.
//! The code is ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD 3-clause; NOTICE.md).

use super::gather;

/// An altitude and what measured it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Altitude {
    pub feet: f64,
    /// Height above the ellipsoid by satellite, not by air pressure.
    pub gnss: bool,
}

pub(super) fn altitude(code: u32, gnss: bool) -> Option<Altitude> {
    let feet = if gnss {
        // metres; 0 says there is none
        (code != 0).then(|| f64::from(code) / 0.3048)
    } else {
        // the 13 bits of a reply without the one that says metres
        return altitude_13((code >> 6) << 7 | (code & 0x3F));
    };
    feet.map(|feet| Altitude { feet, gnss })
}

/// The height a 13-bit code gives: C1 A1 C2 A2 C4 A4 M B1 Q B2 D2 B4 D4.
pub(super) fn altitude_13(code: u32) -> Option<Altitude> {
    let feet = if code & 0x40 != 0 {
        None // metres, which nobody has said how to count
    } else if code & 0x10 != 0 {
        // Q says steps of 25 ft in the eleven bits left
        let n = ((code >> 7) << 5) | ((code >> 1) & 0x10) | (code & 0xF);
        Some(f64::from(n) * 25.0 - 1000.0)
    } else {
        gillham(code)
    };
    feet.map(|feet| Altitude { feet, gnss: false })
}

/// Gillham's code: hundreds of feet in two Gray codes, one of 500 ft and one of 100 ft within it.
/// `None` for a code no height has.
fn gillham(code: u32) -> Option<f64> {
    let plain = |gray: u32| (0..8).fold(0, |v, k| v ^ (gray >> k));
    // D2 D4 A1 A2 A4 B1 B2 B4, and C1 C2 C4
    let fives = plain(gather(code, &[2, 0, 11, 9, 7, 5, 3, 1]));
    let ones = match plain(gather(code, &[12, 10, 8])) {
        n @ 1..=4 => n,
        7 => 5,
        _ => return None,
    };
    // the hundreds count back in every other step of 500
    let ones = if fives % 2 == 1 { 6 - ones } else { ones };
    Some(f64::from(500 * fives + 100 * ones) - 1300.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_hundred_feet_has_one_gillham_code_and_neighbours_differ_in_one_bit() {
        let mut codes: Vec<(i64, u32)> = (0..1 << 13)
            .filter(|c| c & 0x50 == 0)
            .filter_map(|c| altitude_13(c).map(|a| (a.feet as i64, c)))
            .collect();
        codes.sort_unstable();
        assert_eq!((codes.len(), codes[0].0, codes[codes.len() - 1].0), (1280, -1200, 126_700));
        for w in codes.windows(2) {
            assert_eq!(w[1].0 - w[0].0, 100);
            assert_eq!((w[0].1 ^ w[1].1).count_ones(), 1, "{w:?}");
        }
        assert_eq!(altitude_13(0x40), None, "metres");
        assert_eq!(altitude_13(0), None);
        // the 12 bits of a squitter are the 13 of a reply without the metres
        for (feet, c) in codes.iter().copied() {
            let short = (c >> 7) << 6 | (c & 0x3F);
            assert_eq!(altitude(short, false).map(|a| a.feet as i64), Some(feet));
        }
    }

    #[test]
    fn a_height_that_is_not_there_is_none() {
        assert_eq!(altitude(0, false), None);
        assert_eq!(altitude(0, true), None);
        let m = altitude(1000, true).unwrap();
        assert!(m.gnss && (m.feet - 3280.84).abs() < 0.01);
    }
}
