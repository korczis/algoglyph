//! # RDS block synchronisation
//!
//! Where the blocks of the Radio Data System begin in a stream of bits, and what the station says in them.
//!
//! A station sends its name in blocks of 26 bits: 16 of data and 10 that check them, with one of the
//! words A, B, C, C2 or D added to say which block of its group of four it is. Divided by the
//! generator, a block without errors leaves just that word, its `syndrome`. So the search slides
//! along bit by bit until a place and the place 26 bits on show two words that follow each other; that
//! is `start`, or −1. From there every 26 bits are a block, whose word is known in advance. A block with
//! another syndrome has errors: a burst of up to `repair` bits that would leave that syndrome is taken
//! back, and any other makes the block lost, its data −1. `station` is the code in the first block A
//! that came through, or −1; `name` the eight letters that groups of type 0 carry two at a time, with _
//! for those still missing; `lost` how many blocks were given up. `steps` holds, for every block, its
//! place, the word expected, the syndrome found, its data and what became of it.

// x^10 + x^8 + x^7 + x^5 + x^4 + x^3 + 1
fn generator() { 0x5B9 }

// the characters from 32 to 126
fn letters() {
    " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~"
}

// what is added to the check bits of each block
fn offset_words() { #{ A: 0x0FC, B: 0x198, C: 0x168, C2: 0x350, D: 0x1B4 } }

fn example() {
    // two groups of a station whose name begins with RADI, after three bits of something else
    #{ bits: "1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110", repair: 2 }
}

fn meta() {
    #{
        entry: "rds-block-sync",
        params: #{
            bits: #{ help: "the stream, 26 to 4096 characters 0 or 1" },
            repair: #{ min: 0, max: 5, help: "the longest burst of errors taken back, in bits; 0 repairs nothing" },
        },
        examples: #{
            // three bits in a row wrong in the second block: one burst, which a repair of 3 takes back
            "a-burst": #{ bits: "0010001100101010001000000100000100111010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001", repair: 3 },
            // no two blocks that follow each other: never synchronised
            nothing: #{ bits: "0000000000000000000000000000000000000000000000000000000000", repair: 0 },
        },
    }
}

// The remainder of a word of 26 bits by the generator.
fn remainder(word) {
    let left = word;
    for i in 0..16 {
        if (left & (1 << (25 - i))) != 0 {
            left ^= generator() << (15 - i);
        }
    }
    left
}

fn letter(code) {
    if code < 32 || code > 126 { "?" } else { letters()[code - 32].to_string() }
}

fn run(input) {
    let words = offset_words();
    let follows = #{ A: ["B"], B: ["C", "C2"], C: ["D"], C2: ["D"], D: ["A"] };
    let bits = [];
    for c in input.bits {
        if c != '0' && c != '1' {
            throw "the stream holds something else than 0 and 1";
        }
        bits.push(if c == '1' { 1 } else { 0 });
    }
    // the syndrome of the 26 bits from every place on
    let at = [];
    let window = 0;
    for (b, n) in bits {
        window = ((window << 1) | b) & 0x3FFFFFF;
        if n >= 25 {
            at.push(#{ word: window, syndrome: remainder(window) });
        }
    }
    let start = -1;
    let block = "";
    for i in 0..max(0, at.len() - 26) {
        for name in words.keys() {
            if at[i].syndrome == words[name]
                && follows[name].some(|next| at[i + 26].syndrome == offset_words()[next]) {
                start = i;
                block = name;
            }
        }
        if start >= 0 {
            break;
        }
    }
    let steps = [];
    let station = -1;
    let lost = 0;
    let name = ["_", "_", "_", "_", "_", "_", "_", "_"];
    let kind = -1;
    let place = start;
    while place >= 0 && place < at.len() {
        let syndrome = at[place].syndrome;
        if block == "C" && (syndrome == words.C2 || (syndrome != words.C && kind >= 0 && (kind & 0x0800) != 0)) {
            block = "C2";
        }
        let word = at[place].word;
        let wrong = syndrome ^ words[block];
        let state = if wrong == 0 { "good" } else { "lost" };
        let length = 1;
        while state == "lost" && length <= input.repair {
            // the first and the last bit of a burst are wrong, `mid` says which between them
            for mid in 0..(1 << max(0, length - 2)) {
                let burst = if length == 1 { 1 } else { (1 << (length - 1)) | (mid << 1) | 1 };
                for after in 0..(27 - length) {
                    if remainder(burst << after) == wrong {
                        word ^= burst << after;
                        state = "repaired";
                    }
                }
            }
            length += 1;
        }
        let data = if state == "lost" { -1 } else { word >> 10 };
        steps.push(#{ at: place, block: block, syndrome: syndrome, data: data, state: state });
        if data < 0 {
            lost += 1;
        }
        switch block {
            "A" => {
                kind = -1;
                if station < 0 {
                    station = data;
                }
            }
            "B" => kind = data,
            "D" => {
                if data >= 0 && kind >= 0 && kind >> 12 == 0 {
                    name[2 * (kind & 3)] = letter(data >> 8);
                    name[2 * (kind & 3) + 1] = letter(data & 0xFF);
                }
                kind = -1;
            }
        }
        block = follows[block][0];
        place += 26;
    }
    let spelled = "";
    for l in name {
        spelled += l;
    }
    #{ start: start, station: station, name: spelled, lost: lost, steps: steps }
}

// Apart from the division: the block each answer stands for is built as the station builds it, check bits
// and all, by adding up one row for every bit of data that is 1, and laid beside the bits that came in.
fn check(input, output) {
    let words = offset_words();
    let rows = [];
    let row = 1;
    for k in 0..26 {
        rows.push(row);
        row = if (row & 0x200) != 0 { (row << 1) ^ generator() } else { row << 1 };
    }
    let received = |at| {
        let sum = 0;
        for k in 0..26 {
            if input.bits[at + k] == '1' {
                sum ^= rows[25 - k];
            }
        }
        sum
    };
    let order = "ABCD";
    let lost = 0;
    let station = -1;
    let before = -1;
    for (step, k) in output.steps {
        if step.at != output.start + 26 * k || step.syndrome != received.call(step.at)
            || (before >= 0 && order.index_of(step.block[0]) != (before + 1) % 4) {
            return false;
        }
        before = order.index_of(step.block[0]);
        if step.state == "lost" {
            if step.data != -1 || step.syndrome == words[step.block] {
                return false;
            }
            lost += 1;
            continue;
        }
        let first = -1;
        let last = -1;
        let checks = words[step.block];
        for b in 0..16 {
            if (step.data & (1 << (15 - b))) != 0 {
                checks ^= rows[25 - b];
            }
        }
        let built = (step.data << 10) | checks;
        for b in 0..26 {
            if ((built >> (25 - b)) & 1) != (if input.bits[step.at + b] == '1' { 1 } else { 0 }) {
                first = if first < 0 { b } else { first };
                last = b;
            }
        }
        let wrong = if first < 0 { 0 } else { last - first + 1 };
        if (step.state == "good" && wrong != 0) || (step.state == "repaired" && (wrong == 0 || wrong > input.repair)) {
            return false;
        }
        if step.block == "A" && station < 0 {
            station = step.data;
        }
    }
    let whole = if output.start < 0 { 0 } else { (input.bits.len() - output.start) / 26 };
    output.steps.len() == whole && output.lost == lost && output.station == station
        && output.name.len() == 8 && (output.start < 0 || (output.steps[0].state == "good" && output.steps[1].state == "good"))
}
