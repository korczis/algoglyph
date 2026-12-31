//! # ADS-B position decoding
//!
//! Two position reports an aircraft sent, one even and one odd, as hexadecimal: their parity, the
//! height, the zones they lie in and the latitude and longitude they give together.
//!
//! A frame is 88 bits and a CRC-24 (generator 0x1FFF409) that must leave no remainder. A report gives
//! its place inside a zone as 17 bits of latitude and of longitude, not which zone: 60 zones of
//! latitude for the even report and 59 for the odd, and as many of longitude as fit the latitude, one
//! fewer for the odd. Where the two places lie near each other, floor((n − 1)·a − n·b + ½), with a and
//! b as parts of a zone, tells both zones. `latitude_zones` and `longitude_zones` are those of the
//! even and of the odd report. The height is in steps of 25 ft, or of 100 ft in Gillham's code.
//! The position is the odd report's when `newest_odd`, else the even one's.

fn example() {
    // the published pair of "The 1090 Megahertz Riddle"
    #{ even: "8D40621D58C382D690C8AC2863A7", odd: "8D40621D58C386435CC412692AD6", newest_odd: false }
}

fn meta() {
    #{
        entry: "adsb-cpr",
        params: #{
            even: #{ help: "an airborne position report (format 17, type 9 to 18) with an even position" },
            odd: #{ help: "one of the same aircraft with an odd position, at most 10 s apart" },
            newest_odd: #{ help: "the odd report came last" },
        },
        examples: #{
            // an invented aircraft in the south and the east, its height in Gillham's code
            gillham: #{ even: "8DABCDEF58A6215E89275F9316DC", odd: "8DABCDEF58A625BF18505D78A744", newest_odd: true },
        },
    }
}

fn run(input) {
    let even = report(input.even, 0);
    let odd = report(input.odd, 1);
    if even.address != odd.address {
        throw "the two reports are of different aircraft";
    }
    let rows = zones(60, even.lat, odd.lat);
    let lat_even = north(360.0 / 60.0 * (rows[0].to_float() + part(even.lat)));
    let lat_odd = north(360.0 / 59.0 * (rows[1].to_float() + part(odd.lat)));
    if lat_even.abs() > 90.0 || lat_odd.abs() > 90.0 {
        throw "the two reports fit no latitude";
    }
    let n = zones_at(lat_even);
    if n != zones_at(lat_odd) {
        throw "the two reports lie across a change of longitude zones";
    }
    let columns = zones(n, even.lon, odd.lon);
    let newest = if input.newest_odd { odd } else { even };
    let k = if input.newest_odd { 1 } else { 0 };
    let across = if n - k > 1 { n - k } else { 1 };
    let lon = 360.0 / across.to_float() * (columns[k].to_float() + part(newest.lon));
    #{
        address: newest.address,
        altitude_ft: newest.altitude_ft,
        latitude: if input.newest_odd { lat_odd } else { lat_even },
        longitude: if lon >= 180.0 { lon - 360.0 } else { lon },
        latitude_zones: rows,
        longitude_zones: columns,
        zones_of_longitude: n,
    }
}

// 17 bits as a part of a zone.
fn part(v) {
    v.to_float() / 131072.0
}

// The zones count from the equator all the way round: the last quarter is the south.
fn north(lat) {
    if lat >= 270.0 { lat - 360.0 } else { lat }
}

// The zones of an even report `a` among n and of an odd one `b` among n − 1 (one at least).
fn zones(n, a, b) {
    let j = floor_div((n - 1) * a - n * b + 65536, 131072);
    [modulo(j, n), modulo(j, if n > 1 { n - 1 } else { 1 })]
}

fn modulo(x, m) {
    ((x % m) + m) % m
}

fn floor_div(x, m) {
    (x - modulo(x, m)) / m
}

// The number of longitude zones at a latitude, 1 to 59.
fn zones_at(lat) {
    let a = lat.abs();
    if a >= 87.0 {
        return if a > 87.0 { 1 } else { 2 };
    }
    let c = (a * PI() / 180.0).cos();
    let n = (2.0 * PI() / (1.0 - (1.0 - (PI() / 30.0).cos()) / (c * c)).acos()).floor().to_int();
    if n > 59 { 59 } else { n }
}

// The 14 bytes of a frame.
fn bytes(hex) {
    if type_of(hex) != "string" || hex.len() != 28 {
        throw "a report is 28 hexadecimal digits";
    }
    let out = [];
    for c in hex.to_upper().chars() {
        let d = "0123456789ABCDEF".index_of(c);
        if d < 0 {
            throw "a report is 28 hexadecimal digits";
        }
        out.push(d);
    }
    let pairs = [];
    for i in 0..14 {
        pairs.push(16 * out[2 * i] + out[2 * i + 1]);
    }
    pairs
}

