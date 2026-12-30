//! Read Mode S frames given in hexadecimal and print what they say:
//!
//!   cargo run -q -p algoglyph-kernels --example mode-s
//!   cargo run -q -p algoglyph-kernels --example mode-s -- 8D4840D6202CC371C32CE0576098
//!
//! Without arguments it reads frames published in "The 1090 Megahertz Riddle" (mode-s.org) and, last,
//! an invented reply. The frames count as heard a second apart, in their order: a position needs an even and an odd report,
//! and a reply to a radar is believed only of an aircraft a squitter named before.
use algoglyph_kernels::dsp::squitter::{Message, SpeedKind, Tracker};

const FRAMES: [&str; 7] = [
    "8D4840D6202CC371C32CE0576098",
    "8D40621D58C382D690C8AC2863A7",
    "8D40621D58C386435CC412692AD6",
    "8D485020994409940838175B284F",
    "8C4841753A9A153237AEF0F275BE",
    "2A00516D492B80",
    "28000AAA02E41F",
];

fn bytes(hex: &str) -> Option<Vec<u8>> {
    let digits: Option<Vec<u8>> = hex.chars().map(|c| c.to_digit(16).map(|d| d as u8)).collect();
    let digits = digits.filter(|d| d.len() % 2 == 0)?;
    Some(digits.chunks(2).map(|d| d[0] << 4 | d[1]).collect())
}

/// What one frame says, heard `at` seconds.
fn line(hex: &str, tracker: &mut Tracker, at: f64) -> String {
    let Some(frame) = bytes(hex) else {
        return format!("{hex}: not hexadecimal bytes");
    };
    let known = |icao| tracker.proven(icao, at);
    let Some(m) = Message::read(&frame).or_else(|| Message::reply(&frame, known)) else {
        return format!("{hex}: no frame with a good parity, or a reply of an aircraft not heard before");
    };
    let mut said = vec![format!("{:06X}, format {}", m.icao, m.df)];
    let mut say = |text: Option<String>| said.extend(text);
    say(m.callsign.map(|c| format!("callsign {}", String::from_utf8_lossy(&c).trim_end())));
    say(m.squawk.map(|s| format!("squawk {s:04}")));
    say(m.emergency.map(|e| format!("emergency {e:?}")));
    say(m.on_ground.map(|g| if g { "on the ground" } else { "in the air" }.to_owned()));
    say(m.altitude.map(|a| format!("{:.0} ft", a.feet)));
    let place = tracker.take(&m, at);
    say(place.map(|(lat, lon)| format!("at {lat:.4}, {lon:.4}")));
    if let Some(v) = m.velocity {
        let over = match v.kind {
            SpeedKind::Ground => "over ground",
            SpeedKind::Indicated => "indicated",
            SpeedKind::True => "true",
        };
        say(v.speed_kt.map(|s| format!("{s:.0} kt {over}")));
        say(v.track_deg.map(|t| format!("towards {t:.0} degrees")));
        say(v.vertical_fpm.map(|f| format!("climb {f:.0} ft/min")));
    }
    if let Some(s) = m.surface {
        say(s.speed_kt.map(|s| format!("rolls at {s} kt")));
        say(s.track_deg.map(|t| format!("towards {t:.0} degrees")));
    }
    format!("{hex}: {}", said.join(", "))
}

fn lines<S: AsRef<str>>(frames: &[S]) -> Vec<String> {
    let mut tracker = Tracker::new();
    frames.iter().enumerate().map(|(k, f)| line(f.as_ref(), &mut tracker, k as f64)).collect()
}

fn main() {
    let given: Vec<String> = std::env::args().skip(1).collect();
    let said = if given.is_empty() { lines(&FRAMES) } else { lines(&given) };
    for l in said {
        println!("{l}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_frames_say_what_the_book_says_and_a_reply_is_read_of_a_known_aircraft() {
        let refused = "no frame with a good parity, or a reply of an aircraft not heard before";
        let want = [
            "4840D6, format 17, callsign KLM1023, in the air",
            "40621D, format 17, in the air, 38000 ft",
            "40621D, format 17, in the air, 38000 ft, at 52.2658, 3.9389",
            "485020, format 17, in the air, 159 kt over ground, towards 183 degrees, climb -832 ft/min",
            "484175, format 17, on the ground, rolls at 17 kt, towards 93 degrees",
            refused,
            "4840D6, format 5, squawk 7700, emergency General, in the air",
        ];
        for ((said, frame), want) in lines(&FRAMES).iter().zip(FRAMES).zip(want) {
            assert_eq!(*said, format!("{frame}: {want}"));
        }
    }

    #[test]
    fn airspeeds_are_named_and_other_input_too() {
        let said = lines(&["8DA05F219B06B6AF189400CBC33F", "8D4", "XY"]);
        assert!(said[0].contains("375 kt true"), "{}", said[0]);
        assert!(said[1..].iter().all(|l| l.ends_with("not hexadecimal bytes")), "{said:?}");
    }
}
