//! What a frame of packet radio says of itself: who sends to whom, through which stations, and the
//! text. The layout is AX.25 Link Access Protocol v2.2. [`super::hdlc`] finds the frames.

/// The shortest frame: two addresses and the control byte.
pub const LEAST: usize = 15;
/// The longest read: ten addresses, control, protocol, and four times the usual 256 bytes of text.
pub const MOST: usize = 70 + 2 + 1024;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Station {
    pub call: String,
    /// The number after the dash, 0 to 15; 0 is not written.
    pub ssid: u8,
    /// Of a station on the way: it has sent the frame on.
    pub passed: bool,
}

impl core::fmt::Display for Station {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str(&self.call)?;
        if self.ssid > 0 {
            write!(f, "-{}", self.ssid)?;
        }
        if self.passed { f.write_str("*") } else { Ok(()) }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// Part of a connection, with its text.
    Information,
    /// Of a connection, without text: received, not ready, rejected.
    Supervisory,
    /// To whoever hears it: beacons, APRS.
    Unconnected,
    /// Opens, ends or tests a connection.
    Command,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Packet<'a> {
    pub to: Station,
    pub from: Station,
    pub way: Vec<Station>,
    pub kind: Kind,
    /// What the text is, where the frame says it: 0xF0 is plain text.
    pub protocol: Option<u8>,
    pub text: &'a [u8],
}

/// One address: six letters or digits, spaces only behind them, each a bit to the left.
fn station(b: &[u8]) -> Option<Station> {
    if b[..6].iter().any(|c| c & 1 == 1) {
        return None;
    }
    let call: String = b[..6].iter().map(|c| char::from(c >> 1)).collect();
    let call = call.trim_end_matches(' ');
    let plain = |c: char| c.is_ascii_uppercase() || c.is_ascii_digit();
    (!call.is_empty() && call.chars().all(plain))
        .then(|| Station { call: call.into(), ssid: b[6] >> 1 & 15, passed: false })
}

/// Reads a frame without its check. `None` where it is no AX.25: other links use the same frames.
pub fn packet(frame: &[u8]) -> Option<Packet<'_>> {
    // the lowest bit of an address's last byte says that no more follow
    let n = frame.chunks_exact(7).take(10).position(|a| a[6] & 1 == 1)? + 1;
    if n < 2 {
        return None;
    }
    let mut all = frame.chunks_exact(7).take(n).map(station);
    let (to, from) = (all.next()??, all.next()??);
    let mut way = all.collect::<Option<Vec<_>>>()?;
    for (s, a) in way.iter_mut().zip(frame[14..].chunks_exact(7)) {
        s.passed = a[6] & 0x80 != 0;
    }
    let (&control, rest) = frame[7 * n..].split_first()?;
    let kind = match control {
        c if c & 1 == 0 => Kind::Information,
        c if c & 3 == 1 => Kind::Supervisory,
        c if c & 0xEF == 3 => Kind::Unconnected,
        _ => Kind::Command,
    };
    let (protocol, text) = match kind {
        Kind::Information | Kind::Unconnected => {
            let (&p, text) = rest.split_first()?;
            (Some(p), text)
        }
        _ => (None, rest),
    };
    Some(Packet { to, from, way, kind, protocol, text })
}

#[cfg(test)]
mod tests {
    use super::super::clock::SymbolClock;
    use super::super::hdlc::{levels, Frames};
    use super::super::tones::TonePair;
    use super::*;

    fn address(call: &str, ssid: u8, high: bool, last: bool) -> Vec<u8> {
        let mut a: Vec<u8> = format!("{call:<6}").bytes().map(|c| c << 1).collect();
        a.push(u8::from(high) << 7 | 0x60 | ssid << 1 | u8::from(last));
        a
    }
    fn beacon(text: &str) -> Vec<u8> {
        [address("APRS", 0, true, false), address("N0CALL", 7, false, false), address("WIDE1", 1, true, false),
            address("WIDE2", 2, false, true), vec![0x03, 0xF0], text.as_bytes().to_vec()].concat()
    }

    #[test]
    fn a_beacon_says_who_sent_it_through_whom_and_what() {
        let frame = beacon("!4903.50N/07201.75W-Test");
        let p = packet(&frame).unwrap();
        let way: Vec<String> = p.way.iter().map(ToString::to_string).collect();
        assert_eq!((p.from.to_string(), p.to.to_string(), way), ("N0CALL-7".into(), "APRS".into(), vec!["WIDE1-1*".to_string(), "WIDE2-2".into()]));
        assert_eq!((p.kind, p.protocol, p.text), (Kind::Unconnected, Some(0xF0), &b"!4903.50N/07201.75W-Test"[..]));
    }

