//! What an aircraft says about its state and its transponder: whether it flies, alerts, the pilot's
//! ident, an emergency, and what it has ready for a radar. The meanings are ICAO Annex 10 volume
//! IV's; which bits hold them is ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD
//! 3-clause; NOTICE.md), which prints them as text.

/// The capability of the transponder, in formats 11 and 17.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Capability {
    /// Level 1: surveillance only.
    Surveillance,
    /// 1 to 3, reserved; transponders of the first generation said their level with them.
    Reserved(u8),
    /// Level 2 or above, on the ground.
    Ground,
    /// Level 2 or above, in the air.
    Airborne,
    /// Level 2 or above, where it does not know which.
    Either,
    /// It has something for a radar to fetch, or an alert or an ident is on.
    Waiting,
}

impl Capability {
    pub(super) fn read(code: u32) -> Self {
        match code {
            0 => Self::Surveillance,
            4 => Self::Ground,
            5 => Self::Airborne,
            6 => Self::Either,
            7 => Self::Waiting,
            _ => Self::Reserved(code as u8),
        }
    }

    pub fn on_ground(self) -> Option<bool> {
        match self {
            Self::Ground => Some(true),
            Self::Airborne => Some(false),
            _ => None,
        }
    }
}

/// Who sends a format 18, which no transponder does, and what its address is.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Control {
    /// An aircraft or a vehicle under its ICAO address.
    Adsb,
    /// One under an address of another kind.
    AdsbOther,
    /// A ground station, of an aircraft its radar sees (TIS-B).
    Tisb,
    /// The same, a coarse position; not read.
    TisbCoarse,
    /// A ground station, about its own service; not read.
    Management,
    /// TIS-B under an address of another kind.
    TisbOther,
    /// A ground station, repeating what an aircraft sent on another link (ADS-R).
    Rebroadcast,
    /// Not assigned; not read.
    Reserved,
}

impl Control {
    pub(super) fn read(code: u32) -> Self {
        match code {
            0 => Self::Adsb,
            1 => Self::AdsbOther,
            2 => Self::Tisb,
            3 => Self::TisbCoarse,
            4 => Self::Management,
            5 => Self::TisbOther,
            6 => Self::Rebroadcast,
            _ => Self::Reserved,
        }
    }
}

/// The flight status of a reply of format 4, 5, 20 or 21.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FlightStatus {
    Airborne,
    Ground,
    AlertAirborne,
    AlertGround,
    /// An alert and an ident, in the air or on the ground.
    AlertIdent,
    /// An ident, in the air or on the ground.
    Ident,
    /// 6 or 7, which mean nothing yet.
    Unassigned(u8),
}

impl FlightStatus {
    pub(super) fn read(code: u32) -> Self {
        match code {
            0 => Self::Airborne,
            1 => Self::Ground,
            2 => Self::AlertAirborne,
            3 => Self::AlertGround,
            4 => Self::AlertIdent,
            5 => Self::Ident,
            _ => Self::Unassigned(code as u8),
        }
    }

    /// Its field, 0 to 7, as [`crate::dsp::mode_s::STATUS`] gives it to a host.
    pub fn code(self) -> u8 {
        match self {
            Self::Airborne => 0,
            Self::Ground => 1,
            Self::AlertAirborne => 2,
            Self::AlertGround => 3,
            Self::AlertIdent => 4,
            Self::Ident => 5,
            Self::Unassigned(code) => code,
        }
    }

    pub fn on_ground(self) -> Option<bool> {
        match self {
            Self::Airborne | Self::AlertAirborne => Some(false),
            Self::Ground | Self::AlertGround => Some(true),
            _ => None,
        }
    }

    /// The squawk was changed lately, or is one of an emergency.
    pub fn alert(self) -> Option<bool> {
        match self {
            Self::AlertAirborne | Self::AlertGround | Self::AlertIdent => Some(true),
            Self::Airborne | Self::Ground | Self::Ident => Some(false),
            Self::Unassigned(_) => None,
        }
    }

    /// The pilot pressed the ident button: the special position identification.
    pub fn ident(self) -> Option<bool> {
        match self {
            Self::AlertIdent | Self::Ident => Some(true),
            Self::Unassigned(_) => None,
            _ => Some(false),
        }
    }
}

/// What a reply asks the radar to fetch next.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DownlinkRequest {
    Nothing,
    /// It has a Comm-B message.
    CommB,
    /// It has the Comm-B broadcast 1 or 2.
    Broadcast(u8),
    /// 2, 3, 6 or 7, kept for collision avoidance.
    Acas(u8),
    /// 8 to 15, not assigned.
    Unassigned(u8),
    /// It has a long message of this many segments, 1 to 16.
    Segments(u8),
}

impl DownlinkRequest {
    pub(super) fn read(code: u32) -> Self {
        let code = code as u8;
        match code {
            0 => Self::Nothing,
            1 => Self::CommB,
            4 | 5 => Self::Broadcast(code - 3),
            2 | 3 | 6 | 7 => Self::Acas(code),
            8..=15 => Self::Unassigned(code),
            _ => Self::Segments(code - 15),
        }
    }
}

/// What the interrogator named beside it has reserved.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Reservation {
    Nothing,
    CommB,
    CommC,
    CommD,
}

