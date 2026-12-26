//! # Knuth–Morris–Pratt
//!
//! Find every occurrence of a pattern in a text without ever moving back in the text: match the
//! pattern against itself first to fill its prefix function, then after a mismatch slide the
//! pattern so that the characters already known to match still do.
//!
//! `pi[q]` is the length of the longest proper prefix of `pattern[0..=q]` that is also its suffix.
//! Each row of `slides` is one slide after a mismatch in the search: the text position, the
//! characters matched before it and the `pi` characters kept. The prefix function takes at most
//! 2m character comparisons and the search at most 2n: every text character is compared at least
//! once, and each extra comparison is paid for by a slide, which can undo no more matched
//! characters than were matched. Brute force can take n·m on repetitive text. `matches` are the
//! start positions, counted from 0.

fn example() {
    #{ text: "abababcabababcababcababababc", pattern: "ababc" }
}

fn meta() {
    #{
        entry: "knuth-morris-pratt",
        params: #{
            text: #{ help: "the text to search, at most 2048 characters" },
            pattern: #{ help: "the pattern, 1 to 64 characters" },
        },
    }
}

fn run(input) {
    let t = input.text.to_chars();
    let p = input.pattern.to_chars();
    let n = t.len();
    let m = p.len();
    if m == 0 || m > 64 {
        throw "the pattern has 1 to 64 characters";
    }
    if n > 2048 {
        throw "the text has at most 2048 characters";
    }
    let pi = [];
    pi.pad(m, 0);
    let k = 0;
    let pc = 0;
    for q in 1..m {
        loop {
            pc += 1;
            if p[k] == p[q] {
                k += 1;
                break;
            }
            if k == 0 {
                break;
            }
            k = pi[k - 1];
        }
        pi[q] = k;
    }
    let matches = [];
    let slides = [];
    let sc = 0;
    let q = 0;
    for i in 0..n {
        loop {
            sc += 1;
            if p[q] == t[i] {
                q += 1;
                break;
            }
            if q == 0 {
                break;
            }
            slides.push(#{ at: i, matched: q, kept: pi[q - 1] });
            q = pi[q - 1];
        }
        if q == m {
            matches.push(i + 1 - m);
            q = pi[q - 1];
        }
    }
    #{
        n: n,
        m: m,
        count: matches.len(),
        comparisons: pc + sc,
        prefix_comparisons: pc,
        search_comparisons: sc,
        matches: matches,
        pi: pi,
        slides: slides,
    }
}

// Independent of `run`: every reported position matches character by character and a naive scan
// of every position finds no other; each pi[q] is confirmed by trying every border length; and
// the comparisons stay within 2m and 2n. The slides are replayed over the text: each stands where
// the characters matched so far cannot be extended, and none is left out. Every character ends one
// round of comparisons and every slide or fallback costs one more, which counts them exactly.
fn check(input, output) {
    let t = input.text.to_chars();
    let p = input.pattern.to_chars();
    let n = t.len();
    let m = p.len();
    let found = [];
    let s = 0;
    while s + m <= n {
        let ok = true;
        for j in 0..m {
            if t[s + j] != p[j] {
                ok = false;
                break;
            }
        }
        if ok {
            found.push(s);
        }
        s += 1;
    }
    if found != output.matches || output.count != found.len() || output.pi.len() != m {
        return false;
    }
    // borders[len]: how many borders the first len characters have, each nested in the last
    let borders = [0];
    let fallbacks = 0;
    for q in 0..m {
        let best = 0;
        for len in 1..(q + 1) {
            let ok = true;
            for j in 0..len {
                if p[j] != p[q + 1 - len + j] {
                    ok = false;
                    break;
                }
            }
            if ok {
                best = len;
            }
        }
        if output.pi[q] != best {
            return false;
        }
        borders.push(borders[best] + 1);
        if q > 0 {
            // from the longest border of the characters before, down to the one that was extended
            fallbacks += borders[output.pi[q - 1]] - (if best > 0 { borders[best - 1] } else { 0 });
        }
    }
    let slid = 0;
    let matched = 0;
    for i in 0..n {
        while slid < output.slides.len() && output.slides[slid].at == i {
            let s = output.slides[slid];
            if matched == 0 || s.matched != matched || t[i] == p[matched] || s.kept != output.pi[matched - 1] {
                return false;
            }
            matched = s.kept;
            slid += 1;
        }
        if t[i] == p[matched] {
            matched += 1;
        } else if matched > 0 {
            return false;
        }
        if matched == m {
            matched = output.pi[m - 1];
        }
    }
    output.n == n && output.m == m && slid == output.slides.len()
        && output.prefix_comparisons == m - 1 + fallbacks && output.prefix_comparisons <= 2 * m
        && output.search_comparisons == n + slid && output.search_comparisons <= 2 * n
        && output.comparisons == output.prefix_comparisons + output.search_comparisons
}