    #[test]
    fn each_kind_of_frame_is_told_from_its_control_byte() {
        let with = |rest: &[u8]| [address("N0CALL", 1, true, false), address("N0CALL", 2, false, true), rest.to_vec()].concat();
        for (rest, kind, protocol, text) in [(&[0x22, 0xF0, b'h', b'i'][..], Kind::Information, Some(0xF0), &b"hi"[..]), (&[0x51], Kind::Supervisory, None, b""),
            (&[0x13, 0xF0], Kind::Unconnected, Some(0xF0), b""), (&[0x3F], Kind::Command, None, b"")] {
            let frame = with(rest);
            let p = packet(&frame).unwrap();
            assert_eq!((p.kind, p.protocol, p.text), (kind, protocol, text));
        }
        // text without its protocol, and no control byte at all
        assert!(packet(&with(&[0x03])).is_none() && packet(&with(&[])).is_none());
    }

    #[test]
    fn what_is_no_packet_is_refused() {
        let good = beacon("x");
        for (at, value) in [(0, b'a' << 1), (1, b'P' << 1 | 1), (2, b' ' << 1), (0, b' ' << 1), (6, 0x61)] {
            let mut bad = good.clone();
            bad[at] = value;
            assert!(packet(&bad).is_none(), "byte {at} as {value:#x}");
        }
        assert!(packet(&[0x40; 100]).is_none() && packet(&[]).is_none());
    }

    /// From the sound to the words, the tones written here and not by the library's modulator.
    #[test]
    fn packets_are_read_from_sound_with_noise_and_with_one_tone_far_quieter() {
        const RATE: f64 = 48_000.0;
        let mut seed = 0x2545_F491u32;
        let mut random = || { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; f64::from(seed) / 4_294_967_296.0 };
        for (tones, baud, loud, db) in [([1200.0, 2200.0], 1200.0, [0.5, 0.5], 16.0), ([1200.0, 2200.0], 1200.0, [0.5, 0.17], 99.0),
            ([1200.0, 2200.0], 1200.0, [0.17, 0.5], 99.0), ([1600.0, 1800.0], 300.0, [0.5, 0.5], 99.0)] {
            let sigma = 0.5 * (RATE / baud / (4.0 * 10f64.powf(db / 10.0))).sqrt();
            let (mut frames, mut soft, mut bits, mut got) = (Frames::new(LEAST, MOST).unwrap(), Vec::new(), Vec::new(), Vec::new());
            let (mut pair, mut clock) = (TonePair::new(tones[0], tones[1], baud, RATE).unwrap(), SymbolClock::new(RATE / baud).unwrap());
            let mut phase = 0.0f64;
            for k in 0..20 {
                let keyed = levels(&beacon(&format!("packet {k}")), 40);
                // each packet begins at an instant of its own, after a silence with noise
                let gap = 3000 + 137 * k;
                let sound: Vec<f32> = (0..gap + (keyed.len() as f64 * RATE / baud) as usize).map(|i| {
                    let noise = sigma * (-2.0 * random().max(1e-300).ln()).sqrt() * (core::f64::consts::TAU * random()).cos();
                    if i < gap { return noise as f32; }
                    let k = usize::from(!keyed[(((i - gap) as f64 * baud / RATE) as usize).min(keyed.len() - 1)]);
                    phase = (phase + core::f64::consts::TAU * tones[k] / RATE) % core::f64::consts::TAU;
                    (loud[k] * phase.sin() + noise) as f32
                }).collect();
                soft.clear();
                bits.clear();
                pair.process(&sound, &mut soft);
                clock.process(&soft, &mut bits);
                frames.process(&bits, |f| got.push(String::from_utf8_lossy(packet(f).unwrap().text).into_owned()));
            }
            // the last one ends in the detector's delay of a symbol or two
            println!("{tones:?} {loud:?} {db} dB: {} of 20, {} damaged", got.len(), frames.damaged());
            assert!(got.len() >= 19 && got.iter().enumerate().all(|(i, t)| *t == format!("packet {i}")), "{got:?}");
        }
    }
}
