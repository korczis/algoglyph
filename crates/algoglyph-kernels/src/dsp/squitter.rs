//! What a Mode S squitter says: the CRC-24 parity and the repair of one damaged bit, the fields
//! of an extended squitter (ADS-B), and [`Tracker`], which pairs an aircraft's even and odd
//! position reports into a latitude and longitude. No signal here: [`super::mode_s`] finds the
//! frames in one.
//!
//! The layouts are RTCA DO-260B's, as "The 1090 Megahertz Riddle" (mode-s.org) writes them down.
//! Read: identification, airborne position (barometric and GNSS height), airborne velocity. Not
//! read: surface position, altitude in 100 ft Gillham code, status messages; such a frame still
//! gives its address and type.

/// The CRC's generator polynomial, x^24 and all.
pub const GENERATOR: u32 = 0x1FF_F409;
/// An even and an odd report older than this many seconds are not paired: the aircraft may have
/// crossed into another zone between them, and the position would lie far off.
pub const PAIRING_S: f64 = 10.0;
/// The aircraft a [`Tracker`] remembers; a new one past them replaces the one heard longest ago.
pub const AIRCRAFT: usize = 512;
/// The bytes of a long frame.
pub const LONG: usize = 14;
/// The bytes of a short frame.
pub const SHORT: usize = 7;

const CRC: [u32; 256] = {
    let mut table = [0; 256];
    let mut i = 0;
    while i < 256 {
        let mut crc = (i as u32) << 16;
        let mut b = 0;
        while b < 8 {
            crc <<= 1;
            if crc & 0x100_0000 != 0 {
                crc ^= GENERATOR;
            }
            b += 1;
        }
        table[i] = crc;
        i += 1;
    }
    table
};

/// The CRC-24 remainder of `bytes`.
pub fn crc24(bytes: &[u8]) -> u32 {
    bytes.iter().fold(0, |crc, &b| {
        ((crc << 8) & 0xFF_FFFF) ^ CRC[((crc >> 16) as u8 ^ b) as usize]
    })
}

/// The parity a frame carries against the one its bits give: 0 for an undamaged squitter.
pub fn syndrome(frame: &[u8]) -> u32 {
    let (data, parity) = frame.split_at(frame.len() - 3);
    crc24(data) ^ field(parity, 0, 24)
}

/// The bit whose damage alone leaves `syndrome` in a long frame, counted from the first.
pub fn damaged_bit(syndrome: u32) -> Option<usize> {
    // the last bit leaves 1, and each bit before it leaves the next power of x
    let mut left = 1;
    for bit in (0..8 * LONG).rev() {
        if left == syndrome {
            return Some(bit);
        }
        left <<= 1;
        if left & 0x100_0000 != 0 {
            left ^= GENERATOR;
        }
    }
    None
}

/// `len` bits (at most 32) from bit `from` of `bytes`.
fn field(bytes: &[u8], from: usize, len: usize) -> u32 {
    (from..from + len).fold(0, |v, i| {
        (v << 1) | u32::from((bytes[i / 8] >> (7 - i % 8)) & 1)
    })
}

/// A compact position report: 17 bits of latitude and of longitude within a zone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cpr {
    pub odd: bool,
    pub lat: u32,
    pub lon: u32,
}

/// What a velocity message measures.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SpeedKind {
    Ground,
    Indicated,
    True,
}

/// An airborne velocity.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Velocity {
    pub kind: SpeedKind,
    /// Knots.
    pub speed_kt: Option<f64>,
    /// Degrees clockwise from north: the track over ground, or the heading beside an airspeed.
    pub track_deg: Option<f64>,
    /// Feet per minute, up positive.
    pub vertical_fpm: Option<f64>,
}

/// An altitude and what measured it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Altitude {
    pub feet: f64,
    /// Height above the ellipsoid by satellite, not by air pressure.
    pub gnss: bool,
}

