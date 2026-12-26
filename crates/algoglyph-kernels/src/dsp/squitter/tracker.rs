//! The aircraft heard: which of them proved their address, and the positions their reports give in
//! pairs. That a reply is believed only of an aircraft known already is ported from dump1090
//! (Copyright 2012 Salvatore Sanfilippo, BSD 3-clause; NOTICE.md).

use super::{position, Cpr, Message};

/// An even and an odd report older than this many seconds are not paired: the aircraft may have
/// crossed into another zone between them, and the position would lie far off.
pub const PAIRING_S: f64 = 10.0;
/// An aircraft whose own parity held this many seconds ago or less may be taken at a reply's word.
pub const KNOWN_S: f64 = 60.0;
/// The aircraft a [`Tracker`] remembers; a new one past them replaces the one heard longest ago.
pub const AIRCRAFT: usize = 512;

#[derive(Clone, Copy, Debug)]
struct Track {
    icao: u32,
    heard: f64,
    /// When a frame last proved its address by a parity of its own.
    proven: f64,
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

    /// Whether this address proved itself within [`KNOWN_S`] before `at`. A reply does not count: it
    /// was believed for being known, and would keep itself known for ever.
    pub fn proven(&self, icao: u32, at: f64) -> bool {
        self.tracks.iter().any(|t| t.icao == icao && at - t.proven <= KNOWN_S)
    }

    /// Take a message received `at` seconds, a clock that never runs back; the position it
    /// completes: its own report with the newest of the other parity, at most [`PAIRING_S`] old.
    pub fn take(&mut self, m: &Message, at: f64) -> Option<(f64, f64)> {
        let i = self.slot(m.icao, at);
        let t = &mut self.tracks[i];
        t.heard = at;
        if matches!(m.df, 11 | 17 | 18) && m.interrogator == 0 {
            t.proven = at;
        }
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
            proven: f64::NEG_INFINITY,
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
}
