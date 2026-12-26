//! # PCG random number generator
//!
//! PCG32 (O'Neill, PCG-XSH-RR 64/32): a 64-bit linear congruential state whose output is permuted.
//! The state steps by one multiplication and one addition modulo 2^64. A word is read from the
//! state before the step: its high bits are folded down, 32 bits are taken, and the top five bits
//! say how far those are turned to the right.
//!
//! The four calls of the reference implementation are here: `seed` and `stream` start it, `skip`
//! jumps over that many words by repeated squaring, and a `bound` other than 0 gives numbers below
//! it, without the bias a plain remainder has: words below the threshold are thrown away.
//!
//! Rhai's integers have a sign and stop at an overflow, so the state is two halves of 32 bits and
//! products go through pieces of 16. The trace tells about the first 24 words at most.

fn example() {
    #{ seed: 42, stream: 54, skip: 0, bound: 0, count: 6 }
}

fn meta() {
    #{
        entry: "pcg-random",
        params: #{
            seed: #{ min: 0, max: 9007199254740991, help: "where in its stream it starts" },
            stream: #{ min: 0, max: 9007199254740991, help: "which of the sequences" },
            skip: #{ min: 0, max: 9007199254740991, help: "words to jump over first" },
            bound: #{
                min: 0, max: 4294967295,
                help: "numbers from 0 to one less than this; 0 gives whole 32-bit words",
            },
            count: #{ min: 1, max: 1024, help: "how many numbers" },
        },
        examples: #{
            // a die: six faces, each equally likely
            die: #{ seed: 42, stream: 54, skip: 0, bound: 6, count: 20 },
            // the same stream entered after a billion words, at once
            far_ahead: #{ seed: 42, stream: 54, skip: 1_000_000_000, bound: 0, count: 6 },
            // a bound just over half the range throws away almost every second word
            many_thrown_away: #{ seed: 7, stream: 1, skip: 0, bound: 2147483649, count: 12 },
            // everything zero: the increment is still odd, so the state moves
            all_zero: #{ seed: 0, stream: 0, skip: 0, bound: 0, count: 4 },
        },
    }
}

/// The product of two 32-bit numbers, as its high and its low half.
fn wide(a, b) {
    let low = a * (b & 0xffff);
    let high = a * (b >> 16) + (low >> 16);
    [high >> 16, ((high & 0xffff) << 16) | (low & 0xffff)]
}

/// x * a + c modulo 2^64, each number two halves [high, low].
fn times_plus(x, a, c) {
    let p = wide(x[1], a[1]);
    let low = p[1] + c[1];
    let high = p[0] + wide(x[0], a[1])[1] + wide(x[1], a[0])[1] + c[0] + (low >> 32);
    [high & 0xffffffff, low & 0xffffffff]
}

/// The multiplier 6364136223846793005, in halves.
fn multiplier() {
    [0x5851f42d, 0x4c957f2d]
}

/// The increment of a stream: twice its number and one more, so always odd.
fn increment(stream) {
    [(stream >> 31) & 0xffffffff, ((stream << 1) & 0xffffffff) | 1]
}

/// The state a seed starts from: a step from 0, the seed added, another step.
fn start(seed, inc) {
    let low = inc[1] + (seed & 0xffffffff);
    let s = [(inc[0] + (seed >> 32) + (low >> 32)) & 0xffffffff, low & 0xffffffff];
    times_plus(s, multiplier(), inc)
}

/// The state n steps on: the map of n steps, gathered from those of 1, 2, 4, 8, … steps.
fn advance(state, inc, n) {
    let a = multiplier();
    let c = inc;
    let gathered_a = [0, 1];
    let gathered_c = [0, 0];
    while n > 0 {
        if n % 2 == 1 {
            gathered_a = times_plus(gathered_a, a, [0, 0]);
            gathered_c = times_plus(gathered_c, a, c);
        }
        c = times_plus(c, a, c);
        a = times_plus(a, a, [0, 0]);
        n = n / 2;
    }
    times_plus(state, gathered_a, gathered_c)
}

