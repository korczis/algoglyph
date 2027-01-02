//! Frames of HDLC in a stream of bits: what packet radio (AX.25), AIS and many telemetry links send.
//! A frame stands between flags of 01111110; after five ones the sender puts a zero, so that no flag
//! can lie inside; bytes go lowest bit first; the last two are the check of ISO/IEC 13239 (CRC-16/X.25).
//! On the air a zero is a change and a one is none (NRZI), so it does not matter which tone is which.

/// What the check leaves over an undamaged frame, its own two bytes included.
const WHOLE: u16 = 0xF0B8;

/// The check of `bytes`, before the sender turns its bits over.
pub fn check(bytes: &[u8]) -> u16 {
    bytes.iter().fold(0xFFFF, |crc, &b| {
        (0..8).fold(crc ^ u16::from(b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0x8408 } else { c >> 1 })
    })
}

/// Finds the frames in bits as they come. It gives only frames whose check is right, and counts the rest.
#[derive(Clone, Debug)]
pub struct Frames {
    least: usize,
    most: usize,
    last: bool,
    /// Ones in a row, the present bit included.
    ones: u32,
    /// Between flags; and the bits since the last one.
    open: bool,
    bits: usize,
    bytes: Vec<u8>,
    damaged: u64,
}

impl Frames {
    /// Frames of `least` to `most` bytes, without the check. `None` where no frame could pass.
    pub fn new(least: usize, most: usize) -> Option<Self> {
        (least >= 1 && most >= least).then(|| Self {
            least,
            most,
            last: false,
            ones: 0,
            open: false,
            bits: 0,
            bytes: Vec::new(),
            damaged: 0,
        })
    }

    /// Frames of a right length whose check was wrong: a station is there, and is not read.
    pub fn damaged(&self) -> u64 {
        self.damaged
    }

    /// Takes soft bits (only their sign counts) and gives each whole frame, without its check.
    pub fn process(&mut self, soft: &[f32], mut frame: impl FnMut(&[u8])) {
        for &v in soft {
            let level = v > 0.0;
            let one = level == self.last;
            self.last = level;
            if one {
                self.ones += 1;
                match self.ones {
                    1..=5 => self.push(true),
                    6 => {}
                    // seven ones: the sender gave the frame up, or nobody sends
                    _ => self.open = false,
                }
                continue;
            }
            match core::mem::take(&mut self.ones) {
                5 => {} // the zero the sender put in
                6 => self.flag(&mut frame),
                _ => self.push(false),
            }
        }
    }

    fn push(&mut self, bit: bool) {
        if !self.open {
            return;
        }
        // the flag that ends a frame has put six bits of its own here before it is known
        if self.bits == 8 * (self.most + 2) + 6 {
            self.open = false;
            return;
        }
        if self.bits % 8 == 0 {
            self.bytes.push(0);
        }
        self.bytes[self.bits / 8] |= u8::from(bit) << (self.bits % 8);
        self.bits += 1;
    }

    fn flag(&mut self, frame: &mut impl FnMut(&[u8])) {
        // of the flag itself its zero and five ones were taken for bits of the frame
        let bits = self.bits.saturating_sub(6);
        let n = bits / 8;
        if self.open && bits % 8 == 0 && n >= self.least + 2 {
            if check(&self.bytes[..n]) == WHOLE {
                frame(&self.bytes[..n - 2]);
            } else {
                self.damaged += 1;
            }
        }
        (self.open, self.bits) = (true, 0);
        self.bytes.clear();
    }
}

