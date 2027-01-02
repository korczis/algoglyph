//! The aircraft heard: which of them proved their address, and the positions their reports give in
//! pairs, or on the ground beside a known place. That a reply is believed only of an aircraft known
//! already is ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD 3-clause; NOTICE.md).

use super::{position, surface_position, surface_position_near, Cpr, Message};

/// An even and an odd report older than this many seconds are not paired: the aircraft may have
/// crossed into another zone between them, and the position would lie far off.
pub const PAIRING_S: f64 = 10.0;
/// An aircraft whose own parity held this many seconds ago or less may be taken at a reply's word.
pub const KNOWN_S: f64 = 60.0;
/// A position on the ground further than this many degrees from the aircraft last placed in the air is
/// none: one receiver hears both, and none hears past 5 degrees.
pub const HEARD_DEG: f64 = 10.0;
/// The aircraft a [`Tracker`] remembers; a new one past them replaces the one heard longest ago.
pub const AIRCRAFT: usize = 512;

#[derive(Clone, Copy, Debug)]
struct Track {
    icao: u32,
    heard: f64,
    /// When a frame last proved its address by a parity of its own.
    proven: f64,
    /// When a frame that says the address in the clear last came whole, whoever sent it.
    whole: f64,
    /// The last even and the last odd report, each with its time.
    reports: [Option<(Cpr, f64)>; 2],
    /// The same from the ground.
    surface: [Option<(Cpr, f64)>; 2],
}

/// Whether `to` is at most `limit` seconds after `from`, both rounded to whole microseconds: a difference
/// of binary fractions makes 16.1 s less 6.1 s more than ten.
fn within(from: f64, to: f64, limit: f64) -> bool {
    let micros = |s: f64| (s * 1e6).round();
    micros(to) - micros(from) <= micros(limit)
}

/// The even and the odd report, when both are there and at most [`PAIRING_S`] apart.
fn paired(reports: &[Option<(Cpr, f64)>; 2]) -> Option<(Cpr, Cpr)> {
    let [(even, te), (odd, to)] = [reports[0]?, reports[1]?];
    within(te.min(to), te.max(to), PAIRING_S).then_some((even, odd))
}

/// The angle between two places, seen from the middle of the Earth, degrees.
fn apart(a: (f64, f64), b: (f64, f64)) -> f64 {
    let (p, q) = (a.0.to_radians(), b.0.to_radians());
    let half = |x: f64| (x / 2.0).sin().powi(2);
    let h = half(p - q) + p.cos() * q.cos() * half((a.1 - b.1).to_radians());
    2.0 * h.sqrt().min(1.0).asin().to_degrees()
}

/// Where the receiver stands. It is told and never told on: `Debug` withholds it, so no log or
/// panic message of a receiver holds it.
#[derive(Clone, Copy)]
struct Here((f64, f64));

impl core::fmt::Debug for Here {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str("withheld")
    }
}

