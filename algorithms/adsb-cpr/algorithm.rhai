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
//! The position is the odd report's when `newest_odd`, else the even one's. Longitudes run from -180 up to
//! but not 180.
//!
//! `steps` holds the two rounds of this, latitude first, because it says how many zones of longitude
//! there are: the zones of an even report, the two parts of 17 bits, `index` (the rounded difference),
//! the zone of each report, and where each report alone then lies, in degrees.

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
            // a code no height has, as an aircraft sends that does not know it: no height is said
            no_height: #{ even: "8D40621D58000200010000E424A4", odd: "8D40621D58000600010000E80F9C", newest_odd: true },
            // beside the north pole one zone of longitude is left, all the way round
            pole: #{ even: "8DABC12358A103BBBC1C72A88383", odd: "8DABC12358A106BCE01C727A1F82", newest_odd: false },
        },
    }
}

fn run(input) {
    let even = report(input.even, 0);
    let odd = report(input.odd, 1);
    if even.address != odd.address {
        throw "the two reports are of different aircraft";
    }
    let steps = [];
    let rows = zones(60, even.lat, odd.lat);
    let lat_even = angle(60, rows[0], even.lat, 3);
    let lat_odd = angle(59, rows[1], odd.lat, 3);
    if lat_even.abs() > 90.0 || lat_odd.abs() > 90.0 {
        throw "the two reports fit no latitude";
    }
    steps.push(round_of("latitude", 60, even.lat, odd.lat, rows, lat_even, lat_odd));
    let n = zones_at(lat_even);
    if n != zones_at(lat_odd) {
        throw "the two reports lie across a change of longitude zones";
    }
    let columns = zones(n, even.lon, odd.lon);
    let fewer = if n > 1 { n - 1 } else { 1 };
    let lon_even = angle(n, columns[0], even.lon, 2);
    let lon_odd = angle(fewer, columns[1], odd.lon, 2);
    steps.push(round_of("longitude", n, even.lon, odd.lon, columns, lon_even, lon_odd));
    #{
        address: even.address,
        altitude_ft: if input.newest_odd { odd.altitude_ft } else { even.altitude_ft },
        latitude: if input.newest_odd { lat_odd } else { lat_even },
        longitude: if input.newest_odd { lon_odd } else { lon_even },
        latitude_zones: rows,
        longitude_zones: columns,
        zones_of_longitude: n,
        steps: steps,
    }
}

// What one round found: of the latitude, then of the longitude.
fn round_of(name, n, a, b, found, at_even, at_odd) {
    #{
        of: name, zones: n, even: a, odd: b, index: index(n, a, b),
        even_zone: found[0], odd_zone: found[1], even_at: at_even, odd_at: at_odd,
    }
}

// The place of `part` in `zone` of so many, in degrees. The zones count all the way round from 0, and what
// lies at `from` quarters of a turn or past it is the south (3) or the west (2): half a turn is -180, never
// 180. This is decided on whole numbers, so no rounding puts a place on the other side.
fn angle(zones, zone, part, from) {
    let turn = 131072 * zones;
    let place = 131072 * zone + part;
    if 4 * place >= from * turn {
        place -= turn;
    }
    (360 * place).to_float() / turn.to_float()
}

// floor((n − 1)·a − n·b + ½) in whole numbers, for parts a and b of 17 bits.
fn index(n, a, b) {
    floor_div((n - 1) * a - n * b + 65536, 131072)
}

