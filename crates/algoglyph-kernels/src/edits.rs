//! How many edits lead from one text to another: the Damerau–Levenshtein distance.
//!
//! The kernel of the package `algorithms/damerau-levenshtein`: the same distance in both variants as
//! its `algorithm.rhai`, without the table and the script. The package's reference cases run on
//! both; its oracle and its Lean model judge the script and the cases, not this file. An edit
//! replaces, inserts or deletes one item or swaps two neighbours. The items are anything that can be
//! compared: characters, words, bytes. No dependency and no export. Meant for Grand Finale
//! (github.com/korczis/grand-finale, same author, MIT), whose search suggests the word a mistyped
//! one stands for.

/// Whether items between two that change places may be edited too.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Variant {
    /// Lowrance and Wagner's distance: they may.
    Unrestricted,
    /// Optimal string alignment: a swap needs two neighbours, and no part is edited twice. Never
    /// smaller, and not a metric.
    Restricted,
}

/// The fewest edits that turn `a` into `b`, by Lowrance and Wagner's table: `a.len() * b.len()`
/// steps, and a table of one row and one column more.
pub fn distance<T: PartialEq>(a: &[T], b: &[T], variant: Variant) -> usize {
    let width = b.len() + 1;
    let mut table: Vec<usize> = (0..width).collect();
    table.reserve_exact(a.len() * width);
    // for each item of b, the last row above that holds it, counted from 1; 0 for none
    let mut above = vec![0usize; b.len()];
    for i in 1..=a.len() {
        table.push(i);
        // the last column to the left that holds this row's item
        let mut left = 0;
        for j in 1..=b.len() {
            let same = a[i - 1] == b[j - 1];
            let at = |r: usize, c: usize| table[r * width + c];
            let mut least = (at(i - 1, j - 1) + usize::from(!same))
                .min(at(i - 1, j) + 1)
                .min(at(i, j - 1) + 1);
            let k = above[j - 1];
            let near = k + 1 == i && left + 1 == j;
            if k > 0 && left > 0 && (near || variant == Variant::Unrestricted) {
                least = least.min(at(k - 1, left - 1) + (i - k) + (j - left) - 1);
            }
            table.push(least);
            if same {
                left = j;
                above[j - 1] = i;
            }
        }
    }
    table[table.len() - 1]
}

/// The distance when it is at most `limit`, else nothing. Texts whose lengths alone lie further
/// apart are told from each other without a table.
pub fn within<T: PartialEq>(a: &[T], b: &[T], limit: usize, variant: Variant) -> Option<usize> {
    if a.len().abs_diff(b.len()) > limit {
        return None;
    }
    Some(distance(a, b, variant)).filter(|d| *d <= limit)
}

#[cfg(test)]
mod tests {
    use super::Variant::{Restricted, Unrestricted};
    use super::*;

    fn chars(s: &str) -> Vec<char> {
        s.chars().collect()
    }

    fn apart(a: &str, b: &str, variant: Variant) -> usize {
        distance(&chars(a), &chars(b), variant)
    }

    /// The text of one field of one case in the package's cases.json; the file is flat enough to
    /// read by hand, and the crate alone has no JSON.
    fn text<'a>(case: &'a str, name: &str) -> &'a str {
        let at = case.find(&format!("\"{name}\": \"")).expect(name) + name.len() + 5;
        &case[at..at + case[at..].find('"').expect("a closed string")]
    }

    #[test]
    fn answers_every_reference_case_of_the_package() {
        let file = include_str!("../../../algorithms/damerau-levenshtein/cases.json");
        let cases = file.split("\"refused\"").next().expect("the cases");
        let mut seen = 0;
        for case in cases.split("\"input\":").skip(1) {
            let variant = match text(case, "variant") {
                "unrestricted" => Unrestricted,
                "restricted" => Restricted,
                other => panic!("{other}"),
            };
            let at = case.find("\"distance\": ").expect("a distance") + 12;
            let want: String = case[at..]
                .chars()
                .take_while(char::is_ascii_digit)
                .collect();
            let got = apart(text(case, "a"), text(case, "b"), variant);
            assert_eq!(got.to_string(), want, "{case}");
            seen += 1;
        }
        assert!(seen >= 14, "{seen} cases");
    }

    /// Every word of at most `longest` letters over `letters`.
    fn words(letters: &[u8], longest: usize) -> Vec<Vec<u8>> {
        let mut all = vec![vec![]];
        let mut from = 0;
        for _ in 0..longest {
            let end = all.len();
            for i in from..end {
                for l in letters {
                    let mut w = all[i].clone();
                    w.push(*l);
                    all.push(w);
                }
            }
            from = end;
        }
        all
    }

    /// The words one edit away: the definition itself.
    fn edited(w: &[u8], letters: &[u8]) -> Vec<Vec<u8>> {
        let mut out = Vec::new();
        for i in 0..=w.len() {
            for l in letters {
                let mut v = w.to_vec();
                v.insert(i, *l);
                out.push(v);
                if i < w.len() {
                    let mut v = w.to_vec();
                    v[i] = *l;
                    out.push(v);
                }
            }
            if i < w.len() {
                let mut v = w.to_vec();
                v.remove(i);
                out.push(v);
            }
            if i + 1 < w.len() {
                let mut v = w.to_vec();
                v.swap(i, i + 1);
                out.push(v);
            }
        }
        out
    }

    #[test]
    fn is_the_fewest_single_edits_found_by_a_search_over_whole_words() {
        let letters = b"abc";
        // no shortest way needs a word longer than the longer end by more than one
        let all = words(letters, 5);
        let place = |w: &[u8]| all.iter().position(|v| v == w);
        for start in all.iter().filter(|w| w.len() <= 4).step_by(3) {
            let mut far = vec![usize::MAX; all.len()];
            let mut queue = std::collections::VecDeque::from([place(start).expect("a word")]);
            far[queue[0]] = 0;
            while let Some(i) = queue.pop_front() {
                for w in edited(&all[i], letters) {
                    if let Some(k) = place(&w).filter(|k| far[*k] == usize::MAX) {
                        far[k] = far[i] + 1;
                        queue.push_back(k);
                    }
                }
            }
            for (w, d) in all.iter().zip(&far).filter(|(w, _)| w.len() <= 4) {
                assert_eq!(distance(start, w, Unrestricted), *d, "{start:?} {w:?}");
                assert!(distance(start, w, Restricted) >= *d);
            }
        }
    }

    #[test]
    fn a_limit_tells_near_from_far() {
        let near = |a: &str, b: &str, limit| within(&chars(a), &chars(b), limit, Unrestricted);
        assert_eq!(near("podpsi", "podpis", 1), Some(1));
        assert_eq!(near("podpsi", "podpis", 0), None);
        assert_eq!(near("ab", "abcde", 2), None);
        assert_eq!(near("", "", 0), Some(0));
    }

    #[test]
    fn compares_words_as_well_as_characters() {
        let a: Vec<&str> = "the cat sat".split(' ').collect();
        let b: Vec<&str> = "cat the sat down".split(' ').collect();
        assert_eq!(distance(&a, &b, Restricted), 2);
    }
}
