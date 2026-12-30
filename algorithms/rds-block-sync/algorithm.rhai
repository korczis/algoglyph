//! # RDS block synchronisation
//!
//! Where the blocks of the Radio Data System begin in a stream of bits, and what the station says in them.
//!
//! A station sends its name in blocks of 26 bits: 16 of data and 10 that check them, with one of the
//! words A, B, C, C2 or D added to say which block of its group of four it is. Divided by the
//! generator, a block without errors leaves just that word, its `syndrome`. So the search slides
//! along bit by bit until a place and the place 26 bits on show two words that follow each other; that
//! is `start`, or −1. From there every 26 bits are a block, whose word is known in advance: C or C2 goes by
//! a bit of the B before it, or by the syndrome where that B is lost. A block with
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
        // the second block says which of the two the third is; only where it was lost does the syndrome decide
        if block == "C" && (if kind >= 0 { (kind & 0x0800) != 0 } else { syndrome == words.C2 }) {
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
    // the start: every syndrome from the one before, the new bit in and the oldest out, and the first two that follow
    let gone = rows[25] << 1;
    gone = if (gone & 0x400) != 0 { gone ^ generator() } else { gone };
    let follows = #{ A: ["B"], B: ["C", "C2"], C: ["D"], C2: ["D"], D: ["A"] };
    let named = [];
    let left = 0;
    let first_pair = -1;
    for n in 0..input.bits.len() {
        left = (left << 1) ^ (if input.bits[n] == '1' { 1 } else { 0 });
        if (left & 0x400) != 0 {
            left ^= generator();
        }
        if n >= 26 && input.bits[n - 26] == '1' {
            left ^= gone;
        }
        let name = "";
        if n >= 25 {
            for word in words.keys() {
                if words[word] == left {
                    name = word;
                }
            }
        }
        named.push(name);
        if first_pair < 0 && n >= 51 && named[n - 26] != "" && follows[named[n - 26]].contains(name) {
            first_pair = n - 51;
        }
    }
    if output.start != first_pair || (first_pair < 0 && (output.station != -1 || output.name != "________")) {
        return false;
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
    // what is left by one burst within the repair: its lowest bit, and any of those above it
    let mended = [];
    for low in 0..if input.repair > 0 { 26 } else { 0 } {
        for shape in 0..(1 << max(0, min(input.repair, 26 - low) - 1)) {
            let sum = rows[low];
            for k in 1..input.repair {
                if (shape & (1 << (k - 1))) != 0 {
                    sum ^= rows[low + k];
                }
            }
            mended.push(sum);
        }
    }
    let order = "ABCD";
    let lost = 0;
    let station = -1;
    let before = -1;
    let second = -1;
    let letters_told = ["_", "_", "_", "_", "_", "_", "_", "_"];
    for (step, k) in output.steps {
        if step.at != output.start + 26 * k || step.syndrome != received.call(step.at)
            || (before >= 0 && order.index_of(step.block[0]) != (before + 1) % 4) || (before < 0 && step.block != named[step.at + 25]) {
            return false;
        }
        before = order.index_of(step.block[0]);
        if before == 0 {
            second = -1;
        }
        // the third block goes by a bit of the second, and by its own syndrome where that was lost
        if before == 2 && (step.block == "C2") != (if second >= 0 { (second >> 11) % 2 == 1 } else { step.syndrome == words.C2 }) {
            return false;
        }
        if step.state == "lost" {
            let left = step.syndrome ^ words[step.block];
            if step.data != -1 || left == 0 || mended.contains(left) {
                return false;
            }
            lost += 1;
            continue;
        }
        if step.data < 0 || step.data > 0xFFFF {
            return false;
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
        if step.state != (if wrong == 0 { "good" } else { "repaired" }) || wrong > input.repair {
            return false;
        }
        if step.block == "A" && station < 0 {
            station = step.data;
        }
        if step.block == "B" {
            second = step.data;
        }
        if step.block == "D" && second >= 0 && second < 0x1000 {
            letters_told[second % 4 * 2] = letter(step.data / 256);
            letters_told[second % 4 * 2 + 1] = letter(step.data % 256);
        }
    }
    let whole = if output.start < 0 { 0 } else { (input.bits.len() - output.start) / 26 };
    let spelled = "";
    for l in letters_told {
        spelled += l;
    }
    output.steps.len() == whole && output.lost == lost && output.station == station && output.name == spelled
}