// The zones of an even report `a` among n and of an odd one `b` among n − 1 (one at least).
fn zones(n, a, b) {
    let j = index(n, a, b);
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
    // at the equator the quotient is 60 but for its rounding, and 59 is the most
    min(n, 59)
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
// turn apart, in latitude and in longitude, or just half with the odd report ahead, the tie that is
// decided this way; and by `near_iff_decoded_zones` (algorithm.lean) no other zones pass. Each report's zone and part give its place back; the count of zones is held against the latitudes
// where it changes, and the height is turned back into its code.
fn check(input, output) {
    let even = bytes(input.even);
    let odd = bytes(input.odd);
    let n = output.zones_of_longitude;
    let newest = if input.newest_odd { odd } else { even };
    if type_of(n) != "i64" || n < 1 || n > 59
        || output.address != input.even.to_upper().sub_string(2, 6) || output.address != input.odd.to_upper().sub_string(2, 6)
        || !code_says(output.altitude_ft, newest[5] * 16 + newest[6] / 16)
        || output.steps.len() != 2 {
        return false;
    }
    let lat = output.steps[0];
    let lon = output.steps[1];
    round_holds(lat, "latitude", 60, lat_of(even), lat_of(odd), 3)
        && round_holds(lon, "longitude", n, lon_of(even), lon_of(odd), 2)
        && output.latitude_zones == [lat.even_zone, lat.odd_zone]
        && output.longitude_zones == [lon.even_zone, lon.odd_zone]
        && has_zones(n, lat.even_at) && has_zones(n, lat.odd_at)
        && output.latitude == (if input.newest_odd { lat.odd_at } else { lat.even_at })
        && output.longitude == (if input.newest_odd { lon.odd_at } else { lon.even_at })
}

// Whether a round is one of these two parts among n zones, its zones are the near ones and its places theirs.
fn round_holds(r, name, n, a, b, from) {
    let apart = (n - 1) * a - n * b - 131072 * r.index;
    let fewer = if n > 1 { n - 1 } else { 1 };
    r.of == name && r.zones == n && r.even == a && r.odd == b
        && apart >= -65536 && apart < 65536
        && (if n > 1 { near(n, [r.even_zone, r.odd_zone], a, b) } else { r.even_zone == 0 && r.odd_zone == 0 })
        && same_place(r.even_at, n, r.even_zone, a, from) && same_place(r.odd_at, fewer, r.odd_zone, b, from)
}

// Whether a latitude has n zones of longitude: n zones of an even width fit round its circle, n + 1 do not.
// A zone is as wide as the sixtieth of a turn on the equator, seen as a chord; 59 is the most.
fn has_zones(n, lat) {
    let c = (lat * PI() / 180.0).cos();
    let chord = (1.0 - (PI() / 30.0).cos()) / (c * c);
    let fits = |k| lat.abs() <= 87.0 && (k == 2 || 1.0 - (2.0 * PI() / k.to_float()).cos() >= chord);
    (n == 1 || fits.call(n)) && (n == 59 || !fits.call(n + 1))
}

// Whether a 12-bit code says this height: the height put into the code again, in both ways there are.
fn code_says(height, code) {
    if (code & 16) != 0 {
        return type_of(height) == "i64" && (height + 1000) % 25 == 0
            && code == ((height + 1000) / 25 / 16) * 32 + 16 + (height + 1000) / 25 % 16;
    }
    if type_of(height) == "i64" {
        return (height + 1200) % 100 == 0 && height >= -1200 && height <= 126700 && gillham((height + 1200) / 100) == code;
    }
    // no height: none of the 1280 has this code
    for k in 0..1280 {
        if gillham(k) == code {
            return false;
        }
    }
    height == ()
}

// The code of the height 100·k − 1200 ft: the count of 500 ft in Gray code and the 100 ft within it, which
// runs up and down by turns; 5 is written as 7.
fn gillham(k) {
    let fives = k / 5;
    let ones = if fives % 2 == 1 { 5 - k % 5 } else { k % 5 + 1 };
    ones = if ones == 5 { 7 } else { ones };
    scatter(fives ^ (fives >> 1), [2, 0, 10, 8, 6, 5, 3, 1]) + scatter(ones ^ (ones >> 1), [11, 9, 7])
}

fn scatter(v, places) {
    let code = 0;
    for p in 0..places.len() {
        code += ((v >> (places.len() - 1 - p)) & 1) << places[p];
    }
    code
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

// Whether an angle is the place of `part` in `zone` of so many, to a billionth of a degree and on the
// right side of 0: what lies `from` quarters of a turn on or further is less than 0, from -90 for a latitude
// (3) and from -180 for a longitude (2).
fn same_place(angle, zones, zone, part, from) {
    let whole = (131072 * zone + part).to_float() / (131072 * zones).to_float();
    let want = if whole >= from.to_float() / 4.0 { (whole - 1.0) * 360.0 } else { whole * 360.0 };
    (angle - want).abs() < 1e-9 && angle >= 90.0 * (from.to_float() - 4.0) && angle < 180.0 && (from == 2 || angle <= 90.0)
}
