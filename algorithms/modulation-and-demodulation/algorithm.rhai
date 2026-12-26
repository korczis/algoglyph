//! # Modulation and demodulation
//!
//! Bits become points of a square table, each point is pushed by the channel, and the receiver reads
//! the nearest point back into bits: quadrature amplitude modulation in whole numbers.
//!
//! A symbol takes 2·`bits_per_axis` bits, the first half for the place across and the second for the
//! height. Each half is a Gray label, so two neighbouring levels differ in one bit and the likeliest
//! mistake costs one bit. The levels are the odd numbers from −(`levels` − 1) to `levels` − 1, which
//! puts neighbours 2 apart and the mean energy at `mean_energy`. `push_i` and `push_q` are what the
//! channel adds to every point, in hundredths of half that distance; below 100 either way every bit
//! comes back.
//! `steps` holds each point sent and the point it was read as, `received` the bits and `bit_errors`
//! how many of them are wrong. Four points are QPSK, sixteen 16-QAM, 1024 points 1024-QAM.

fn example() {
    #{ bits_per_axis: 2, bits: [0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0], push_i: 60, push_q: -80 }
}

fn meta() {
    #{
        entry: "modulation-and-demodulation",
        params: #{
            bits_per_axis: #{ min: 1, max: 5, help: "bits in each half of a symbol: 1 is QPSK, 2 is 16-QAM, 5 is 1024-QAM" },
            bits: #{ max_items: 640, help: "the message, zeros and ones, in whole symbols" },
            push_i: #{ min: -6400, max: 6400, help: "what the channel adds across, in hundredths of half the distance between two levels" },
            push_q: #{ min: -6400, max: 6400, help: "what the channel adds upwards, in the same hundredths" },
        },
        examples: #{
            // the push across is over half the distance: every symbol is read one level off, or stays at the edge
            pushed_over: #{ bits_per_axis: 2, bits: [0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0], push_i: 150, push_q: 0 },
            // four points: the sign of each axis is one bit
            qpsk: #{ bits_per_axis: 1, bits: [0, 0, 0, 1, 1, 1, 1, 0], push_i: -50, push_q: 50 },
        },
    }
}

// the level a Gray label names: folding the shifts 1, 2 and 4 undoes n ^ (n >> 1) for up to 8 bits
fn level_of(label) {
    let n = label;
    for shift in [1, 2, 4] {
        n = n ^ (n >> shift);
    }
    n
}

// the coordinate `count` bits from `at` on name, the first bit most significant
fn coordinate(bits, at, count) {
    let label = 0;
    for k in at..at + count {
        label = 2 * label + bits[k];
    }
    2 * level_of(label) - (2 ** count - 1)
}

// the level nearest to a value in hundredths, one past the edge read as the edge
fn nearest(value, levels) {
    let level = (value + 100 * levels) / 200;
    if level < 0 {
        level = 0;
    }
    if level > levels - 1 {
        level = levels - 1;
    }
    2 * level - (levels - 1)
}

// the bits of the Gray label at a coordinate, the most significant first
fn bits_of(coordinate, count) {
    let level = (coordinate + 2 ** count - 1) / 2;
    let label = level ^ (level >> 1);
    let bits = [];
    for k in 0..count {
        bits.push((label >> (count - 1 - k)) & 1);
    }
    bits
}

fn run(input) {
    let half = input.bits_per_axis;
    let levels = 2 ** half;
    let bits = input.bits;
    if bits.len() == 0 || bits.len() % (2 * half) != 0 {
        throw "the message must fill whole symbols of two times bits_per_axis bits";
    }
    if bits.some(|b| b != 0 && b != 1) {
        throw "a bit is 0 or 1";
    }
    let steps = [];
    let received = [];
    for n in 0..bits.len() / (2 * half) {
        let i = coordinate(bits, 2 * half * n, half);
        let q = coordinate(bits, 2 * half * n + half, half);
        let read_i = nearest(100 * i + input.push_i, levels);
        let read_q = nearest(100 * q + input.push_q, levels);
        steps.push(#{ n: n, i: i, q: q, read_i: read_i, read_q: read_q });
        received += bits_of(read_i, half) + bits_of(read_q, half);
    }
    let wrong = 0;
    for (b, k) in received {
        if b != bits[k] {
            wrong += 1;
        }
    }
    #{
        levels: levels,
        mean_energy: 2 * (levels * levels - 1) / 3,
        bit_errors: wrong,
        received: received,
        steps: steps,
    }
}

// Independent of the folding and the rounding: a label is held against the level it must be the Gray
// label of, a decision against every level of the table, and the energy is summed point by point.
fn check(input, output) {
    let half = input.bits_per_axis;
    let levels = 2 ** half;
    let count = input.bits.len();
    if output.levels != levels || output.received.len() != count || output.steps.len() * 2 * half != count {
        return false;
    }
    let energy = 0;
    for level in 0..levels {
        energy += (2 * level - levels + 1) ** 2;
    }
    if output.mean_energy * levels != 2 * energy {
        return false;
    }
    for (step, n) in output.steps {
        if step.n != n {
            return false;
        }
        for axis in [[step.i, step.read_i, input.push_i, 0], [step.q, step.read_q, input.push_q, half]] {
            let sent = 0;
            let read = 0;
            for k in 0..half {
                sent = 2 * sent + input.bits[2 * half * n + axis[3] + k];
                read = 2 * read + output.received[2 * half * n + axis[3] + k];
            }
            let from = (axis[0] + levels - 1) / 2;
            let to = (axis[1] + levels - 1) / 2;
            if 2 * from - levels + 1 != axis[0] || 2 * to - levels + 1 != axis[1] || (from ^ (from / 2)) != sent || (to ^ (to / 2)) != read {
                return false;
            }
            let off = (100 * (axis[0] - axis[1]) + axis[2]).abs();
            for level in 0..levels {
                if (100 * (axis[0] - 2 * level + levels - 1) + axis[2]).abs() < off {
                    return false;
                }
            }
        }
    }
    let wrong = 0;
    for k in 0..count {
        if input.bits[k] != output.received[k] {
            wrong += 1;
        }
    }
    output.bit_errors == wrong
}
