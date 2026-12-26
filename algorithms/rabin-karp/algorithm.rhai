//! # Rabin–Karp
//!
//! Find every occurrence of a pattern in a text by fingerprints: read each window of m characters
//! as a number in base R modulo q, roll it one position in constant work, and compare characters
//! only where a window's hash equals the pattern's.
//!
//! A hash hit is not a match: the characters are always compared before one is reported, so the
//! radix and the modulus move the collisions but never the matches. Each row of `hits` is one
//! window whose hash equals the pattern's, with the comparisons that confirmed or refuted it;
//! `spurious` counts the refuted ones, which a small modulus such as 13 makes common. The pattern
//! and the first window take m hash updates each and every slide one more, so a text of n
//! characters costs n + m updates at any radix. `window_hashes` is the hash of every window, from
//! position 0; a character's value is its Unicode code point.

fn example() {
    #{
        text: "it has not been easy, but it has been worth it: we have been here before",
        pattern: "been",
        radix: 256,
        modulus: 13,
    }
}

fn meta() {
    #{
        entry: "rabin-karp",
        params: #{
            text: #{ help: "the text to search, at most 2048 characters" },
            pattern: #{ help: "the pattern, 1 to 64 characters" },
            radix: #{ min: 2, max: 1024, label: "Radix R" },
            modulus: #{
                min: 2,
                max: 1_000_003,
                label: "Modulus q",
                help: "a prime spreads the hashes best",
            },
        },
    }
}

fn run(input) {
    let t = input.text.to_chars();
    let p = input.pattern.to_chars();
    let n = t.len();
    let m = p.len();
    let r = input.radix;
    let q = input.modulus;
    if m == 0 || m > 64 {
        throw "the pattern has 1 to 64 characters";
    }
    if n > 2048 {
        throw "the text has at most 2048 characters";
    }
    // R^(m-1) mod q, the weight of the character that leaves the window
    let rm = 1;
    for i in 1..m {
        rm = (rm * r) % q;
    }
    let updates = 0;
    let hp = 0;
    for c in p {
        hp = (hp * r + c.to_int()) % q;
        updates += 1;
    }
    let matches = [];
    let hits = [];
    let windows = [];
    let comparisons = 0;
    let spurious = 0;
    if m <= n {
        let ht = 0;
        for i in 0..m {
            ht = (ht * r + t[i].to_int()) % q;
            updates += 1;
        }
        for s in 0..(n - m + 1) {
            if s > 0 {
                ht = (ht + q - (rm * t[s - 1].to_int()) % q) % q;
                ht = (ht * r + t[s + m - 1].to_int()) % q;
                updates += 1;
            }
            windows.push(ht);
            if ht == hp {
                let c = 0;
                let same = true;
                for j in 0..m {
                    c += 1;
                    if t[s + j] != p[j] {
                        same = false;
                        break;
                    }
                }
                comparisons += c;
                if same {
                    matches.push(s);
                } else {
                    spurious += 1;
                }
                hits.push(#{ at: s, hash: ht, comparisons: c, matched: same });
            }
        }
    }
    #{
        n: n,
        m: m,
        count: matches.len(),
        pattern_hash: hp,
        hash_updates: updates,
        hash_hits: hits.len(),
        spurious: spurious,
        comparisons: comparisons,
        matches: matches,
        hits: hits,
        window_hashes: windows,
    }
}

// Independent of `run`: every reported position matches character by character and a naive scan
// of every position finds no other; and every window's hash, evaluated afresh as a base-R number
// (Horner's rule, no rolling), equals the rolled one; the hits are exactly the windows whose hash
// equals the pattern's, and the spurious ones are those hits that are not matches. A hit costs the
// characters it shares with the pattern and the one that differs. Every character of the pattern
// and of the text enters one hash update.
fn check(input, output) {
    let t = input.text.to_chars();
    let p = input.pattern.to_chars();
    let n = t.len();
    let m = p.len();
    let r = input.radix;
    let q = input.modulus;
    let found = [];
    // alike[s]: how many characters from s on are the pattern's before one differs
    let alike = [];
    let s = 0;
    while s + m <= n {
        let same = m;
        for j in 0..m {
            if t[s + j] != p[j] {
                same = j;
                break;
            }
        }
        if same == m {
            found.push(s);
        }
        alike.push(same);
        s += 1;
    }
    if found != output.matches || output.count != found.len() {
        return false;
    }
    let windows = if m <= n { n - m + 1 } else { 0 };
    if output.window_hashes.len() != windows {
        return false;
    }
    let hp = 0;
    for c in p {
        hp = (hp * r + c.to_int()) % q;
    }
    let hit_at = [];
    for s in 0..windows {
        let h = 0;
        for j in 0..m {
            h = (h * r + t[s + j].to_int()) % q;
        }
        if output.window_hashes[s] != h {
            return false;
        }
        if h == hp {
            hit_at.push(s);
        }
    }
    if output.hits.len() != hit_at.len() || output.hash_hits != hit_at.len() {
        return false;
    }
    let comparisons = 0;
    for k in 0..hit_at.len() {
        let h = output.hits[k];
        let same = alike[hit_at[k]];
        let whole = same == m;
        if h.at != hit_at[k] || h.hash != hp || h.matched != whole
            || h.comparisons != (if whole { m } else { same + 1 }) {
            return false;
        }
        comparisons += h.comparisons;
    }
    output.n == n && output.m == m && output.pattern_hash == hp && output.comparisons == comparisons
        && output.hash_updates == m + (if m <= n { n } else { 0 })
        && output.spurious == hit_at.len() - found.len()
}
