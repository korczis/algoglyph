//! The CRC-24 parity of a frame, and the repair of one damaged bit.

use super::{field, LONG};

/// The CRC's generator polynomial, x^24 and all.
pub const GENERATOR: u32 = 0x1FF_F409;

const CRC: [u32; 256] = {
    let mut table = [0; 256];
    let mut i = 0;
    while i < 256 {
        let mut crc = (i as u32) << 16;
        let mut b = 0;
        while b < 8 {
            crc <<= 1;
            if crc & 0x100_0000 != 0 {
                crc ^= GENERATOR;
            }
            b += 1;
        }
        table[i] = crc;
        i += 1;
    }
    table
};

/// The CRC-24 remainder of `bytes`.
pub fn crc24(bytes: &[u8]) -> u32 {
    bytes.iter().fold(0, |crc, &b| {
        ((crc << 8) & 0xFF_FFFF) ^ CRC[((crc >> 16) as u8 ^ b) as usize]
    })
}

/// The parity a frame carries against the one its bits give: 0 for an undamaged squitter.
pub fn syndrome(frame: &[u8]) -> u32 {
    let (data, parity) = frame.split_at(frame.len() - 3);
    crc24(data) ^ field(parity, 0, 24)
}

/// The bit whose damage alone leaves `syndrome` in a long frame, counted from the first.
pub fn damaged_bit(syndrome: u32) -> Option<usize> {
    // the last bit leaves 1, and each bit before it leaves the next power of x
    let mut left = 1;
    for bit in (0..8 * LONG).rev() {
        if left == syndrome {
            return Some(bit);
        }
        left <<= 1;
        if left & 0x100_0000 != 0 {
            left ^= GENERATOR;
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::tests::hex;
    use crate::dsp::squitter::Message;

    #[test]
    fn a_damaged_bit_is_located_and_two_are_not_taken_for_one() {
        let good = hex("8D4840D6202CC371C32CE0576098");
        let flip = |f: &mut [u8], i: usize| f[i / 8] ^= 0x80 >> (i % 8);
        for i in 0..112 {
            let mut f = good.clone();
            flip(&mut f, i);
            assert_eq!(damaged_bit(syndrome(&f)), Some(i));
            assert_eq!(Message::read(&f), None, "a damaged frame is not read");
            for j in 0..i {
                let mut g = f.clone();
                flip(&mut g, j);
                assert_eq!(damaged_bit(syndrome(&g)), None, "{i} and {j}");
            }
        }
        assert_eq!(damaged_bit(0), None);
    }
}
