//! Bits to symbols and back, the Gray code, and differential coding modulo `M`.

/// The Gray code of `n`: consecutive numbers differ in one bit.
///
/// ```
/// use algoglyph_kernels::dsp::modem::bits::{gray, ungray};
/// assert_eq!([0, 1, 2, 3].map(gray), [0b00, 0b01, 0b11, 0b10]);
/// assert_eq!(ungray(gray(1234)), 1234);
/// ```
pub fn gray(n: u32) -> u32 {
    n ^ (n >> 1)
}

/// The number whose Gray code is `g`.
pub fn ungray(g: u32) -> u32 {
    let mut n = g;
    for shift in [1, 2, 4, 8, 16] {
        n ^= n >> shift;
    }
    n
}

/// Group bits (one a byte, 0 or 1) into symbols of `width` bits, the first bit most significant.
/// A last group that is short is filled with zeros. `width` is 1 to 32.
pub fn pack(bits: &[u8], width: u32) -> Vec<u32> {
    bits.chunks(width as usize)
        .map(|c| {
            let value = c.iter().fold(0u32, |a, &b| (a << 1) | u32::from(b & 1));
            value << (width - c.len() as u32)
        })
        .collect()
}

/// The bits of each symbol, `width` a symbol, the most significant first.
pub fn unpack(symbols: &[u32], width: u32) -> Vec<u8> {
    symbols
        .iter()
        .flat_map(|&s| (0..width).rev().map(move |i| ((s >> i) & 1) as u8))
        .collect()
}

/// Differential coding modulo `m`: what is sent is the running sum, so what is read is the
/// difference, and a constant turn of the phase does not matter after the first symbol. Its state
/// is kept between calls.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Differential {
    m: u32,
    last: u32,
}

impl Differential {
    /// From the reference symbol 0. `m` is at least 1.
    pub fn new(m: u32) -> Self {
        Self { m, last: 0 }
    }

    /// The symbol to send for the step `d`.
    pub fn encode(&mut self, d: u32) -> u32 {
        self.last = ((u64::from(self.last) + u64::from(d)) % u64::from(self.m)) as u32;
        self.last
    }

    /// The step that led to the received symbol `s`.
    pub fn decode(&mut self, s: u32) -> u32 {
        let (s, m) = (s % self.m, u64::from(self.m));
        let step = (u64::from(s) + m - u64::from(self.last)) % m;
        self.last = s;
        step as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gray_is_inverted_and_neighbours_differ_in_one_bit() {
        for n in 0..70_000 {
            assert_eq!(ungray(gray(n)), n);
            assert_eq!((gray(n) ^ gray(n + 1)).count_ones(), 1);
        }
        assert_eq!(ungray(gray(u32::MAX)), u32::MAX);
    }

    #[test]
    fn packs_the_first_bit_highest_and_fills_the_last_symbol() {
        assert_eq!(pack(&[1, 0, 0, 1, 1], 3), [0b100, 0b110]);
        assert_eq!(unpack(&[0b100, 0b110], 3), [1, 0, 0, 1, 1, 0]);
        assert_eq!(pack(&[1; 32], 32), [u32::MAX]);
        assert!(pack(&[], 4).is_empty());
    }

    #[test]
    fn a_constant_turn_changes_only_the_first_step() {
        for m in [1u32, 2, 4, 8, 16, 5] {
            let steps: Vec<u32> = (0..200).map(|i| (i * i + 3) % m).collect();
            let mut tx = Differential::new(m);
            let sent: Vec<u32> = steps.iter().map(|&d| tx.encode(d)).collect();
            for turn in 0..m {
                let mut rx = Differential::new(m);
                let got: Vec<u32> = sent.iter().map(|&s| rx.decode(s + turn)).collect();
                assert_eq!(got[1..], steps[1..], "m {m}, turn {turn}");
                assert_eq!(got[0], (steps[0] + turn) % m);
            }
        }
    }
}