/// The fields of a frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Message {
    /// The downlink format: 11 an all-call reply, 17 an aircraft's squitter, 18 one of a ground
    /// station or of a transmitter that is no transponder.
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
}

/// The six-bit characters of a callsign; `?` stands where the code has none.
const CHARACTERS: &[u8; 64] = b"?ABCDEFGHIJKLMNOPQRSTUVWXYZ????? ???????????????0123456789??????";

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
        let mut m = Self {
            df,
            icao: field(frame, 8, 24),
            interrogator: left as u8,
            type_code: 0,
            category: None,
            callsign: None,
            altitude: None,
            cpr: None,
            velocity: None,
        };
        // formats 18 of control fields 3, 4 and 7 lay their bits out another way
        if long && !(df == 18 && matches!(frame[0] & 7, 3 | 4 | 7)) {
            m.squitter(frame);
        }
        Some(m)
    }

    fn squitter(&mut self, f: &[u8]) {
        self.type_code = field(f, 32, 5) as u8;
        match self.type_code {
            tc @ 1..=4 => {
                self.category = Some(((14 - tc) << 4) | field(f, 37, 3) as u8);
                self.callsign = Some(core::array::from_fn(|i| {
                    CHARACTERS[field(f, 40 + 6 * i, 6) as usize]
                }));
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

fn altitude(code: u32, gnss: bool) -> Option<Altitude> {
    let feet = if gnss {
        // metres; 0 says there is none
        (code != 0).then(|| f64::from(code) / 0.3048)
    } else {
        // bit 4 says steps of 25 ft; without it the code is Gillham's
        (code & 0x10 != 0).then(|| f64::from(((code >> 5) << 4) | (code & 0xF)) * 25.0 - 1000.0)
    };
    feet.map(|feet| Altitude { feet, gnss })
}

fn velocity(f: &[u8]) -> Option<Velocity> {
    let subtype = field(f, 37, 3);
    if !(1..=4).contains(&subtype) {
        return None;
    }
    // supersonic aircraft count in steps of 4 knots; a field of 0 says there is no value
    let step = if subtype % 2 == 0 { 4.0 } else { 1.0 };
    let value = |from, len| match field(f, from, len) {
        0 => None,
        v => Some(f64::from(v - 1)),
    };
    let signed = |sign, v: f64| if field(f, sign, 1) == 1 { -v } else { v };
    let vertical_fpm = value(69, 9).map(|v| signed(68, 64.0 * v));
    if subtype > 2 {
        return Some(Velocity {
            kind: if field(f, 56, 1) == 1 {
                SpeedKind::True
            } else {
                SpeedKind::Indicated
            },
            speed_kt: value(57, 10).map(|v| step * v),
            track_deg: (field(f, 45, 1) == 1).then(|| f64::from(field(f, 46, 10)) * 360.0 / 1024.0),
            vertical_fpm,
        });
    }
    let ground = value(46, 10).zip(value(57, 10)).map(|(ew, ns)| {
        let (east, north) = (signed(45, step * ew), signed(56, step * ns));
        let track = east.atan2(north).to_degrees().rem_euclid(360.0);
        (east.hypot(north), track)
    });
    Some(Velocity {
        kind: SpeedKind::Ground,
        speed_kt: ground.map(|g| g.0),
        // a hovering helicopter goes nowhere
        track_deg: ground.filter(|g| g.0 > 0.0).map(|g| g.1),
        vertical_fpm,
    })
}

/// The number of longitude zones at a latitude, 1 to 59.
pub fn longitude_zones(lat: f64) -> u32 {
    let a = lat.abs();
    if a >= 87.0 {
        return if a > 87.0 { 1 } else { 2 };
    }
    let k = 1.0 - (core::f64::consts::PI / 30.0).cos();
    let c = 1.0 - k / a.to_radians().cos().powi(2);
    ((core::f64::consts::TAU / c.acos()).floor() as u32).min(59)
}

/// The position an even and an odd report give together, at the time of the odd one when
/// `newest_odd`: latitude and longitude in degrees. `None` where the two lie in latitudes with
/// different numbers of longitude zones, or at no latitude at all.
pub fn position(even: Cpr, odd: Cpr, newest_odd: bool) -> Option<(f64, f64)> {
    let part = |v: u32| f64::from(v) / f64::from(1 << 17);
    let (le, lo) = (part(even.lat), part(odd.lat));
    let j = (59.0 * le - 60.0 * lo + 0.5).floor();
    let wrap = |lat: f64| if lat >= 270.0 { lat - 360.0 } else { lat };
    let lat_even = wrap(6.0 * (j.rem_euclid(60.0) + le));
    let lat_odd = wrap(360.0 / 59.0 * (j.rem_euclid(59.0) + lo));
    let zones = longitude_zones(lat_even);
    if zones != longitude_zones(lat_odd) {
        return None;
    }
    let lat = if newest_odd { lat_odd } else { lat_even };
    if lat.abs() > 90.0 {
        return None;
    }
    let (ge, go) = (part(even.lon), part(odd.lon));
    let nl = f64::from(zones);
    let m = (ge * (nl - 1.0) - go * nl + 0.5).floor();
    let n = (nl - f64::from(u8::from(newest_odd))).max(1.0);
    let lon = 360.0 / n * (m.rem_euclid(n) + if newest_odd { go } else { ge });
    Some((lat, if lon >= 180.0 { lon - 360.0 } else { lon }))
}

#[derive(Clone, Copy, Debug)]
struct Track {
    icao: u32,
    heard: f64,
    /// The last even and the last odd report, each with its time.
    reports: [Option<(Cpr, f64)>; 2],
}

/// The aircraft heard, and their last position reports.
#[derive(Clone, Debug)]
pub struct Tracker {
    tracks: Vec<Track>,
}

impl Default for Tracker {
    fn default() -> Self {
        Self::new()
    }
}

impl Tracker {
    pub fn new() -> Self {
        Self {
            tracks: Vec::with_capacity(AIRCRAFT),
        }
    }

    /// Whether a frame of this address was taken before.
    pub fn knows(&self, icao: u32) -> bool {
        self.tracks.iter().any(|t| t.icao == icao)
    }

    /// Take a message received `at` seconds, a clock that never runs back; the position it
    /// completes: its own report with the newest of the other parity, at most [`PAIRING_S`] old.
    pub fn take(&mut self, m: &Message, at: f64) -> Option<(f64, f64)> {
        let i = self.slot(m.icao, at);
        let t = &mut self.tracks[i];
        t.heard = at;
        let cpr = m.cpr?;
        t.reports[usize::from(cpr.odd)] = Some((cpr, at));
        let [(even, te), (odd, to)] = [t.reports[0]?, t.reports[1]?];
        if (te - to).abs() > PAIRING_S {
            return None;
        }
        position(even, odd, cpr.odd)
    }

    /// Where this address is kept: a new one at the end, or in place of the oldest.
    fn slot(&mut self, icao: u32, at: f64) -> usize {
        if let Some(i) = self.tracks.iter().position(|t| t.icao == icao) {
            return i;
        }
        let new = Track {
            icao,
            heard: at,
            reports: [None; 2],
        };
        if self.tracks.len() < AIRCRAFT {
            self.tracks.push(new);
            return self.tracks.len() - 1;
        }
        let heard = |i: usize| self.tracks[i].heard;
        let i = (0..AIRCRAFT).fold(0, |o, i| if heard(i) < heard(o) { i } else { o });
        self.tracks[i] = new;
        i
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub(crate) fn hex(s: &str) -> Vec<u8> {
        let digit = |i| u8::from_str_radix(&s[i..i + 2], 16).unwrap();
        (0..s.len()).step_by(2).map(digit).collect()
    }

    fn read(s: &str) -> Message {
        Message::read(&hex(s)).unwrap_or_else(|| panic!("{s} is a frame"))
    }

    // The plate adsb-cpr (src/kernels/signal/_adsb.ts) answers to the same file, in
    // test/mode-s-vectors.test.ts.
    const VECTORS: &str = include_str!("../../fixtures/dsp-mode-s/vectors.txt");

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
    fn published_pairs_and_zones_give_the_published_values() {
        let rows = |key: &str| -> Vec<Vec<f64>> {
            let numbers = |l: &str| l.split(' ').skip(1).map(|v| v.parse().unwrap()).collect();
            VECTORS.lines().filter(|l| l.starts_with(key)).map(numbers).collect()
        };
        for r in rows("pair ") {
            let cpr = |odd, k: usize| Cpr { odd, lat: r[k] as u32, lon: r[k + 1] as u32 };
            let (lat, lon) = position(cpr(false, 0), cpr(true, 2), r[4] == 1.0).unwrap();
            assert!((lat - r[5]).abs() < 1e-5 && (lon - r[6]).abs() < 1e-5, "{lat} {lon} {r:?}");
        }
        for r in rows("zones ") {
            assert_eq!(longitude_zones(r[0]), r[1] as u32, "{r:?}");
            assert_eq!(longitude_zones(-r[0]), r[1] as u32, "{r:?}");
        }
    }

    #[test]
    fn a_damaged_bit_is_located_and_two_are_not_taken_for_one() {
        let good = hex("8D4840D6202CC371C32CE0576098");
        let flip = |f: &mut [u8], i: usize| f[i / 8] ^= 0x80 >> (i % 8);
        for i in 0..112 {
            let mut f = good.clone();
            flip(&mut f, i);
            assert_eq!(damaged_bit(syndrome(&f)), Some(i));
            assert_eq!(Message::read(&f), None, "a damaged frame is not read");
            for j in 0..i {
                let mut g = f.clone();
                flip(&mut g, j);
                assert_eq!(damaged_bit(syndrome(&g)), None, "{i} and {j}");
            }
        }
        assert_eq!(damaged_bit(0), None);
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

    #[test]
    fn a_field_that_says_nothing_is_none() {
        assert_eq!(altitude(0, false), None);
        assert_eq!(altitude(0, true), None);
        let m = altitude(1000, true).unwrap();
        assert!(m.gnss && (m.feet - 3280.84).abs() < 0.01);
        let mut f = hex("8D485020994409940838175B284F");
        // no east-west value: no speed, no track; the climb is still there
        f[5] &= 0xFC;
        f[6] = 0;
        let v = velocity(&f).unwrap();
        assert_eq!((v.speed_kt, v.track_deg, v.vertical_fpm), (None, None, Some(-832.0)));
        f[4] = 19 << 3;
        assert_eq!(velocity(&f), None);
    }

    #[test]
    fn reports_pair_within_ten_seconds_and_only_of_one_aircraft() {
        let even = read("8D40621D58C382D690C8AC2863A7");
        let odd = read("8D40621D58C386435CC412692AD6");
        let mut t = Tracker::default();
        assert_eq!(t.take(&even, 0.0), None);
        assert_eq!(t.take(&Message { icao: 1, ..odd }, 1.0), None);
        assert!(t.take(&odd, 10.0).is_some());
        assert_eq!(t.take(&even, 20.1), None);
        assert!(t.take(&even, 20.0).is_some());
        assert!(t.knows(1) && !t.knows(2));
        // a full table gives up the aircraft heard longest ago
        for i in 0..AIRCRAFT as u32 {
            t.take(&Message { icao: 100 + i, ..odd }, 30.0 + f64::from(i));
        }
        assert!(!t.knows(1) && !t.knows(even.icao) && t.knows(100));
        assert_eq!(t.tracks.len(), AIRCRAFT);
    }
}