/// The aircraft heard, and their last position reports.
#[derive(Clone, Debug)]
pub struct Tracker {
    tracks: Vec<Track>,
    /// Where the receiver stands, when it was told.
    here: Option<Here>,
    /// The last position decoded in the air, whoever's.
    aloft: Option<(f64, f64)>,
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
            here: None,
            aloft: None,
        }
    }

    /// Say where the receiver stands, latitude and longitude in degrees, or that nobody knows. With
    /// it one report from the ground gives a position, which is right within 45 NM of here: further
    /// than an aircraft on the ground is heard. `false` for a place that is not on Earth, which
    /// changes nothing.
    pub fn set_reference(&mut self, here: Option<(f64, f64)>) -> bool {
        let good = here.is_none_or(|(lat, lon)| lat.abs() <= 90.0 && lon.abs() <= 180.0);
        if good {
            self.here = here.map(Here);
        }
        good
    }

    /// Whether a frame of this address was taken before.
    pub fn knows(&self, icao: u32) -> bool {
        self.tracks.iter().any(|t| t.icao == icao)
    }

    /// Whether this address proved itself within [`KNOWN_S`] before `at`. A reply does not count: it
    /// was believed for being known, and would keep itself known for ever.
    pub fn proven(&self, icao: u32, at: f64) -> bool {
        self.tracks.iter().any(|t| t.icao == icao && within(t.proven, at, KNOWN_S))
    }

    /// Whether a frame that says this address in the clear came whole within [`KNOWN_S`] before `at`,
    /// from the aircraft itself or from a ground station that tells of it. Neither a repaired frame
    /// nor a reply counts.
    pub fn whole(&self, icao: u32, at: f64) -> bool {
        self.tracks.iter().any(|t| t.icao == icao && within(t.whole, at, KNOWN_S))
    }

    /// Take a message received `at` seconds, a clock that never runs back; the position it
    /// completes: its own report with the newest of the other parity, at most [`PAIRING_S`] old.
    ///
    /// On the ground a pair fits eight places on Earth and the one nearest to the last aircraft
    /// placed in the air is taken; where the receiver's own place is known
    /// ([`Tracker::set_reference`]), each report gives a position by it. With neither there is none.
    pub fn take(&mut self, m: &Message, at: f64) -> Option<(f64, f64)> {
        if matches!(m.df, 11 | 17 | 18) && m.interrogator == 0 {
            let i = self.slot(m.icao, at);
            self.tracks[i].whole = at;
            if m.proves_address() {
                self.tracks[i].proven = at;
            }
        }
        self.take_repaired(m, at)
    }

    /// The same for a message of which a bit was turned to make its parity hold: that is a guess, and
    /// proves no address. Noise is repaired into some address more often than it holds by itself, and
    /// each address believed lets in the replies noise makes of it.
    pub fn take_repaired(&mut self, m: &Message, at: f64) -> Option<(f64, f64)> {
        let i = self.slot(m.icao, at);
        let t = &mut self.tracks[i];
        t.heard = at;
        if let Some(s) = m.surface {
            t.surface[usize::from(s.report.odd)] = Some((s.report, at));
            if let Some(Here(here)) = self.here {
                return surface_position_near(s.report, here);
            }
            // dump1090 reads one report by the mean of all positions in the air. They may lie past
            // the 45 NM that needs; a pair needs no more than the right eighth of the Earth.
            let aloft = self.aloft?;
            let (even, odd) = paired(&t.surface)?;
            return surface_position(even, odd, s.report.odd, aloft).filter(|&p| apart(p, aloft) <= HEARD_DEG);
        }
        let cpr = m.cpr?;
        t.reports[usize::from(cpr.odd)] = Some((cpr, at));
        let (even, odd) = paired(&t.reports)?;
        let place = position(even, odd, cpr.odd)?;
        self.aloft = Some(place);
        Some(place)
    }

    /// Where this address is kept: a new one at the end, or in place of the oldest.
    fn slot(&mut self, icao: u32, at: f64) -> usize {
        if let Some(i) = self.tracks.iter().position(|t| t.icao == icao) {
            return i;
        }
        let new = Track {
            icao,
            heard: at,
            proven: f64::NEG_INFINITY,
            whole: f64::NEG_INFINITY,
            reports: [None; 2],
            surface: [None; 2],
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
mod tests {
    use super::*;
    use crate::dsp::squitter::tests::read;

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

    #[test]
    fn a_time_limit_is_kept_to_the_microsecond() {
        let (even, odd) = (read("8D40621D58C382D690C8AC2863A7"), read("8D40621D58C386435CC412692AD6"));
        for tenths in 0..1000 {
            let from = f64::from(tenths) / 10.0;
            let to = |tenths_later: i32| f64::from(tenths + tenths_later) / 10.0;
            let pair = |at| {
                let mut t = Tracker::new();
                t.take(&odd, from);
                t.take(&even, at)
            };
            assert!(pair(to(100)).is_some(), "{from}");
            assert_eq!(pair(to(100) + 1e-6), None, "{from}");
            let mut t = Tracker::new();
            t.take(&odd, from);
            assert!(t.proven(odd.icao, to(600)) && t.whole(odd.icao, to(600)), "{from}");
            assert!(!t.proven(odd.icao, to(600) + 1e-6) && !t.whole(odd.icao, to(600) + 1e-6), "{from}");
        }
    }

    /// The published pair from the ground, near Amsterdam, and the position of its odd half.
    const EVEN: &str = "8C4841753AAB238733C8CD4020B1";
    const ODD: &str = "8C4841753A8A35323FAEBDAC702D";
    const PLACE: (f64, f64) = (52.320607, 4.734735);

    fn is_place(p: Option<(f64, f64)>) -> bool {
        p.is_some_and(|p| (p.0 - PLACE.0).abs() < 1e-5 && (p.1 - PLACE.1).abs() < 1e-5)
    }

    #[test]
    fn on_the_ground_there_is_no_position_without_a_place_to_start_from() {
        let mut t = Tracker::new();
        assert_eq!((t.take(&read(EVEN), 0.0), t.take(&read(ODD), 1.0)), (None, None));
        // an aircraft placed in the air tells which of the eight it is
        t.take(&read("8D40621D58C382D690C8AC2863A7"), 2.0);
        assert!(t.take(&read("8D40621D58C386435CC412692AD6"), 2.0).is_some());
        assert!(is_place(t.take(&read(ODD), 3.0)));
        // a pair too old is none here either
        assert_eq!(t.take(&read(ODD), 10.1), None);
        // nor is a place no receiver of that aircraft could hear
        t.aloft = Some((30.0, 4.7));
        t.take(&read(EVEN), 11.0);
        assert_eq!(t.take(&read(ODD), 11.0), None);
    }

    #[test]
    fn a_receiver_that_knows_where_it_stands_needs_one_report() {
        let mut t = Tracker::new();
        assert!(t.set_reference(Some((51.990, 4.375))));
        assert!(!t.set_reference(Some((91.0, 0.0))) && !t.set_reference(Some((0.0, f64::NAN))));
        assert!(is_place(t.take(&read(ODD), 0.0)));
        let shown = format!("{t:?}");
        assert!(shown.contains("withheld") && !shown.contains("51.99") && !shown.contains("4.375"), "{shown}");
        assert!(t.set_reference(None));
        assert_eq!(t.take(&read(ODD), 0.1), None);
    }

    #[test]
    fn a_pair_that_fits_no_place_gives_none_and_keeps_the_last() {
        let at = |lat, odd| Message { cpr: Some(Cpr { odd, lat, lon: 0 }), ..read("8D40621D58C382D690C8AC2863A7") };
        let mut t = Tracker::new();
        t.take(&read("8D40621D58C382D690C8AC2863A7"), 0.0);
        t.take(&read("8D40621D58C386435CC412692AD6"), 0.0);
        let last = t.aloft;
        assert!(last.is_some());
        // a latitude past the pole
        t.take(&at(0, false), 1.0);
        assert_eq!(t.take(&at(65_536, true), 1.0), None);
        assert_eq!(t.aloft, last);
    }

    #[test]
    fn a_repaired_message_places_an_aircraft_and_proves_no_address() {
        let (even, odd) = (read("8D40621D58C382D690C8AC2863A7"), read("8D40621D58C386435CC412692AD6"));
        let mut t = Tracker::new();
        assert_eq!(t.take_repaired(&even, 0.0), None);
        assert!(t.take_repaired(&odd, 1.0).is_some());
        assert!(t.knows(odd.icao) && !t.proven(odd.icao, 1.0) && !t.whole(odd.icao, 1.0));
        // nor does it take back what a whole one proved, or make it last longer
        t.take(&even, 2.0);
        t.take_repaired(&odd, 50.0);
        assert!(t.proven(odd.icao, 2.0 + KNOWN_S) && !t.proven(odd.icao, 2.1 + KNOWN_S));
        assert!(t.whole(odd.icao, 2.0 + KNOWN_S) && !t.whole(odd.icao, 2.1 + KNOWN_S));
        // a ground station's word of an aircraft is whole too, and proves nothing of what it sends itself
        let mut told = even;
        (told.df, told.icao, told.control) = (18, 7, Some(crate::dsp::squitter::Control::Tisb));
        t.take(&told, 3.0);
        assert!(t.whole(7, 3.0) && !t.proven(7, 3.0) && !t.whole(8, 3.0));
    }

    #[test]
    fn places_are_apart_by_the_shorter_way() {
        assert!((apart((0.0, 179.0), (0.0, -179.0)) - 2.0).abs() < 1e-9);
        assert!((apart((89.0, 0.0), (89.0, 180.0)) - 2.0).abs() < 1e-9);
        assert!((apart((90.0, 0.0), (-90.0, 0.0)) - 180.0).abs() < 1e-9);
    }
}
