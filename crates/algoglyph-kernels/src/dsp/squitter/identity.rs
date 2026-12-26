//! Who an aircraft says it is: the callsign it gives, and the squawk its pilot set. The squawk is
//! ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD 3-clause; NOTICE.md).

use super::{field, gather};

/// The six-bit characters of a callsign; `?` stands where the code has none.
const CHARACTERS: &[u8; 64] = b"?ABCDEFGHIJKLMNOPQRSTUVWXYZ????? ???????????????0123456789??????";

/// The eight characters from bit `from` of a frame.
pub(super) fn callsign(f: &[u8], from: usize) -> [u8; 8] {
    core::array::from_fn(|i| CHARACTERS[field(f, from + 6 * i, 6) as usize])
}

/// The callsign in the message of a Comm-B reply, when it is one. The format does not say which of a
/// transponder's registers it carries, so the message must be a callsign in every part: the register's
/// own number, 2,0, in its first eight bits; then two letters or digits or more, and nothing but
/// spaces after them. Bits at random pass once in 20 000.
pub(super) fn comm_b_callsign(f: &[u8]) -> Option<[u8; 8]> {
    let name = callsign(f, 40);
    let len = name.iter().take_while(|c| c.is_ascii_alphanumeric()).count();
    let whole = len >= 2 && name[len..].iter().all(|&c| c == b' ');
    (field(f, 32, 8) == 0x20 && whole).then_some(name)
}

/// The squawk of a 13-bit identity code: C1 A1 C2 A2 C4 A4 - B1 D1 B2 D2 B4 D4.
pub(super) fn squawk(code: u32) -> u16 {
    let digits = [[7, 9, 11], [1, 3, 5], [8, 10, 12], [0, 2, 4]];
    digits.iter().fold(0, |v, d| 10 * v + gather(code, d) as u16)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::tests::hex;

    #[test]
    fn a_comm_b_reply_gives_a_callsign_only_when_all_of_it_is_one() {
        // the published example, and other registers from the same book
        let own = hex("A000083E202CC371C31DE0AA1CCF");
        assert_eq!(comm_b_callsign(&own), Some(*b"KLM1017 "));
        for other in ["A0000638FA81C10000000081A92F", "A0001838E519F33160240142D7FA", "A8001EBCFFFB23286004A73F6A5B"] {
            assert_eq!(comm_b_callsign(&hex(other)), None, "{other}");
        }
        let with = |register: u8, text: &[u8; 8]| {
            let code = |c: u8| CHARACTERS.iter().position(|&x| x == c).unwrap() as u64;
            let bits = text.iter().fold(u64::from(register), |v, &c| v << 6 | code(c));
            let mut f = own.clone();
            f[4..11].copy_from_slice(&bits.to_be_bytes()[1..]);
            comm_b_callsign(&f)
        };
        for text in [b"N1      ", b"ABCD1234"] {
            assert_eq!(with(0x20, text), Some(*text));
            assert_eq!(with(0x21, text), None);
        }
        for text in [b"        ", b"A       ", b" KLM1017", b"KLM 1017", b"KLM10?7 ", b"KLM1017?"] {
            assert_eq!(with(0x20, text), None);
        }
    }

    #[test]
    fn bits_at_random_are_hardly_ever_a_callsign() {
        let mut s = 0x9E37_79B9_7F4A_7C15u64;
        let mut f = [0; 14];
        let taken = (0..1_000_000).filter(|_| {
            s ^= s << 13;
            s ^= s >> 7;
            s ^= s << 17;
            f[4..12].copy_from_slice(&s.to_be_bytes());
            comm_b_callsign(&f).is_some()
        });
        assert!(taken.count() < 100);
    }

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
