//! Seeded numbers, the same on every machine: O'Neill's PCG32 (PCG-XSH-RR 64/32).
//!
//! The kernel of the package `algorithms/pcg-random`: the same start, step, word, jump and unbiased
//! bound as its `algorithm.rhai`. The package's reference cases run on both; its oracle and its Lean
//! model judge the script and the cases, not this file. A 64-bit state steps by one multiplication
//! and one addition; a word is read from the state before the step, its high bits folded down and
//! turned by the top five. No allocation, no dependency and no export. Meant for Grand Finale
//! (github.com/korczis/grand-finale, same author, MIT), which places the decoration of its pictures
//! with it.
//!
//! **Not for secrets.** The output can be predicted from a few words: no key, token, nonce or
//! password may come from here.

const MULTIPLIER: u64 = 6_364_136_223_846_793_005;

/// A generator: where it stands and which stream it walks.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Pcg32 {
    state: u64,
    increment: u64,
}

impl Pcg32 {
    /// The generator of a seed on a stream, as the reference implementation starts it. The top bit
    /// of `stream` falls out: there are 2^63 streams.
    pub const fn new(seed: u64, stream: u64) -> Self {
        let increment = stream << 1 | 1;
        let state = increment
            .wrapping_add(seed)
            .wrapping_mul(MULTIPLIER)
            .wrapping_add(increment);
        Self { state, increment }
    }

    /// The state it stands in, which with the stream says everything that follows.
    pub const fn state(&self) -> u64 {
        self.state
    }

    /// The next word, any of the 2^32.
    pub fn next_u32(&mut self) -> u32 {
        let s = self.state;
        self.state = s.wrapping_mul(MULTIPLIER).wrapping_add(self.increment);
        // the cast keeps the low 32 of the 37 bits left
        ((((s >> 18) ^ s) >> 27) as u32).rotate_right((s >> 59) as u32)
    }

    /// A number from 0 to one less than `bound`, each equally likely; `None` for a bound of 0.
    /// Words that do not fill the bound a whole number of times are thrown away.
    pub fn below(&mut self, bound: u32) -> Option<u32> {
        let threshold = bound.wrapping_neg().checked_rem(bound)?;
        loop {
            let word = self.next_u32();
            if word >= threshold {
                return Some(word % bound);
            }
        }
    }

    /// A fraction from 0 up to but not including 1: a word divided by 2^32, exactly.
    pub fn fraction(&mut self) -> f64 {
        f64::from(self.next_u32()) / 4_294_967_296.0
    }

    /// Jump over `words` words, by doubling the step.
    pub fn skip(&mut self, mut words: u64) {
        let (mut a, mut c) = (MULTIPLIER, self.increment);
        let (mut all_a, mut all_c) = (1u64, 0u64);
        while words > 0 {
            if words & 1 == 1 {
                all_a = all_a.wrapping_mul(a);
                all_c = all_c.wrapping_mul(a).wrapping_add(c);
            }
            c = c.wrapping_mul(a).wrapping_add(c);
            a = a.wrapping_mul(a);
            words >>= 1;
        }
        self.state = self.state.wrapping_mul(all_a).wrapping_add(all_c);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn numbers(seed: u64, stream: u64, skip: u64, bound: u32, count: usize) -> Vec<u32> {
        let mut g = Pcg32::new(seed, stream);
        g.skip(skip);
        (0..count)
            .map(|_| g.below(bound).unwrap_or_else(|| g.next_u32()))
            .collect()
    }

    /// The numbers of one field of one case in the package's cases.json; the file is flat enough to
    /// read by hand, and the crate alone has no JSON.
    fn field(case: &str, name: &str) -> Vec<u64> {
        let at = case.find(&format!("\"{name}\":")).expect(name) + name.len() + 3;
        let rest = case[at..].trim_start();
        let end = match rest.strip_prefix('[') {
            Some(list) => list.find(']').expect("a closed list") + 1,
            None => rest.find([',', '\n', '}']).expect("a number"),
        };
        rest[..end]
            .split(|c: char| !c.is_ascii_digit())
            .filter(|s| !s.is_empty())
            .map(|s| s.parse().expect("a number"))
            .collect()
    }

    #[test]
    fn answers_every_reference_case_of_the_package() {
        let file = include_str!("../../../algorithms/pcg-random/cases.json");
        let cases = file.split("\"refused\"").next().expect("the cases");
        let mut seen = 0;
        for case in cases.split("\"id\":").skip(2) {
            let one = |name| field(case, name)[0];
            let got = numbers(
                one("seed"),
                one("stream"),
                one("skip"),
                one("bound") as u32,
                one("count") as usize,
            );
            let want: Vec<u32> = field(case, "values").iter().map(|v| *v as u32).collect();
            assert_eq!(got, want, "{case}");
            seen += 1;
        }
        assert!(seen >= 10, "{seen} cases");
    }

    #[test]
    fn a_jump_lands_where_single_steps_do() {
        for words in [0u64, 1, 2, 3, 17, 64, 1000, 4097] {
            let mut stepped = Pcg32::new(9, 4);
            for _ in 0..words {
                stepped.next_u32();
            }
            let mut jumped = Pcg32::new(9, 4);
            jumped.skip(words);
            assert_eq!(jumped, stepped, "{words}");
        }
        // 2^64 - 1 words and one more are a whole period
        let mut around = Pcg32::new(9, 4);
        around.skip(u64::MAX);
        assert_ne!(around, Pcg32::new(9, 4));
        around.next_u32();
        assert_eq!(around.state(), Pcg32::new(9, 4).state());
    }

    #[test]
    fn a_bound_is_kept_and_every_number_below_it_comes() {
        let mut g = Pcg32::new(1, 1);
        assert_eq!(g.below(0), None);
        let mut faces = [0u32; 6];
        for _ in 0..6000 {
            faces[g.below(6).expect("a bound") as usize] += 1;
        }
        assert!(faces.iter().all(|n| (850..1150).contains(n)), "{faces:?}");
        assert!((0..1000).all(|_| g.below(u32::MAX).expect("a bound") < u32::MAX));
    }

    #[test]
    fn a_fraction_stays_below_one_and_is_the_word_over_two_to_the_32() {
        let mut g = Pcg32::new(42, 54);
        let mut same = g.clone();
        for _ in 0..1000 {
            let x = g.fraction();
            assert!((0.0..1.0).contains(&x));
            assert_eq!(x * 4_294_967_296.0, f64::from(same.next_u32()));
        }
    }
}
