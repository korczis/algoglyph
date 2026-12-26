//! A frame read into its fields: what a squitter says by itself, and what a reply says once its
//! address is known. That rule is ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD
//! 3-clause; NOTICE.md).

use super::altitude::{altitude, altitude_13, Altitude};
use super::identity::{callsign, squawk};
use super::velocity::{velocity, Velocity};
use super::{field, syndrome, Cpr, LONG, SHORT};

/// The fields of a frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Message {
    /// The downlink format: 11 an all-call reply, 17 an aircraft's squitter, 18 one of a ground
    /// station or of a transmitter that is no transponder; 0, 4, 5, 16, 20 and 21 a reply to a radar
    /// or to another aircraft.
    pub df: u8,
    /// The 24-bit address: the aircraft's own in formats 11 and 17.
    pub icao: u32,
    /// What a format 11 leaves in its parity: the interrogator it answers, 0 for a squitter.
    pub interrogator: u8,
    /// The type code of an extended squitter; 0 without one.
    pub type_code: u8,
    /// Letter and number, as hexadecimal shows them: `0xA3` is A3, a large aeroplane.
    pub category: Option<u8>,
    /// Eight characters, spaces at the end.
    pub callsign: Option<[u8; 8]>,
    pub altitude: Option<Altitude>,
    pub cpr: Option<Cpr>,
    pub velocity: Option<Velocity>,
    /// The four digits the pilot set, as they are read: 7700 is an emergency.
    pub squawk: Option<u16>,
    /// Whether a reply says it stands on the ground.
    pub on_ground: Option<bool>,
}

/// The bytes of a frame of this downlink format; `None` for one that is not read.
pub fn length(df: u8) -> Option<usize> {
    match df {
        0 | 4 | 5 | 11 => Some(SHORT),
        16 | 17 | 18 | 20 | 21 => Some(LONG),
        _ => None,
    }
}

impl Message {
    /// Read a frame of format 11 (7 bytes), 17 or 18 (14 bytes). `None` for another format or
    /// length, or where the parity does not hold.
    pub fn read(frame: &[u8]) -> Option<Self> {
        let df = frame.first()? >> 3;
        let long = matches!(df, 17 | 18);
        if frame.len() != if long { LONG } else { SHORT } || !(long || df == 11) {
            return None;
        }
        let left = syndrome(frame);
        if left >= if long { 1 } else { 0x80 } {
            return None;
        }
        let mut m = Self::empty(df, field(frame, 8, 24));
        m.interrogator = left as u8;
        // formats 18 of control fields 3, 4 and 7 lay their bits out another way
        if long && !(df == 18 && matches!(frame[0] & 7, 3 | 4 | 7)) {
            m.squitter(frame);
        }
        Some(m)
    }

    fn empty(df: u8, icao: u32) -> Self {
        Self {
            df,
            icao,
            interrogator: 0,
            type_code: 0,
            category: None,
            callsign: None,
            altitude: None,
            cpr: None,
            velocity: None,
            squawk: None,
            on_ground: None,
        }
    }

    /// Read a reply: format 0, 4 or 5 (7 bytes), 16, 20 or 21 (14 bytes). Its parity is mixed with
    /// the address, so any bits give some address, and only `known` tells a reply from noise.
    /// `None` for an address it does not know, and for another format or length.
    pub fn reply(frame: &[u8], known: impl Fn(u32) -> bool) -> Option<Self> {
        let df = frame.first()? >> 3;
        if matches!(df, 11 | 17 | 18) || length(df) != Some(frame.len()) {
            return None;
        }
        let icao = syndrome(frame);
        if !known(icao) {
            return None;
        }
        let mut m = Self::empty(df, icao);
        let code = field(frame, 19, 13);
        if matches!(df, 5 | 21) {
            m.squawk = Some(squawk(code));
        } else {
            m.altitude = altitude_13(code);
        }
        m.on_ground = match (df, frame[0] & 7) {
            // between aircraft one bit says it
            (0 | 16, _) => Some(field(frame, 5, 1) == 1),
            (_, 0 | 2) => Some(false),
            (_, 1 | 3) => Some(true),
            // an alert or an ident is given in the air and on the ground alike
            _ => None,
        };
        Some(m)
    }

