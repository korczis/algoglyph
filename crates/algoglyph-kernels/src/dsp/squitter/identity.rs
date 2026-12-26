//! Who an aircraft says it is: the callsign it gives, and the squawk its pilot set. The squawk is
//! ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD 3-clause; NOTICE.md).

use super::{field, gather};

/// The six-bit characters of a callsign; `?` stands where the code has none.
const CHARACTERS: &[u8; 64] = b"?ABCDEFGHIJKLMNOPQRSTUVWXYZ????? ???????????????0123456789??????";

/// The eight characters from bit `from` of a frame.
pub(super) fn callsign(f: &[u8], from: usize) -> [u8; 8] {
    core::array::from_fn(|i| CHARACTERS[field(f, from + 6 * i, 6) as usize])
}

/// The squawk of a 13-bit identity code: C1 A1 C2 A2 C4 A4 - B1 D1 B2 D2 B4 D4.
pub(super) fn squawk(code: u32) -> u16 {
    let digits = [[7, 9, 11], [1, 3, 5], [8, 10, 12], [0, 2, 4]];
    digits.iter().fold(0, |v, d| 10 * v + gather(code, d) as u16)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_squawk_is_its_four_digits() {
        let mut all: Vec<u16> = (0..1 << 13).filter(|c| c & 0x40 == 0).map(squawk).collect();
        all.sort_unstable();
        all.dedup();
        assert_eq!((all.len(), all[0], all[4095]), (4096, 0, 7777));
        assert!(all.iter().all(|s| [1, 10, 100, 1000].iter().all(|d| s / d % 10 < 8)));
        assert_eq!(squawk(0x0AAA), 7700);
    }
}
