//! The civil kernel against values written apart from it: the reference cases of
//! `algorithms/civil-days/cases.json` (Date.UTC and a BigInt year count), a day count by whole
//! years and months that shares no step with the eras, every day of four eras in order, and a
//! stride over the whole declared range.
use super::*;

/// The reference cases of `algorithms/civil-days/cases.json`: date, day number, ISO weekday.
const CASES: [((i64, i64, i64), i64, i64); 11] = [
    ((1970, 1, 1), 0, 4),
    ((1969, 12, 31), -1, 3),
    ((2000, 2, 29), 11_016, 2),
    ((1900, 3, 1), -25_508, 4),
    ((0, 3, 1), -719_468, 3),
    ((0, 1, 1), -719_528, 6),
    ((-4713, 11, 24), -2_440_588, 1),
    ((-400, 2, 29), -865_566, 2),
    ((2023, 12, 31), 19_722, 7),
    ((-1_000_000, 1, 1), -365_962_028, 6),
    ((1_000_000, 12, 31), 364_523_337, 7),
];

/// Days since 1970-01-01 counted by whole years from year 0 (365 each, plus the leap years before
/// it) and whole months: no era, no March year.
fn counted(year: i64, month: i64, day: i64) -> i64 {
    let leaps_before =
        (year + 3).div_euclid(4) - (year + 99).div_euclid(100) + (year + 399).div_euclid(400);
    let months: i64 = (1..month).map(|m| month_length(year, m)).sum();
    365 * year + leaps_before + months + day - 1 - 719_528
}

#[test]
fn the_reference_cases_both_ways() {
    for ((y, m, d), days, wd) in CASES {
        assert_eq!(days_from_civil(y, m, d), days, "{y}-{m}-{d}");
        assert_eq!(civil_from_days(days), (y, m, d), "day {days}");
        assert_eq!(weekday(days), wd, "{y}-{m}-{d}");
        assert_eq!(counted(y, m, d), days, "{y}-{m}-{d} by the count");
    }
}

#[test]
fn every_day_of_four_eras_follows_the_one_before() {
    // 800 years either side of year 0: each date is the next day number, and comes back
    let mut expect = days_from_civil(-800, 1, 1);
    for y in -800..800 {
        for m in 1..=12 {
            for d in 1..=month_length(y, m) {
                let z = days_from_civil(y, m, d);
                assert_eq!(z, expect, "{y}-{m}-{d}");
                assert_eq!(civil_from_days(z), (y, m, d));
                expect += 1;
            }
        }
        if y % 97 == 0 {
            assert_eq!(days_from_civil(y, 7, 4), counted(y, 7, 4));
        }
    }
    assert_eq!(expect - days_from_civil(-800, 1, 1), 4 * 146_097);
}

#[test]
fn a_stride_over_the_declared_range_comes_back() {
    let mut z = MIN_DAYS;
    while z <= MAX_DAYS {
        let (y, m, d) = civil_from_days(z);
        assert!(
            (1..=12).contains(&m) && (1..=month_length(y, m)).contains(&d),
            "day {z}: {y}-{m}-{d}"
        );
        assert_eq!(days_from_civil(y, m, d), z);
        assert_eq!(counted(y, m, d), z);
        z += 9_973;
    }
}

#[test]
fn the_bounds_are_the_first_and_last_dates() {
    assert_eq!(MIN_DAYS, -365_962_028);
    assert_eq!(MAX_DAYS, 364_523_337);
    assert_eq!(civil_from_days(MIN_DAYS), (-MAX_YEAR, 1, 1));
    assert_eq!(civil_from_days(MAX_DAYS), (MAX_YEAR, 12, 31));
}

#[test]
fn the_gregorian_rule_and_month_lengths() {
    for (y, leap) in [
        (2000, true),
        (1900, false),
        (2024, true),
        (2023, false),
        (0, true),
        (-4, true),
        (-100, false),
        (-400, true),
    ] {
        assert_eq!(is_leap(y), leap, "{y}");
        assert_eq!(month_length(y, 2), if leap { 29 } else { 28 });
    }
    let lengths: [i64; 12] = core::array::from_fn(|k| month_length(2023, k as i64 + 1));
    assert_eq!(lengths, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    assert_eq!(month_length(2023, 0), 0);
    assert_eq!(month_length(2023, 13), 0);
}

#[test]
fn the_checked_calls_refuse_what_the_package_refuses() {
    assert_eq!(checked_days_from_civil(2000, 2, 29), Ok(11_016));
    assert_eq!(
        checked_days_from_civil(2024, 13, 1),
        Err(CivilError::MonthOutOfRange)
    );
    assert_eq!(
        checked_days_from_civil(2024, 0, 1),
        Err(CivilError::MonthOutOfRange)
    );
    assert_eq!(
        checked_days_from_civil(2024, 4, 31),
        Err(CivilError::DayOutOfRange)
    );
    assert_eq!(
        checked_days_from_civil(1900, 2, 29),
        Err(CivilError::DayOutOfRange)
    );
    assert_eq!(
        checked_days_from_civil(2024, 1, 0),
        Err(CivilError::DayOutOfRange)
    );
    assert_eq!(
        checked_days_from_civil(1_000_001, 1, 1),
        Err(CivilError::YearOutOfRange)
    );
    assert_eq!(
        checked_days_from_civil(-1_000_001, 12, 31),
        Err(CivilError::YearOutOfRange)
    );
    assert_eq!(checked_civil_from_days(0), Ok((1970, 1, 1)));
    assert_eq!(
        checked_civil_from_days(MAX_DAYS + 1),
        Err(CivilError::DaysOutOfRange)
    );
    assert_eq!(
        checked_civil_from_days(MIN_DAYS - 1),
        Err(CivilError::DaysOutOfRange)
    );
}

#[test]
fn each_refusal_says_why() {
    let said = [
        CivilError::YearOutOfRange,
        CivilError::MonthOutOfRange,
        CivilError::DayOutOfRange,
        CivilError::DaysOutOfRange,
    ]
    .map(|e| format!("{e}"));
    assert_eq!(
        said,
        [
            "the year is past ±1000000",
            "the month is not 1 to 12",
            "the day does not exist in its month",
            "the day number is past the dates of years ±1000000",
        ]
    );
}

#[test]
fn weekdays_cycle_monday_to_sunday() {
    // 1970-01-05 was a Monday; seven days later the cycle starts again, before the epoch too
    for k in -700..700 {
        assert_eq!(weekday(4 + k), k.rem_euclid(7) + 1);
    }
}