// The fields of a position report; `odd` is the parity it must say it has.
fn report(hex, odd) {
    let f = bytes(hex);
    let crc = 0;
    for i in 0..11 {
        crc ^= f[i] << 16;
        for b in 0..8 {
            crc <<= 1;
            if (crc & 0x1000000) != 0 {
                crc ^= 0x1FFF409;
            }
        }
    }
    if crc != (f[11] << 16 | f[12] << 8 | f[13]) {
        throw "a report's parity does not hold";
    }
    let kind = f[4] >> 3;
    if f[0] >> 3 != 17 || kind < 9 || kind > 18 {
        throw "a frame is no airborne position report";
    }
    if ((f[6] >> 2) & 1) != odd {
        throw "the first report is the even one and the second the odd";
    }
    #{
        address: hex.to_upper().sub_string(2, 6),
        altitude_ft: altitude(f[5] << 4 | f[6] >> 4),
        lat: (f[6] & 3) << 15 | f[7] << 7 | f[8] >> 1,
        lon: (f[8] & 1) << 16 | f[9] << 8 | f[10],
    }
}

// The height of a 12-bit code, in feet; () for a code no height has.
fn altitude(code) {
    if (code & 0x10) != 0 {
        return ((code >> 5) << 4 | code & 15) * 25 - 1000;
    }
    // C1 A1 C2 A2 C4 A4 B1 Q B2 D2 B4 D4: 500 ft in one Gray code, 100 ft within it in another
    let fives = plain(gather(code, [2, 0, 10, 8, 6, 5, 3, 1]));
    let ones = plain(gather(code, [11, 9, 7]));
    if ones == 7 {
        ones = 5;
    } else if ones < 1 || ones > 4 {
        return ();
    }
    if fives % 2 == 1 {
        ones = 6 - ones;
    }
    500 * fives + 100 * ones - 1300
}

fn gather(code, places) {
    let v = 0;
    for p in places {
        v = 2 * v + ((code >> p) & 1);
    }
    v
}

fn plain(gray) {
    let v = 0;
    while gray > 0 {
        v ^= gray;
        gray >>= 1;
    }
    v
}

// Independent of `run`: with the zones named, the two places lie less than half of 1 / (n(n − 1)) of a
// turn apart, in latitude and in longitude, and by `zones_recovered` (algorithm.lean) no other zones do
// so; and the newest report's zone and part give the position back.
fn check(input, output) {
    let even = bytes(input.even);
    let odd = bytes(input.odd);
    let n = output.zones_of_longitude;
    if !near(60, output.latitude_zones, lat_of(even), lat_of(odd))
        || n > 1 && !near(n, output.longitude_zones, lon_of(even), lon_of(odd)) {
        return false;
    }
    let k = if input.newest_odd { 1 } else { 0 };
    let f = if k == 1 { odd } else { even };
    let across = if n - k > 1 { n - k } else { 1 };
    same_place(output.latitude, 60 - k, output.latitude_zones[k], lat_of(f))
        && same_place(output.longitude, across, output.longitude_zones[k], lon_of(f))
        && output.latitude.abs() <= 90.0 && output.longitude.abs() <= 180.0
}

fn lat_of(f) {
    ((f[6] * 65536 + f[7] * 256 + f[8]) / 2) % 131072
}

fn lon_of(f) {
    (f[8] * 65536 + f[9] * 256 + f[10]) % 131072
}

// Whether zone i of n with part a and zone j of n − 1 with part b are near, across the turn's end too.
fn near(n, zones, a, b) {
    let turn = n * (n - 1) * 131072;
    let i = zones[0];
    let j = zones[1];
    if i < 0 || i >= n || j < 0 || j >= n - 1 {
        return false;
    }
    let apart = ((n - 1) * (131072 * i + a) - n * (131072 * j + b)) % turn;
    if apart < 0 {
        apart += turn;
    }
    apart < 65536 || apart >= turn - 65536
}

// Whether an angle is the place of `part` in `zone` of so many, to a millionth of a degree.
fn same_place(angle, zones, zone, part) {
    let want = (131072 * zone + part).to_float() * 360.0 / (131072 * zones).to_float();
    let off = (angle - want).abs();
    off < 1e-6 || (off - 360.0).abs() < 1e-6
}