/// The utility message of a reply.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Utility {
    /// The interrogator's code, 0 to 15.
    pub interrogator: u8,
    pub reserved: Reservation,
}

impl Utility {
    pub(super) fn read(code: u32) -> Self {
        Self {
            interrogator: (code >> 2) as u8,
            reserved: match code & 3 {
                0 => Reservation::Nothing,
                1 => Reservation::CommB,
                2 => Reservation::CommC,
                _ => Reservation::CommD,
            },
        }
    }
}

/// The emergency an aircraft declares, by its squawk or in words of its own (type code 28).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Emergency {
    /// It says there is none. A squawk that is no emergency's says nothing.
    No,
    /// Squawk 7700.
    General,
    Medical,
    MinimumFuel,
    /// Squawk 7600.
    RadioFailure,
    /// Squawk 7500.
    UnlawfulInterference,
    Downed,
}

impl Emergency {
    /// What a squawk declares.
    pub fn of_squawk(squawk: u16) -> Option<Self> {
        match squawk {
            7500 => Some(Self::UnlawfulInterference),
            7600 => Some(Self::RadioFailure),
            7700 => Some(Self::General),
            _ => None,
        }
    }

    /// The number an aircraft status message gives it, 0 to 6; a squawk's emergency has the same.
    pub fn code(self) -> u8 {
        match self {
            Self::No => 0,
            Self::General => 1,
            Self::Medical => 2,
            Self::MinimumFuel => 3,
            Self::RadioFailure => 4,
            Self::UnlawfulInterference => 5,
            Self::Downed => 6,
        }
    }

    /// The emergency state of an aircraft status message; 7 is reserved.
    pub(super) fn read(code: u32) -> Option<Self> {
        Some(match code {
            0 => Self::No,
            1 => Self::General,
            2 => Self::Medical,
            3 => Self::MinimumFuel,
            4 => Self::RadioFailure,
            5 => Self::UnlawfulInterference,
            6 => Self::Downed,
            _ => return None,
        })
    }
}

/// The alert and the ident of an airborne position's surveillance status. It has one place for
/// both and an alert goes first, so beside an alert an ident is not said.
pub(super) fn surveillance_status(code: u32) -> (bool, Option<bool>) {
    match code {
        0 => (false, Some(false)),
        3 => (false, Some(true)),
        _ => (true, None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_flight_status_says_what_the_standard_lists() {
        let (yes, no) = (Some(true), Some(false));
        let want = [
            (no, no, no), (yes, no, no), (no, yes, no), (yes, yes, no),
            (None, yes, yes), (None, no, yes), (None, None, None), (None, None, None),
        ];
        for (code, want) in want.into_iter().enumerate() {
            let s = FlightStatus::read(code as u32);
            assert_eq!((s.on_ground(), s.alert(), s.ident()), want, "{s:?}");
        }
        assert_eq!(FlightStatus::read(7), FlightStatus::Unassigned(7));
        assert!((0..8).all(|code| u32::from(FlightStatus::read(code).code()) == code));
        assert_eq!([0, 1, 2, 3].map(surveillance_status),
            [(false, no), (true, None), (true, None), (false, yes)]);
    }

    #[test]
    fn requests_and_reservations_are_told_apart() {
        use DownlinkRequest::*;
        assert_eq!([0, 1, 2, 3, 4, 5, 6, 7].map(DownlinkRequest::read),
            [Nothing, CommB, Acas(2), Acas(3), Broadcast(1), Broadcast(2), Acas(6), Acas(7)]);
        assert_eq!([8, 15, 16, 31].map(DownlinkRequest::read),
            [Unassigned(8), Unassigned(15), Segments(1), Segments(16)]);
        let said = |code| { let u = Utility::read(code); (u.interrogator, u.reserved) };
        assert_eq!([0, 0b0101_01, 0b0001_10, 0b1111_11].map(said), [(0, Reservation::Nothing),
            (5, Reservation::CommB), (1, Reservation::CommC), (15, Reservation::CommD)]);
    }

    #[test]
    fn every_capability_and_control_field_has_its_meaning() {
        let ground = |code| Capability::read(code).on_ground();
        assert_eq!([0, 1, 4, 5, 6, 7].map(ground), [None, None, Some(true), Some(false), None, None]);
        assert_eq!([0, 3, 6, 7].map(Capability::read), [Capability::Surveillance,
            Capability::Reserved(3), Capability::Either, Capability::Waiting]);
        use Control::*;
        assert_eq!([0, 1, 2, 3, 4, 5, 6, 7].map(Control::read),
            [Adsb, AdsbOther, Tisb, TisbCoarse, Management, TisbOther, Rebroadcast, Reserved]);
    }

    #[test]
    fn a_squawk_and_a_state_declare_the_same_emergencies() {
        use Emergency::*;
        assert_eq!([7500, 7600, 7700, 7000, 0].map(Emergency::of_squawk),
            [Some(UnlawfulInterference), Some(RadioFailure), Some(General), None, None]);
        assert_eq!([0, 1, 2, 3, 4, 5, 6, 7].map(Emergency::read), [Some(No), Some(General),
            Some(Medical), Some(MinimumFuel), Some(RadioFailure), Some(UnlawfulInterference),
            Some(Downed), None]);
        assert!((0..7).all(|code| Emergency::read(code).map(|e| u32::from(e.code())) == Some(code)));
    }
}