/// The high bits of a state folded down over the others, and 32 bits of that taken.
fn fold(s) {
    let high = s[0] ^ (s[0] >> 18);
    let low = s[1] ^ (((s[0] << 14) & 0xffffffff) | (s[1] >> 18));
    ((high << 5) & 0xffffffff) | (low >> 27)
}

/// The top five bits of a state say how far the fold is turned.
fn turn(s) {
    s[0] >> 27
}

/// 32 bits turned to the right.
fn rotate(x, by) {
    (x >> by) | ((x << (32 - by)) & 0xffffffff)
}

/// Words below this are thrown away; what is left is a whole number of times the bound.
fn threshold(bound) {
    if bound == 0 { 0 } else { (4294967296 - bound) % bound }
}

fn run(input) {
    let inc = increment(input.stream);
    let state = advance(start(input.seed, inc), inc, input.skip);
    let below = threshold(input.bound);
    let values = [];
    let steps = [];
    let words = 0;
    while values.len() < input.count {
        let folded = fold(state);
        let by = turn(state);
        let word = rotate(folded, by);
        let kept = word >= below;
        if kept {
            values.push(if input.bound == 0 { word } else { word % input.bound });
        }
        if words < 24 {
            steps.push(#{
                state_high: state[0], state_low: state[1], folded: folded, turn: by, word: word,
                outcome: if kept { "kept" } else { "thrown away" },
            });
        }
        state = times_plus(state, multiplier(), inc);
        words += 1;
    }
    #{
        values: values,
        words: words,
        thrown_away: words - input.count,
        threshold: below,
        state_high: state[0],
        state_low: state[1],
        steps: steps,
    }
}

// Apart from `run`: walks backwards from the state it ended in, by the inverse of the multiplier,
// and meets the numbers from the last to the first. The word is built by dividing instead of
// shifting, each step told of must hold the word met there and the state it came from, and the
// state it arrives at must be the one the jump gives with the digits of `skip` read from the
// highest. It shares `start`, `times_plus` and `multiplier` with `run`, so an error in the start
// passes here; the contract's oracle, which shares nothing, refuses it.
fn check(input, output) {
    // the inverse of the multiplier modulo 2^64
    let back = [0xc097ef87, 0x329e28a5];
    let inc = times_plus([input.stream / 4294967296, input.stream % 4294967296], [0, 2], [0, 1]);
    let minus = times_plus(inc, [0xffffffff, 0xffffffff], [0, 0]);
    let below = if input.bound == 0 { 0 } else { 4294967296 % input.bound };
    let state = [output.state_high, output.state_low];
    let left = output.values.len();
    if left != input.count || output.words != left + output.thrown_away || output.threshold != below
        || output.steps.len() != min(output.words, 24) {
        return false;
    }
    for i in 0..output.words {
        state = times_plus(times_plus(state, [0, 1], minus), back, [0, 0]);
        let folded = ((state[0] / 262144) ^ state[0]) % 134217728 * 32
            + (((state[0] % 262144) * 16384 + state[1] / 262144) ^ state[1]) / 134217728;
        let by = state[0] / 134217728;
        let half = 1 << by;
        let word = folded / half + folded % half * (4294967296 / half);
        let at = output.words - 1 - i;
        if at < output.steps.len() {
            let s = output.steps[at];
            if s.state_high != state[0] || s.state_low != state[1] || s.folded != folded || s.turn != by
                || s.word != word || s.outcome != (if word >= below { "kept" } else { "thrown away" }) {
                return false;
            }
        }
        if word >= below {
            left -= 1;
            if left < 0 || output.values[left] != (if input.bound == 0 { word } else { word % input.bound }) {
                return false;
            }
        }
    }
    if left != 0 {
        return false;
    }
    let digits = [];
    let n = input.skip;
    while n > 0 {
        digits.push(n % 2);
        n /= 2;
    }
    let a = [0, 1];
    let c = [0, 0];
    for i in 0..digits.len() {
        c = times_plus(c, a, c);
        a = times_plus(a, a, [0, 0]);
        if digits[digits.len() - 1 - i] == 1 {
            c = times_plus(c, multiplier(), inc);
            a = times_plus(a, multiplier(), [0, 0]);
        }
    }
    let from = times_plus(start(input.seed, inc), a, c);
    from[0] == state[0] && from[1] == state[1]
}
