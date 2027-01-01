//! A frame read into its fields: what a squitter says by itself, and what a reply says once its
//! address is known. That rule is ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD
//! 3-clause; NOTICE.md).

use super::altitude::{altitude, altitude_13, Altitude};
use super::identity::{callsign, comm_b_callsign, squawk};
use super::intent::{operation, target, Operation, Target};
use super::status::{surveillance_status, Capability, Control, DownlinkRequest, Emergency, FlightStatus, Utility};
use super::surface::{surface, Surface};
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
    /// Eight characters, spaces at the end; in formats 20 and 21 too, where one is surely sent.
    pub callsign: Option<[u8; 8]>,
    pub altitude: Option<Altitude>,
    /// A position report from the air.
    pub cpr: Option<Cpr>,
    /// Speed, track and position report from the ground.
    pub surface: Option<Surface>,
    pub velocity: Option<Velocity>,
    /// The four digits the pilot set, as they are read: 7700 is an emergency.
    pub squawk: Option<u16>,
    /// Whether it says it stands on the ground.
    pub on_ground: Option<bool>,
    /// The squawk was changed lately, or is one of an emergency.
    pub alert: Option<bool>,
    /// The pilot pressed the ident button: the special position identification.
    pub ident: Option<bool>,
    pub emergency: Option<Emergency>,
    /// In formats 11 and 17.
    pub capability: Option<Capability>,
    /// In format 18.
    pub control: Option<Control>,
    /// These three in formats 4, 5, 20 and 21.
    pub flight_status: Option<FlightStatus>,
    pub downlink_request: Option<DownlinkRequest>,
    pub utility: Option<Utility>,
    /// Whether a position was taken at a time kept to UTC.
    pub utc: Option<bool>,
    pub target: Option<Target>,
    pub operation: Option<Operation>,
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
    /// length, where the parity does not hold, and for a format 18 of control field 4 or 7: what
    /// stands there in the place of the address is not known here, nor to dump1090 (mode_s.c).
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
        let code = field(frame, 5, 3);
        if df == 18 {
            let control = Control::read(code);
            if matches!(control, Control::Management | Control::Reserved) {
                return None;
            }
            m.control = Some(control);
        } else {
            let capability = Capability::read(code);
            m.capability = Some(capability);
            m.on_ground = capability.on_ground();
        }
        // a coarse position lays its bits out another way
        if long && m.control != Some(Control::TisbCoarse) {
            m.squitter(frame);
        }
        Some(m)
    }

    /// Whether its parity proves that an aircraft of this address is there: it is sent by the
    /// aircraft itself, under its ICAO address, and to no single interrogator. Of format 18 that is
    /// control field 0 alone; the others tell of somebody else or may give another number.
    pub fn proves_address(&self) -> bool {
        match self.df {
            11 | 17 => self.interrogator == 0,
            18 => self.control == Some(Control::Adsb),
            _ => false,
        }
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
            surface: None,
            velocity: None,
            squawk: None,
            on_ground: None,
            alert: None,
            ident: None,
            emergency: None,
            capability: None,
            control: None,
            flight_status: None,
            downlink_request: None,
            utility: None,
            utc: None,
            target: None,
            operation: None,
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
            let squawk = squawk(code);
            m.squawk = Some(squawk);
            m.emergency = Emergency::of_squawk(squawk);
        } else {
            m.altitude = altitude_13(code);
        }
        if matches!(df, 0 | 16) {
            // between aircraft one bit says it
            m.on_ground = Some(field(frame, 5, 1) == 1);
            return Some(m);
        }
        let status = FlightStatus::read(field(frame, 5, 3));
        m.flight_status = Some(status);
        (m.on_ground, m.alert, m.ident) = (status.on_ground(), status.alert(), status.ident());
        m.downlink_request = Some(DownlinkRequest::read(field(frame, 8, 5)));
        m.utility = Some(Utility::read(field(frame, 13, 6)));
        if df >= 20 {
            m.callsign = comm_b_callsign(frame);
        }
        Some(m)
    }

    fn squitter(&mut self, f: &[u8]) {
        self.type_code = field(f, 32, 5) as u8;
        // a ground station that tells of others leaves out what only their own equipment knows
        let own = !matches!(self.control, Some(Control::Tisb | Control::TisbOther));
        match self.type_code {
            tc @ 1..=4 => {
                self.category = Some(((14 - tc) << 4) | field(f, 37, 3) as u8);
                self.callsign = Some(callsign(f, 40));
            }
            5..=8 => {
                self.surface = Some(surface(f));
                self.on_ground = Some(true);
                self.utc = own.then(|| field(f, 52, 1) == 1);
            }
            tc @ (9..=18 | 20..=22) => {
                self.altitude = altitude(field(f, 40, 12), tc >= 20);
                self.cpr = Some(Cpr::read(f));
                self.utc = own.then(|| field(f, 52, 1) == 1);
                let (alert, ident) = surveillance_status(field(f, 37, 2));
                (self.alert, self.ident) = (Some(alert), ident);
            }
            19 => self.velocity = velocity(f),
            28 if own && field(f, 37, 3) == 1 => {
                self.emergency = Emergency::read(field(f, 40, 3));
                // older versions of the standard leave the squawk's bits at zero
                self.squawk = Some(squawk(field(f, 43, 13))).filter(|&s| s != 0);
            }
            29 if own => self.target = target(f),
            31 if own => self.operation = operation(f),
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::crc24;
    use crate::dsp::squitter::tests::{hex, read, VECTORS};
    use crate::dsp::squitter::Reservation;
    use crate::dsp::synth::extended_squitter;

    fn holds(m: &Message, key: &str, v: &str) -> bool {
        let num = || v.parse::<f64>().unwrap();
        let near = |got: Option<f64>, by: f64| (got.unwrap() - num()).abs() < by;
        let speed = || m.velocity.unwrap();
        let cpr = || m.cpr.or(m.surface.map(|s| s.report)).unwrap();
        match key {
            "df" => f64::from(m.df) == num(),
            "icao" => format!("{:06X}", m.icao) == v,
            "tc" => f64::from(m.type_code) == num(),
            "callsign" => m.callsign.unwrap() == *format!("{v:<8}").as_bytes(),
            "alt" => m.altitude == Some(Altitude { feet: num(), gnss: false }),
            "odd" => cpr().odd == (v == "1"),
            "latcpr" => f64::from(cpr().lat) == num(),
            "loncpr" => f64::from(cpr().lon) == num(),
            "taxi" => m.surface.unwrap().speed_kt == Some(num()),
            "roll" => m.surface.unwrap().track_deg == Some(num()),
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

    /// A type code and fields of so many bits after it, from an invented aircraft.
    fn sent(code: u64, fields: &[(u32, u64)]) -> [u8; LONG] {
        assert_eq!(fields.iter().map(|f| f.0).sum::<u32>(), 51);
        extended_squitter(0xABCDEF, fields.iter().fold(code, |v, &(len, x)| v << len | x))
    }

    /// The same frame in a format 18 of this control field.
    fn from_the_ground(f: [u8; LONG], control: u8) -> Message {
        under(f, control).unwrap()
    }

    fn under(mut f: [u8; LONG], control: u8) -> Option<Message> {
        f[0] = 18 << 3 | control;
        let parity = crc24(&f[..11]);
        f[11..].copy_from_slice(&parity.to_be_bytes()[1..]);
        Message::read(&f)
    }

    #[test]
    fn replies_say_their_status_as_the_reference_and_the_book_read_it() {
        let mut seen = 0;
        for line in VECTORS.lines().filter_map(|l| l.strip_prefix("said ")) {
            let words: Vec<&str> = line.split(' ').collect();
            let m = Message::reply(&hex(words[0]), |_| true).unwrap();
            for pair in &words[1..] {
                let (key, v) = pair.split_once('=').unwrap();
                let code = || v.parse().unwrap();
                assert!(match key {
                    "icao" => format!("{:06X}", m.icao) == v,
                    "fs" => m.flight_status == Some(FlightStatus::read(code())),
                    "dr" => m.downlink_request == Some(DownlinkRequest::read(code())),
                    "um" => m.utility == Some(Utility::read(code())),
                    "callsign" => m.callsign == (v != "none").then(|| format!("{v:<8}").into_bytes().try_into().unwrap()),
                    _ => panic!("{key} is no field"),
                }, "{pair}: {m:?}");
            }
            let status = m.flight_status.unwrap();
            assert_eq!((m.on_ground, m.alert, m.ident), (status.on_ground(), status.alert(), status.ident()));
            seen += 1;
        }
        assert!(seen > 15, "{seen}");
        // request 4, interrogator 5 with Comm-B reserved, squawk 7600, an alert on the ground
        let m = Message::reply(&[5 << 3 | 3, 4 << 3 | 0b010, 0b1010_1010, 0xA0 | 0b1010, 0, 0, 0], |_| true).unwrap();
        assert_eq!(m.downlink_request, Some(DownlinkRequest::Broadcast(1)));
        assert_eq!(m.utility, Some(Utility { interrogator: 5, reserved: Reservation::CommB }));
        assert_eq!((m.on_ground, m.alert, m.ident), (Some(true), Some(true), Some(false)));
        // between aircraft none of this is said
        let m = Message::reply(&[0; SHORT], |_| true).unwrap();
        assert_eq!((m.flight_status, m.downlink_request, m.utility, m.alert), (None, None, None, None));
    }

    #[test]
    fn an_emergency_is_declared_by_squawk_or_in_words() {
        let reply = |code: u32| {
            let [.., a, b] = code.to_be_bytes();
            Message::reply(&[5 << 3, 0, a, b, 0, 0, 0], |_| true).unwrap()
        };
        assert_eq!((reply(0x0AAA).squawk, reply(0x0AAA).emergency), (Some(7700), Some(Emergency::General)));
        assert_eq!(reply(0).emergency, None);
        let status = |subtype, state, squawk| {
            let f = sent(28, &[(3, subtype), (3, state), (13, squawk), (32, 0)]);
            let m = Message::read(&f).unwrap();
            assert_eq!(from_the_ground(f, 6).emergency, m.emergency);
            assert_eq!(from_the_ground(f, 2).emergency, None, "a ground station knows of none");
            (m.emergency, m.squawk)
        };
        assert_eq!(status(1, 5, 0x0AAA), (Some(Emergency::UnlawfulInterference), Some(7700)));
        assert_eq!(status(1, 0, 0), (Some(Emergency::No), None));
        assert_eq!(status(1, 7, 0), (None, None));
        assert_eq!(status(2, 5, 0x0AAA), (None, None), "a resolution advisory");
    }

    #[test]
    fn a_position_in_the_air_says_an_alert_or_an_ident_and_its_clock() {
        let said = |status, utc| {
            let m = Message::read(&sent(11, &[(2, status), (1, 0), (12, 0xC38), (1, utc), (35, 0)])).unwrap();
            (m.alert, m.ident, m.utc)
        };
        assert_eq!(said(0, 0), (Some(false), Some(false), Some(false)));
        assert_eq!(said(1, 1), (Some(true), None, Some(true)));
        assert_eq!(said(2, 0), (Some(true), None, Some(false)));
        assert_eq!(said(3, 0), (Some(false), Some(true), Some(false)));
    }

    #[test]
    fn a_sender_says_what_it_is_and_where_it_stands() {
        let own = read("8C4841753A9A153237AEF0F275BE");
        assert_eq!((own.capability, own.on_ground, own.cpr), (Some(Capability::Ground), Some(true), None));
        let all_call = read("5D484FDEA248F5");
        assert_eq!((all_call.capability, all_call.on_ground), (Some(Capability::Airborne), Some(false)));
        // the surface says so itself where the capability does not
        let f = sent(6, &[(7, 0), (1, 0), (7, 0), (1, 1), (35, 0)]);
        assert_eq!(Message::read(&f).unwrap().on_ground, Some(true));
        for (code, control, utc) in [(0, Control::Adsb, Some(true)), (5, Control::TisbOther, None)] {
            let m = from_the_ground(f, code);
            assert_eq!((m.control, m.capability, m.on_ground, m.utc), (Some(control), None, Some(true), utc));
        }
        let coarse = from_the_ground(f, 3);
        assert_eq!((coarse.control, coarse.surface, coarse.type_code), (Some(Control::TisbCoarse), None, 0));
    }

    #[test]
    fn only_an_aircraft_that_speaks_for_itself_proves_its_address() {
        let f = sent(6, &[(7, 0), (1, 0), (7, 0), (1, 1), (35, 0)]);
        assert!(Message::read(&f).unwrap().proves_address() && read("5D484FDEA248F5").interrogator == 22);
        assert!(!read("5D484FDEA248F5").proves_address() && !Message::reply(&[0; SHORT], |_| true).unwrap().proves_address());
        let said: Vec<Option<bool>> = (0..8).map(|c| under(f, c).map(|m| m.proves_address())).collect();
        let (yes, no) = (Some(true), Some(false));
        assert_eq!(said, [yes, no, no, no, None, no, no, None], "4 and 7 hold no address that is known of");
    }
}