/// The levels a sender would key for `frame`: `flags` flags, the frame with its check, and a flag.
pub fn levels(frame: &[u8], flags: usize) -> Vec<bool> {
    let mut bits = [false, true, true, true, true, true, true, false].repeat(flags);
    let mut ones = 0;
    for b in frame.iter().copied().chain((!check(frame)).to_le_bytes()) {
        for i in 0..8 {
            let one = b >> i & 1 == 1;
            bits.push(one);
            ones = if one { ones + 1 } else { 0 };
            if ones == 5 {
                bits.push(false);
                ones = 0;
            }
        }
    }
    bits.extend([false, true, true, true, true, true, true, false]);
    let mut level = false;
    bits.iter().map(|&one| { level ^= !one; level }).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn soft(levels: &[bool]) -> Vec<f32> {
        levels.iter().map(|&l| if l { 0.8 } else { -0.8 }).collect()
    }
    fn read(frames: &mut Frames, soft: &[f32]) -> Vec<Vec<u8>> {
        let mut got = Vec::new();
        frames.process(soft, |f| got.push(f.to_vec()));
        got
    }

    #[test]
    fn the_check_is_the_published_one() {
        // the check value of CRC-16/X-25 in the catalogue of parametrised CRC algorithms
        assert_eq!(!check(b"123456789"), 0x906E);
    }

    #[test]
    fn frames_are_read_whatever_they_hold_and_however_they_are_cut() {
        // all ones and flags inside need the most stuffing; a shared flag stands between the two
        let sent: [Vec<u8>; 4] = [vec![0xFF; 40], vec![0x7E; 33], (0..=255).collect(), vec![0; 17]];
        for turned in [false, true] {
            let mut air = Vec::new();
            for f in &sent {
                air.extend(soft(&levels(f, 3)));
            }
            if turned {
                air.iter_mut().for_each(|v| *v = -*v);
            }
            for cut in [1, 7, air.len()] {
                let mut frames = Frames::new(15, 256).unwrap();
                let got: Vec<_> = air.chunks(cut).flat_map(|c| read(&mut frames, c)).collect();
                assert_eq!(got, sent, "turned {turned}, cut {cut}");
                assert_eq!(frames.damaged(), 0);
            }
        }
    }

    #[test]
    fn one_wrong_bit_anywhere_in_a_line_of_text_gives_no_wrong_frame() {
        let sent = b"ONE WRONG BIT MUST NEVER PASS".to_vec();
        let air = soft(&levels(&sent, 2));
        for i in 0..air.len() {
            let mut hurt = air.clone();
            hurt[i] = -hurt[i];
            let mut frames = Frames::new(15, 256).unwrap();
            // the first flag's own bits may go wrong: the second still opens the frame
            let got = read(&mut frames, &hurt);
            assert!(got.is_empty() || got == [sent.clone()], "bit {i}: {got:?}");
            assert_eq!(read(&mut frames, &air), std::slice::from_ref(&sent), "the next frame after bit {i}");
        }
    }

    #[test]
    fn a_wrong_bit_that_makes_a_flag_can_end_a_frame_early() {
        // the check holds within a frame: these bytes hold a shorter one with its check, 8D 3C, and
        // one wrong level turns the 66 behind it, 01100110 on the air, into a flag
        let sent = [&[0u8; 15][..], &[0x8D, 0x3C, 0x66]].concat();
        let mut air = soft(&levels(&sent, 2));
        air[16 + 17 * 8 + 3] *= -1.0;
        let mut frames = Frames::new(15, 256).unwrap();
        assert_eq!(read(&mut frames, &air), [vec![0u8; 15]]);
    }

    #[test]
    fn a_damaged_frame_is_counted_and_a_short_or_long_one_is_neither() {
        let mut air = soft(&levels(&[0; 20], 2));
        for v in &mut air[60..] {
            *v = -*v; // one change more in the middle: one bit is wrong
        }
        let mut frames = Frames::new(15, 30).unwrap();
        assert!(read(&mut frames, &air).is_empty());
        assert_eq!(frames.damaged(), 1);
        assert!(read(&mut frames, &soft(&levels(&[1; 14], 2))).is_empty());
        assert!(read(&mut frames, &soft(&levels(&[1; 31], 2))).is_empty());
        assert_eq!(read(&mut frames, &soft(&levels(&[1; 30], 2))), [vec![1; 30]]);
        assert_eq!(frames.damaged(), 1);
    }

    #[test]
    fn a_silent_or_given_up_frame_ends_and_noise_gives_none() {
        let mut frames = Frames::new(15, 256).unwrap();
        let air = soft(&levels(&[5; 40], 2));
        assert!(read(&mut frames, &air[..200]).is_empty());
        assert!(read(&mut frames, &[0.5; 400]).is_empty());
        assert_eq!(read(&mut frames, &air), [vec![5; 40]]);
        let mut seed = 77u32;
        let noise: Vec<f32> = (0..300_000).map(|_| {
            seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
            if seed & 0x1000 == 0 { 1.0 } else { -1.0 }
        }).collect();
        assert!(read(&mut frames, &noise).len() <= 1, "a check of 16 bits lets one in 65 536 through");
    }

    #[test]
    fn limits_that_no_frame_meets_are_refused() {
        assert!(Frames::new(0, 10).is_none() && Frames::new(5, 4).is_none());
    }
}
