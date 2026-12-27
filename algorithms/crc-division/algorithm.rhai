//! # CRC as polynomial division
//!
//! Read the message as a polynomial over GF(2), append w zero bits, and divide by the generator
//! x^w + `poly`: wherever the leading bit is 1 the generator is XORed in, and where it is 0 the
//! division moves on. The w bits left over are the remainder, and the check value is made of them.
//!
//! `quotient` is the leading bit of every step, one per message bit, and `remainder` is what the
//! division leaves. The register's start `init` is XORed into the first w bits of the dividend. A
//! reflecting model takes each byte least significant bit first and reverses the remainder; then
//! `final_xor` is XORed in, which gives `check`. `xors` counts single bits, w + 1 for each step
//! whose leading bit is 1.

fn example() {
    // CRC-8 of the check input "123456789"
    #{
        message: [49, 50, 51, 52, 53, 54, 55, 56, 57],
        width: 8,
        poly: 7,
        init: 0,
        reflect: false,
        final_xor: 0,
    }
}

fn meta() {
    #{
        entry: "crc-division",
        params: #{
            message: #{ max_items: 256, help: "the message's bytes, each 0 to 255" },
            width: #{ min: 3, max: 32, label: "Width w" },
            poly: #{ min: 1, max: 4_294_967_295, help: "the generator without its leading x^w, below 2^w" },
            init: #{ min: 0, max: 4_294_967_295, help: "the register's start, below 2^w" },
            reflect: #{ help: "take each byte least significant bit first, and reverse the remainder" },
            final_xor: #{ min: 0, max: 4_294_967_295, help: "XORed into the result, below 2^w" },
        },
        examples: #{
            ccitt_false: #{
                message: [49, 50, 51, 52, 53, 54, 55, 56, 57],
                width: 16,
                poly: 4129,
                init: 65_535,
                reflect: false,
                final_xor: 0,
            },
            openpgp: #{
                message: [49, 50, 51, 52, 53, 54, 55, 56, 57],
                width: 24,
                poly: 8_801_531,
                init: 11_994_318,
                reflect: false,
                final_xor: 0,
            },
            zlib: #{
                message: [49, 50, 51, 52, 53, 54, 55, 56, 57],
                width: 32,
                poly: 79_764_919,
                init: 4_294_967_295,
                reflect: true,
                final_xor: 4_294_967_295,
            },
        },
    }
}

fn run(input) {
    let w = input.width;
    if input.poly >> w != 0 || input.init >> w != 0 || input.final_xor >> w != 0 {
        throw "poly, init and final_xor are below 2^width";
    }
    let bits = message_bits(input.message, input.reflect);
    let n = bits.len();
    for k in 0..w {
        bits.push(0);
    }
    for k in 0..w {
        bits[k] ^= (input.init >> (w - 1 - k)) & 1;
    }
    // the window holds the w + 1 bits the generator lies under
    let generator = (1 << w) | input.poly;
    let window = 0;
    for k in 0..w {
        window = (window << 1) | bits[k];
    }
    let quotient = [];
    let xors = 0;
    for i in 0..n {
        window = (window << 1) | bits[i + w];
        let lead = window >> w;
        if lead == 1 {
            window ^= generator;
            xors += w + 1;
        }
        quotient.push(lead);
    }
    let out = if input.reflect { reversed(window, w) } else { window };
    #{ check: out ^ input.final_xor, remainder: window, steps: n, xors: xors, quotient: quotient }
}

fn message_bits(message, reflect) {
    let bits = [];
    for byte in message {
        if byte < 0 || byte > 255 {
            throw "a byte is 0 to 255";
        }
        for k in 0..8 {
            bits.push((byte >> (if reflect { k } else { 7 - k })) & 1);
        }
    }
    bits
}

fn reversed(value, w) {
    let out = 0;
    for k in 0..w {
        out = (out << 1) | ((value >> k) & 1);
    }
    out
}

// Independent of `run`: nothing is divided. The quotient is multiplied by the generator, the
// remainder is added, and the product must be the dividend bit by bit. Only one pair of quotient
// and remainder does that (`certificate` in algorithm.lean).
fn check(input, output) {
    let w = input.width;
    let bits = message_bits(input.message, input.reflect);
    let n = bits.len();
    let q = output.quotient;
    if output.steps != n || q.len() != n || output.remainder < 0 || output.remainder >> w != 0 {
        return false;
    }
    let generator = (1 << w) | input.poly;
    let ones = 0;
    // bit k of `carry` is what the quotient bits so far put on the k-th place from here
    let carry = 0;
    for i in 0..n + w {
        carry <<= 1;
        if i < n {
            if q[i] != 0 && q[i] != 1 {
                return false;
            }
            if q[i] == 1 {
                carry ^= generator;
                ones += 1;
            }
        }
        let product = (carry >> w) & 1;
        if i >= n {
            product ^= (output.remainder >> (n + w - 1 - i)) & 1;
        }
        let dividend = if i < n { bits[i] } else { 0 };
        if i < w {
            dividend ^= (input.init >> (w - 1 - i)) & 1;
        }
        if product != dividend {
            return false;
        }
        carry &= (1 << w) - 1;
    }
    let out = output.check ^ input.final_xor;
    for k in 0..w {
        let from = if input.reflect { w - 1 - k } else { k };
        if ((out >> k) & 1) != ((output.remainder >> from) & 1) {
            return false;
        }
    }
    out >> w == 0 && output.xors == ones * (w + 1)
}
