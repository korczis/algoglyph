//! What a Mode S message says: the CRC-24 parity and the repair of one damaged bit, the fields
//! of an extended squitter (ADS-B) and of a reply to a radar, and [`Tracker`], which turns an
//! aircraft's position reports into a latitude and longitude. No signal here: [`super::mode_s`]
//! finds the frames in one.
//!
//! One concern a file: `message` reads a frame into its fields, `parity`, `altitude`, `identity`,
//! `cpr`, `surface`, `velocity`, `status` and `intent` read those fields, `tracker` remembers who
//! sent them.
//!
//! The layouts are RTCA DO-260B's, as "The 1090 Megahertz Riddle" (mode-s.org) writes them down.
//! Read: identification, airborne position (barometric and GNSS height), surface position,
//! airborne velocity, an emergency (type code 28), the target state of DO-260B (29) and the
//! operational status (31). Not read: test messages (23), a ground station's own status (24),
//! resolution advisories (28, subtype 2), DO-260A's target state (29, subtype 0) and coarse TIS-B;
//! such a frame still gives its address, and all but the last its type.
//!
//! [`Message::reply`] reads what an aircraft answers a radar: its height or its squawk, its flight
//! status, and the callsign where a Comm-B message is one; no other register of Comm-B is read.
//! Those answers carry the address only mixed into the parity, so they are read only of aircraft
//! known already. That rule, the squawk, Gillham's code, the surface position and the status
//! fields are ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD 3-clause; NOTICE.md
//! has the licence).

mod altitude;
mod cpr;
mod identity;
mod intent;
mod message;
mod parity;
mod status;
mod surface;
mod tracker;
mod velocity;

pub use altitude::Altitude;
pub use cpr::{longitude_zones, position, surface_position, surface_position_near, Cpr};
pub use intent::{Autopilot, Operation, Quality, Target};
pub use message::{length, Message};
pub use parity::{crc24, damaged_bit, syndrome, GENERATOR};
pub use status::{Capability, Control, DownlinkRequest, Emergency, FlightStatus, Reservation, Utility};
pub use surface::Surface;
pub use tracker::{Tracker, AIRCRAFT, HEARD_DEG, KNOWN_S, PAIRING_S};
pub use velocity::{SpeedKind, Velocity};

/// The bytes of a long frame.
pub const LONG: usize = 14;
/// The bytes of a short frame.
pub const SHORT: usize = 7;

/// `len` bits (at most 32) from bit `from` of `bytes`.
fn field(bytes: &[u8], from: usize, len: usize) -> u32 {
    (from..from + len).fold(0, |v, i| {
        (v << 1) | u32::from((bytes[i / 8] >> (7 - i % 8)) & 1)
    })
}

/// The bits of `code` at these places, the first the highest.
fn gather(code: u32, places: &[u32]) -> u32 {
    places.iter().fold(0, |v, p| (v << 1) | ((code >> p) & 1))
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub(crate) fn hex(s: &str) -> Vec<u8> {
        let digit = |i| u8::from_str_radix(&s[i..i + 2], 16).unwrap();
        (0..s.len()).step_by(2).map(digit).collect()
    }
    pub(crate) fn read(s: &str) -> Message {
        Message::read(&hex(s)).unwrap_or_else(|| panic!("{s} is a frame"))
    }

    // The plate adsb-cpr (src/kernels/signal/_adsb.ts) answers to the same file, in
    // test/mode-s-vectors.test.ts.
    pub(crate) const VECTORS: &str = include_str!("../../../fixtures/dsp-mode-s/vectors.txt");
}
