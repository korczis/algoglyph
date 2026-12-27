//! # Linear-feedback shift register
//!
//! A register of w bits shifts right once per step. The bit that leaves on the right is the
//! keystream bit, and the bit that enters on the left is the XOR of the tapped cells, whose numbers
//! are the exponents of the feedback polynomial. XORing the keystream with the message encrypts it,
//! and XORing again decrypts it.
//!
//! `keystream` has one bit for each bit of the message, most significant bit first, and `cipher`
//! the encrypted bytes. `period` counts the steps until the starting state returns: 2^w − 1 when
//! the polynomial is primitive, less when it is not. A long period is not secrecy: the keystream
//! is linear, so 2w of its bits give the taps away.

fn example() {
    // the word "key" under the 8-bit register with taps 8, 6, 5 and 4
    #{ width: 8, taps: [8, 6, 5, 4], state: 103, message: [107, 101, 121] }
}

fn meta() {
    #{
        entry: "lfsr-keystream",
        params: #{
            width: #{ min: 3, max: 16, label: "Register bits" },
            taps: #{ max_items: 16, help: "exponents of the feedback polynomial: distinct, 1 to the width, the width among them" },
            state: #{ min: 1, max: 65_535, help: "the starting state, below 2^width; zero would never change" },
            message: #{ max_items: 256, help: "the message's bytes, each 0 to 255" },
        },
        examples: #{
            // x^4 + x^2 + 1 is not primitive: the state returns after 6 steps, not 15
            short_period: #{ width: 4, taps: [4, 2], state: 1, message: [0, 0] },
            // the longest register: every one of the 65535 non-zero states appears
            sixteen_bits: #{ width: 16, taps: [16, 15, 13, 4], state: 44257, message: [104, 105] },
        },
    }
}

fn run(input) {
    let w = input.width;
    let taps = input.taps;
    let mask = 0;
    for t in taps {
        if t < 1 || t > w || ((mask >> (w - t)) & 1) == 1 {
            throw "the taps are distinct numbers from 1 to the width";
        }
        mask |= 1 << (w - t);
    }
    if (mask & 1) == 0 {
        throw "the width is one of the taps";
    }
    if input.state >> w != 0 {
        throw "the starting state is below 2^width";
    }
    let keystream = [];
    let cipher = [];
    let s = input.state;
    for byte in input.message {
        if byte < 0 || byte > 255 {
            throw "a byte is 0 to 255";
        }
        let key = 0;
        for k in 0..8 {
            keystream.push(s & 1);
            key = (key << 1) | (s & 1);
            s = shifted(s, w, mask);
        }
        cipher.push(byte ^ key);
    }
    // tap w is the bit that leaves, so a step can be undone and the start must come back
    let period = 1;
    s = shifted(input.state, w, mask);
    while s != input.state {
        s = shifted(s, w, mask);
        period += 1;
    }
    #{ period: period, keystream: keystream, cipher: cipher }
}

// One step: the XOR of the tapped bits, folded down to one bit, enters at the top.
fn shifted(s, w, mask) {
    let x = s & mask;
    x ^= x >> 8;
    x ^= x >> 4;
    x ^= x >> 2;
    x ^= x >> 1;
    (s >> 1) | ((x & 1) << (w - 1))
}

// Independent of `run`: no register is shifted. The keystream must start with the state's own bits
// and then follow the linear recurrence the taps write. For the period, the step is a w × w matrix
// over GF(2): its power must fix the state at `period` and at no `period` / q for a prime q, which
// makes `period` the least (`minimal_period` in algorithm.lean).
fn check(input, output) {
    let w = input.width;
    let key = output.keystream;
    let n = 8 * input.message.len();
    if key.len() != n || output.cipher.len() != input.message.len() {
        return false;
    }
    for i in 0..n {
        let want = 0;
        if i < w {
            want = (input.state >> i) & 1;
        } else {
            for t in input.taps {
                want ^= key[i - t];
            }
        }
        if key[i] != want {
            return false;
        }
    }
    for i in 0..input.message.len() {
        let byte = 0;
        for k in 0..8 {
            byte = 2 * byte + key[8 * i + k];
        }
        if output.cipher[i] != (byte ^ input.message[i]) {
            return false;
        }
    }
    let p = output.period;
    if p < 1 || p >= 1 << w {
        return false;
    }
    // powers[k] is the step's matrix to the 2^k, by columns: where each single bit goes
    let step = [];
    for j in 0..w {
        let column = if j > 0 { 1 << (j - 1) } else { 0 };
        if input.taps.contains(w - j) {
            column |= 1 << (w - 1);
        }
        step.push(column);
    }
    let powers = [step];
    for k in 1..w {
        let m = powers[k - 1];
        let square = [];
        for column in m {
            square.push(times(m, column));
        }
        powers.push(square);
    }
    if after(powers, p, input.state) != input.state {
        return false;
    }
    let rest = p;
    let q = 2;
    while rest > 1 {
        if q * q > rest {
            q = rest;
        }
        if rest % q == 0 {
            if after(powers, p / q, input.state) == input.state {
                return false;
            }
            while rest % q == 0 {
                rest /= q;
            }
        }
        q += 1;
    }
    true
}

// The matrix times a state: the XOR of the columns whose bit is set.
fn times(matrix, state) {
    let out = 0;
    let s = state;
    for column in matrix {
        if (s & 1) == 1 {
            out ^= column;
        }
        s >>= 1;
    }
    out
}

// The state after n steps, by the binary digits of n.
fn after(powers, n, state) {
    let s = state;
    let left = n;
    for matrix in powers {
        if (left & 1) == 1 {
            s = times(matrix, s);
        }
        left >>= 1;
    }
    s
}
