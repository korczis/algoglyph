//! The channel code that makes OFDM into COFDM: a convolutional code of rate 1/2 and constraint
//! length 7 (generators 171 and 133 octal), its Viterbi decoder on soft bits, and an interleaver.

const STATES: usize = 64;
/// Bits that bring the encoder back to zero.
pub const TAIL: usize = 6;

fn pair(register: usize) -> (u8, u8) {
    let parity = |g: usize| ((register & g).count_ones() & 1) as u8;
    (parity(0o171), parity(0o133))
}

/// Two bits for each of `bits` and for the tail of zeros after them.
pub fn encode(bits: &[u8]) -> Vec<u8> {
    let mut register = 0;
    bits.iter().copied().chain([0; TAIL]).flat_map(|b| {
        register = (register >> 1) | (usize::from(b & 1) << 6);
        let (x, y) = pair(register);
        [x, y]
    }).collect()
}

/// The likeliest bits that [`encode`] made into these soft bits (positive for a 0). Empty when there
/// are no more than the tail's.
pub fn decode(soft: &[f32]) -> Vec<u8> {
    let mut score = [f32::NEG_INFINITY; STATES];
    score[0] = 0.0;
    let mut ways: Vec<u64> = Vec::with_capacity(soft.len() / 2);
    for s in soft.chunks_exact(2) {
        let (mut next, mut way) = ([f32::NEG_INFINITY; STATES], 0u64);
        for (to, n) in next.iter_mut().enumerate() {
            // the newest bit is the state's highest; the one that leaves tells the two ways apart
            for left in 0..2 {
                let from = ((to << 1) & (STATES - 1)) | left;
                let (x, y) = pair((to << 1) | left);
                let gain = |bit: u8, v: f32| if bit == 0 { v } else { -v };
                let total = score[from] + gain(x, s[0]) + gain(y, s[1]);
                if total > *n {
                    *n = total;
                    way = (way & !(1 << to)) | ((left as u64) << to);
                }
            }
        }
        score = next;
        ways.push(way);
    }
    let mut state = 0;
    let mut bits: Vec<u8> = ways.iter().rev().map(|way| {
        let bit = (state >> 5) as u8;
        state = ((state << 1) & (STATES - 1)) | ((way >> state) & 1) as usize;
        bit
    }).collect();
    bits.reverse();
    bits.truncate(bits.len().saturating_sub(TAIL));
    bits
}

/// Write by rows of `columns` and read by columns, so that neighbours come to lie apart.
pub fn interleave<T: Copy>(x: &[T], columns: usize) -> Vec<T> {
    let columns = columns.max(1);
    (0..columns).flat_map(|c| x.iter().skip(c).step_by(columns).copied()).collect()
}

/// The inverse of [`interleave`].
pub fn deinterleave<T: Copy + Default>(x: &[T], columns: usize) -> Vec<T> {
    let columns = columns.max(1);
    let mut out = vec![T::default(); x.len()];
    let places = (0..columns).flat_map(|c| (c..x.len()).step_by(columns));
    for (at, &v) in places.zip(x) {
        out[at] = v;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bits(n: usize) -> Vec<u8> {
        (0..n as u32).map(|i| (i.wrapping_mul(2_654_435_761) >> 31) as u8).collect()
    }

    #[test]
    fn the_impulse_response_is_the_generators() {
        // a single 1 reads the generators out, highest bit first: 1111001 and 1011011
        let out = encode(&[1]);
        let of = |k: usize| out.iter().skip(k).step_by(2).fold(0, |a, &b| (a << 1) | u32::from(b));
        assert_eq!((of(0), of(1)), (0o171, 0o133));
    }

    #[test]
    fn four_wrong_bits_near_each_other_are_corrected() {
        // the free distance is 10, so any four errors are
        let data = bits(300);
        let clean: Vec<f32> = encode(&data).iter().map(|&b| 1.0 - 2.0 * f32::from(b)).collect();
        assert_eq!(decode(&clean), data);
        for start in (0..600).step_by(37) {
            for step in [1, 2, 3, 5] {
                let mut bad = clean.clone();
                (0..4).for_each(|k| bad[start + k * step] *= -1.0);
                assert_eq!(decode(&bad), data, "{start} {step}");
            }
        }
        assert!(decode(&[1.0; 12]).is_empty() && decode(&[]).is_empty());
    }

    #[test]
    fn interleaving_is_undone_and_parts_neighbours() {
        for n in [0, 1, 7, 96, 100] {
            for c in [0, 1, 8, 13] {
                let x: Vec<usize> = (0..n).collect();
                let y = interleave(&x, c);
                assert_eq!(deinterleave(&y, c), x);
                if n == 96 && c == 8 {
                    assert!(y.windows(2).all(|w| w[0].abs_diff(w[1]) >= 8));
                }
            }
        }
    }
}
