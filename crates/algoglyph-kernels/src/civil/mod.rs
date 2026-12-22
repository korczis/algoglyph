//! Days from a civil date and back, the same day on every machine.
//!
//! [`days_from_civil`] counts the days between 1970-01-01 and a date of the proleptic Gregorian
//! calendar; [`civil_from_days`] turns a day number back into its year, month and day (Hinnant,
//! "chrono-Compatible Low-Level Date Algorithms", days_from_civil and civil_from_days). The year
//! is shifted to start on 1 March, so the leap day is the last day of its year, and time splits
//! into eras of 400 years, each exactly 146 097 days: only the year of the era (0 to 399) and the
//! day of the era (0 to 146 096) are computed, with integer arithmetic alone.
//!
//! The two are inverses on every valid date. The package `algorithms/civil-days` runs the same
//! algorithm in Rhai, its contract judges it against a day count by whole years and months, and
//! `algorithms/civil-days/algorithm.lean` proves both round trips for the model over the integers.
//!
//! The unchecked calls assume a valid date and a day number well inside `i64`; the checked ones
//! hold the package's declared bounds, a year within ±[`MAX_YEAR`]. The module has no dependency,
//! allocates nothing and exports nothing. It was written for Grand Finale's strict UTC instants
//! (github.com/korczis/grand-finale, same author, MIT), which computed it in place before.

/// The largest year magnitude the checked calls accept: the package's declared bound.
pub const MAX_YEAR: i64 = 1_000_000;
/// The day number of the first date the checked calls accept, -1000000-01-01.
pub const MIN_DAYS: i64 = days_from_civil(-MAX_YEAR, 1, 1);
/// The day number of the last date the checked calls accept, 1000000-12-31.
pub const MAX_DAYS: i64 = days_from_civil(MAX_YEAR, 12, 31);

/// Days from 0000-03-01, the first day of era 0, to 1970-01-01.
const EPOCH_FROM_ERA_START: i64 = 719_468;
/// Days in an era of 400 Gregorian years.
const ERA_DAYS: i64 = 146_097;

/// Why a checked call refused its input.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CivilError {
    /// The year is past ±[`MAX_YEAR`].
    YearOutOfRange,
    /// The month is not 1 to 12.
    MonthOutOfRange,
    /// The day is 0, negative or past the length of its month.
    DayOutOfRange,
    /// The day number is outside [`MIN_DAYS`]..=[`MAX_DAYS`].
    DaysOutOfRange,
}

impl core::fmt::Display for CivilError {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str(match self {
            Self::YearOutOfRange => "the year is past ±1000000",
            Self::MonthOutOfRange => "the month is not 1 to 12",
            Self::DayOutOfRange => "the day does not exist in its month",
            Self::DaysOutOfRange => "the day number is past the dates of years ±1000000",
        })
    }
}

/// The Gregorian rule: divisible by 4, except by 100, unless by 400. Year 0 is a leap year.
pub const fn is_leap(year: i64) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

/// The days of month 1 to 12 of a year; 0 for a month that does not exist.
pub const fn month_length(year: i64, month: i64) -> i64 {
    match month {
        2 => {
            if is_leap(year) {
                29
            } else {
                28
            }
        }
        4 | 6 | 9 | 11 => 30,
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        _ => 0,
    }
}

/// Days since 1970-01-01 of a valid date (month 1 to 12, day 1 to its month's length); negative
/// before it. [`checked_days_from_civil`] refuses an invalid one instead.
pub const fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    // the year starts on 1 March: January and February belong to the year before
    let shifted = if month <= 2 { year - 1 } else { year };
    let era = shifted.div_euclid(400);
    let yoe = shifted - era * 400;
    // months from March, and the day of the March year: a fixed offset per month
    let mp = if month > 2 { month - 3 } else { month + 9 };
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * ERA_DAYS + doe - EPOCH_FROM_ERA_START
}

/// The date `(year, month, day)` of a day number since 1970-01-01.
pub const fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + EPOCH_FROM_ERA_START;
    let era = z.div_euclid(ERA_DAYS);
    let doe = z - era * ERA_DAYS;
    // the leap days the era has held so far are removed before dividing by 365
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    (yoe + era * 400 + (month <= 2) as i64, month, day)
}

/// The ISO weekday of a day number, Monday 1 to Sunday 7: 1970-01-01 was a Thursday.
pub const fn weekday(days: i64) -> i64 {
    (days + 3).rem_euclid(7) + 1
}

/// [`days_from_civil`] of a date within the declared bounds that exists, or why not.
pub const fn checked_days_from_civil(year: i64, month: i64, day: i64) -> Result<i64, CivilError> {
    if year < -MAX_YEAR || year > MAX_YEAR {
        return Err(CivilError::YearOutOfRange);
    }
    if month < 1 || month > 12 {
        return Err(CivilError::MonthOutOfRange);
    }
    if day < 1 || day > month_length(year, month) {
        return Err(CivilError::DayOutOfRange);
    }
    Ok(days_from_civil(year, month, day))
}

/// [`civil_from_days`] of a day number within [`MIN_DAYS`]..=[`MAX_DAYS`], or why not.
pub const fn checked_civil_from_days(days: i64) -> Result<(i64, i64, i64), CivilError> {
    if days < MIN_DAYS || days > MAX_DAYS {
        return Err(CivilError::DaysOutOfRange);
    }
    Ok(civil_from_days(days))
}

#[cfg(test)]
mod tests;