    fn squitter(&mut self, f: &[u8]) {
        self.type_code = field(f, 32, 5) as u8;
        match self.type_code {
            tc @ 1..=4 => {
                self.category = Some(((14 - tc) << 4) | field(f, 37, 3) as u8);
                self.callsign = Some(callsign(f, 40));
            }
            tc @ (9..=18 | 20..=22) => {
                self.altitude = altitude(field(f, 40, 12), tc >= 20);
                self.cpr = Some(Cpr {
                    odd: field(f, 53, 1) == 1,
                    lat: field(f, 54, 17),
                    lon: field(f, 71, 17),
                });
            }
            19 => self.velocity = velocity(f),
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::crc24;
    use crate::dsp::squitter::tests::{hex, read, VECTORS};

    fn holds(m: &Message, key: &str, v: &str) -> bool {
        let num = || v.parse::<f64>().unwrap();
        let near = |got: Option<f64>, by: f64| (got.unwrap() - num()).abs() < by;
        let (cpr, speed) = (|| m.cpr.unwrap(), || m.velocity.unwrap());
        match key {
            "df" => f64::from(m.df) == num(),
            "icao" => format!("{:06X}", m.icao) == v,
            "tc" => f64::from(m.type_code) == num(),
            "callsign" => m.callsign.unwrap() == *format!("{v:<8}").as_bytes(),
            "alt" => m.altitude == Some(Altitude { feet: num(), gnss: false }),
            "odd" => cpr().odd == (v == "1"),
            "latcpr" => f64::from(cpr().lat) == num(),
            "loncpr" => f64::from(cpr().lon) == num(),
            "speed" => near(speed().speed_kt, 0.01),
            "track" => near(speed().track_deg, 0.01),
            "vertical" => speed().vertical_fpm == Some(num()),
            "kind" => format!("{:?}", speed().kind) == v,
            "interrogator" => f64::from(m.interrogator) == num(),
            _ => panic!("{key} is no field"),
        }
    }

    #[test]
    fn published_frames_read_as_published() {
        let mut seen = 0;
        for line in VECTORS.lines().filter(|l| l.starts_with("frame ")) {
            let mut words = line.split(' ').skip(1);
            let m = read(words.next().unwrap());
            for pair in words {
                let (key, v) = pair.split_once('=').unwrap();
                assert!(holds(&m, key, v), "{pair}: {m:?}");
                seen += 1;
            }
        }
        assert!(seen > 30, "{seen}");
    }

    #[test]
    fn replies_read_as_the_reference_reads_them() {
        let mut seen = 0;
        for line in VECTORS.lines().filter(|l| l.starts_with("reply ")) {
            let words: Vec<&str> = line.split(' ').skip(1).collect();
            let icao = words[2].strip_prefix("icao=").unwrap();
            let address = u32::from_str_radix(icao, 16).unwrap();
            let bytes = hex(words[0]);
            let m = Message::reply(&bytes, |a| a == address).unwrap_or_else(|| panic!("{line}"));
            assert_eq!((format!("df={}", m.df), format!("{:06X}", m.icao)), (words[1].into(), icao.into()));
            match words[3].split_once('=').unwrap() {
                ("squawk", v) => assert_eq!((m.squawk, m.altitude), (Some(v.parse().unwrap()), None), "{line}"),
                (_, v) => {
                    let feet = v.parse().unwrap();
                    assert_eq!((m.altitude, m.squawk), (Some(Altitude { feet, gnss: false }), None), "{line}");
                }
            }
            assert_eq!(Message::reply(&bytes, |_| false), None, "nobody knows it");
            assert_eq!(Message::read(&bytes), None, "it proves nothing by itself");
            seen += 1;
        }
        assert!(seen > 20, "{seen}");
    }

    #[test]
    fn the_ground_is_told_where_it_is_said() {
        let ground = |first: u8, len: usize| {
            let mut f = vec![0; len];
            f[0] = first;
            Message::reply(&f, |_| true).unwrap().on_ground
        };
        let said = [0, 1, 2, 3, 4, 5].map(|status| ground(4 << 3 | status, SHORT));
        assert_eq!(said, [Some(false), Some(true), Some(false), Some(true), None, None]);
        assert_eq!((ground(0, SHORT), ground(4, SHORT), ground(16 << 3 | 4, LONG)), (Some(false), Some(true), Some(true)));
        // a squitter is no reply, nor is a cut frame or a format nobody reads
        for (first, len) in [(17 << 3, LONG), (11 << 3, SHORT), (4 << 3, LONG), (20 << 3, SHORT), (24 << 3, LONG)] {
            let mut f = vec![0; len];
            f[0] = first;
            assert_eq!(Message::reply(&f, |_| true), None);
        }
        assert_eq!(Message::reply(&[], |_| true), None);
    }

    #[test]
    fn other_formats_and_lengths_are_refused() {
        assert_eq!(Message::read(&[]), None);
        assert_eq!(Message::read(&hex("8D4840D6202CC3")), None);
        assert_eq!(Message::read(&hex("A0001910CC300030AA0000EAE004")), None);
        let mut f = hex("8D4840D6202CC371C32CE0576098");
        // a coarse TIS-B report: its address, and no field of another layout
        f[0] = (18 << 3) | 3;
        let crc = crc24(&f[..11]);
        f[11..].copy_from_slice(&crc.to_be_bytes()[1..]);
        let m = Message::read(&f).unwrap();
        assert_eq!((m.df, m.icao, m.type_code, m.callsign), (18, 0x4840D6, 0, None));
    }
}
