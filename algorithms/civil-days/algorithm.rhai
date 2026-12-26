//! # Days from a civil date and back
//!
//! The days between 1970-01-01 and a date of the proleptic Gregorian calendar, with integer
//! arithmetic alone, and the date back from that day number (Hinnant, days_from_civil and
//! civil_from_days). The year is shifted to start on 1 March, so the leap day is the last day of
//! its year; time splits into eras of 400 years, each exactly 146 097 days long. Every step stays
//! within one era: the year of the era, the day of that year counted from March, the day of the
//! era.
//!
//! The two rows of `steps` are the two directions: `to-days` decomposes the date, `to-date` turns
//! the day number back into a date, which is the input again.

fn example() {
    #{ year: 2000, month: 2, day: 29 }
}

fn meta() {
    #{
        entry: "civil-days",
        params: #{
            year: #{
                min: -1_000_000, max: 1_000_000,
                help: "the proleptic Gregorian year; year 0 is 1 BC",
            },
            month: #{ min: 1, max: 12 },
            day: #{ min: 1, max: 31, help: "the day of the month; it must exist in that month" },
        },
        examples: #{
            // the epoch itself: day 0, a Thursday
            epoch: #{ year: 1970, month: 1, day: 1 },
            // the day before the epoch: the era arithmetic of a negative day number
            before_epoch: #{ year: 1969, month: 12, day: 31 },
            // 1900 is no leap year: 1 March follows 28 February
            century: #{ year: 1900, month: 3, day: 1 },
            // the first day of the first era of the shifted calendar
            era_start: #{ year: 0, month: 3, day: 1 },
            // day 0 of the Julian day number, in the proleptic Gregorian calendar
            julian_day_zero: #{ year: -4713, month: 11, day: 24 },
            // the last day the package accepts
            far_future: #{ year: 1_000_000, month: 12, day: 31 },
        },
    }
}

/// The era of a shifted year or a shifted day number: a quotient rounded down, from Rhai's
/// truncating division (the count of whole eras before it).
fn era_of(n, length) {
    (if n >= 0 { n } else { n - (length - 1) }) / length
}

fn days_from_civil(y, m, d) {
    let yp = if m <= 2 { y - 1 } else { y };
    let era = era_of(yp, 400);
    let yoe = yp - era * 400;
    let mp = if m > 2 { m - 3 } else { m + 9 };
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    #{
        phase: "to-days", year: y, month: m, day: d, shifted_year: yp, era: era, yoe: yoe,
        mp: mp, doy: doy, doe: doe, days: days,
    }
}

fn civil_from_days(days) {
    let z = days + 719468;
    let era = era_of(z, 146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + (if m <= 2 { 1 } else { 0 });
    #{
        phase: "to-date", days: days, shifted_days: z, era: era, doe: doe, yoe: yoe, doy: doy,
        mp: mp, year: y, month: m, day: d,
    }
}

fn leap(y) {
    (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
}

fn month_length(y, m) {
    if m == 2 {
        if leap(y) { 29 } else { 28 }
    } else if m == 4 || m == 6 || m == 9 || m == 11 {
        30
    } else {
        31
    }
}

fn refuse_missing_day(input) {
    if input.day > month_length(input.year, input.month) {
        let n = month_length(input.year, input.month);
        throw `${input.year}-${input.month} has ${n} days, not ${input.day}`;
    }
}

fn run(input) {
    refuse_missing_day(input);
    let there = days_from_civil(input.year, input.month, input.day);
    let back = civil_from_days(there.days);
    // ISO weekday, Monday 1: day 0 is a Thursday
    let weekday = ((there.days % 7 + 7 + 3) % 7) + 1;
    #{
        days: there.days,
        weekday: weekday,
        // the March year's day back to the civil year's, from 1: January and February end the
        // March year (306 days before them), and March follows 59 or 60 days of the civil year
        day_of_year: if input.month > 2 {
            there.doy + 60 + (if leap(input.year) { 1 } else { 0 })
        } else {
            there.doy - 305
        },
        leap: leap(input.year),
        steps: [there, back],
    }
}

// Independent of `run`: the day number counted a different way, by whole years from year 0 (365
// each, plus the leap years before it) and whole months of the year, never by eras or a March
// year; the date back must be the input, and it must exist. The weekday is counted from 1 January of
// year 0, a Saturday, and a leap year is one that adds to the leap years before it.
fn check(input, output) {
    if input.day < 1 || input.day > month_length(input.year, input.month) {
        return false;
    }
    let before = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let y = input.year;
    let after_february = if input.month > 2 && leap(y) { 1 } else { 0 };
    let in_year = before[input.month - 1] + after_february + input.day;
    let since_year_0 = 365 * y + leaps_before(y) + in_year - 1;
    if output.days != since_year_0 - 719528 || output.day_of_year != in_year {
        return false;
    }
    let weekday = since_year_0 + 5 - 7 * floor_div(since_year_0 + 5, 7) + 1;
    if output.weekday != weekday || output.leap != (leaps_before(y + 1) > leaps_before(y)) {
        return false;
    }
    let back = output.steps[1];
    back.year == input.year && back.month == input.month && back.day == input.day
}

// The leap years in [0, y), negative when y is: those divisible by 4, less by 100, plus by 400.
fn leaps_before(y) {
    floor_div(y + 3, 4) - floor_div(y + 99, 100) + floor_div(y + 399, 400)
}

fn floor_div(a, b) {
    let q = a / b;
    if a % b != 0 && (a < 0) != (b < 0) { q - 1 } else { q }
}
