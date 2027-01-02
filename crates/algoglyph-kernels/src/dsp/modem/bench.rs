//! How fast the modem runs on this machine: `just dsp-bench`. A measurement, never a check, so each
//! case is ignored by a plain test run.

use super::super::{synth, C32};
use super::analog::{Amplitude, AmplitudeDemodulator, AmplitudeDetector, AmplitudeModulator, Angle, AngleDemodulator, AngleModulator, Sidebands};
use super::cpm::{Cpm, CpmModulator, CpmSequence};
use super::linear::{Linear, LinearDemodulator, LinearModulator};
use super::map::Constellation;
use super::pulse::Pulse;
use super::radar::Target;
use super::spread::Chirps;
use super::trial::{self, Channel};
use super::sync::{LinearReceiver, Loops};
use super::variants::{self, Answer, VARIANTS};
use std::hint::black_box;
use std::time::Instant;

/// Run `f`, which makes or reads `samples`, nine times and print the median rate and the range.
fn report(name: &str, samples: usize, mut f: impl FnMut()) {
    f();
    let mut rates: Vec<f64> = (0..9)
        .map(|_| {
            let start = Instant::now();
            f();
            samples as f64 / start.elapsed().as_secs_f64() / 1e6
        })
        .collect();
    rates.sort_by(f64::total_cmp);
    println!(
        "{name}: {:.2} MS/s ({:.2} to {:.2}), {:.1} times real time at 1 MS/s",
        rates[4], rates[0], rates[8], rates[4]
    );
}

fn labels(count: usize, bits: u32) -> Vec<u32> {
    let mut state = 1u64;
    (0..count)
        .map(|_| {
            state = state.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            (state >> 40) as u32 & ((1 << bits) - 1)
        })
        .collect()
}

#[test]
#[ignore = "a measurement, not a check: just dsp-bench"]
fn throughput_of_each_direction() {
    let pulse = Pulse::RootRaisedCosine { roll: 0.35, span: 16 };
    for m in [4, 64, 4096] {
        let spec = Linear::new(Constellation::qam(m).unwrap(), pulse, 8);
        let sent = labels(16_384, m.trailing_zeros());
        let mut signal = Vec::new();
        LinearModulator::new(spec.clone()).unwrap().process(&sent, &mut signal);
        let n = signal.len();
        let mut tx = LinearModulator::new(spec.clone()).unwrap();
        let mut out = Vec::with_capacity(n);
        report(&format!("QAM-{m} modulate"), n, || {
            out.clear();
            tx.process(&sent, &mut out);
        });
        let mut rx = LinearDemodulator::new(&spec).unwrap();
        let mut points: Vec<C32> = Vec::with_capacity(n / 8 + 1);
        report(&format!("QAM-{m} filter and decide"), n, || {
            points.clear();
            rx.process(&signal, &mut points);
            points.iter().for_each(|&z| {
                black_box(spec.constellation.nearest(z));
            });
        });
    }
    // a receiver that finds the carrier and the clock itself: tables of a search and of a lattice
    let densest = [("32-APSK", variants::find("apsk-32")), ("64-QAM", variants::find("qam-64")), ("BPSK", variants::find("bpsk"))];
    for (name, row) in densest {
        let Some(variants::Recipe::Linear { map, .. }) = row.map(|r| r.recipe) else { panic!("{name} is a linear row") };
        let spec = Linear::new(map.points().unwrap(), Pulse::RootRaisedCosine { roll: 0.35, span: 8 }, 8);
        let sent = labels(16_384, spec.constellation.bits());
        let mut signal = Vec::new();
        LinearModulator::new(spec.clone()).unwrap().process(&sent, &mut signal);
        let mut rx = LinearReceiver::new(&spec, Loops::default()).unwrap();
        let mut points: Vec<C32> = Vec::with_capacity(sent.len() + 1);
        report(&format!("{name} receive with its loops"), signal.len(), || {
            points.clear();
            rx.process(&signal, &mut points);
            black_box(rx.locked());
        });
    }
    let spec = Cpm::gmsk(0.3, 8);
    let sent = labels(8192, 1);
    let mut signal = Vec::new();
    CpmModulator::new(spec).unwrap().process(&sent, &mut signal);
    let n = signal.len();
    let mut tx = CpmModulator::new(spec).unwrap();
    let mut out = Vec::with_capacity(n);
    report("GMSK modulate", n, || {
        out.clear();
        tx.process(&sent, &mut out);
    });
    let mut rx = CpmSequence::new(spec).unwrap();
    let mut got = Vec::new();
    report("GMSK likeliest sequence", n, || {
        got.clear();
        rx.process(&signal, &mut got);
    });
    let voice: Vec<f32> = synth::tones(&[1000.0], 0.8, 48_000.0, 48_000).iter().map(|&v| v as f32).collect();
    let ssb = Amplitude { sidebands: Sidebands::Upper, carrier: 0.0, edge: 300.0, rate: 48_000.0 };
    let mut iq = Vec::new();
    AmplitudeModulator::new(ssb).unwrap().process(&voice, &[], &mut iq);
    let mut rx = AmplitudeDemodulator::new(ssb, AmplitudeDetector::Sideband).unwrap();
    let (mut heard, mut lower) = (Vec::new(), Vec::new());
    report("SSB demodulate, the other sideband taken away", iq.len(), || {
        heard.clear();
        lower.clear();
        rx.process(&iq, &mut heard, &mut lower);
    });
    let fm = Angle::Frequency { deviation: 5000.0, rate: 48_000.0 };
    iq.clear();
    AngleModulator::new(fm).unwrap().process(&voice, &mut iq);
    let mut rx = AngleDemodulator::new(fm).unwrap();
    report("FM demodulate", iq.len(), || {
        heard.clear();
        rx.process(&iq, &mut heard);
    });
    let chirps = Chirps::new(7).unwrap();
    iq.clear();
    chirps.modulate(&labels(512, 7), &mut iq);
    report("CSS, factor 7, demodulate", iq.len(), || {
        got.clear();
        chirps.demodulate(&iq, &mut got);
    });
}

#[test]
#[ignore = "a measurement, not a check: just dsp-bench"]
fn throughput_of_every_row_there_and_back() {
    let channel = Channel { noise_db: Some(20.0), ..Channel::CLEAN };
    for v in VARIANTS {
        let mut samples = 0;
        let mut run = || match v.recipe.answer() {
            Answer::Symbols => samples = trial::symbols(&v.recipe, 500, &channel).unwrap().signal.len(),
            Answer::Audio => samples = trial::audio(&v.recipe, 1000.0, &channel).unwrap().signal.len(),
            Answer::Estimate => samples = trial::echoes(&v.recipe, Target { metres: 60.0, speed: 14.0 }, &channel).unwrap().signal.len(),
        };
        run();
        let mut times: Vec<f64> = (0..5)
            .map(|_| {
                let start = Instant::now();
                run();
                start.elapsed().as_secs_f64()
            })
            .collect();
        times.sort_by(f64::total_cmp);
        println!("{}: {:.2} MS/s, {:.1} ms a trial", v.id, samples as f64 / times[2] / 1e6, times[2] * 1e3);
    }
}

/// What following a station takes of one core: a live receiver of each kind, from 2 MS/s.
#[test]
#[ignore = "a measurement, not a check: just dsp-bench"]
fn throughput_of_live_receivers() {
    let mut iq = vec![C32::default(); 400_000];
    synth::add_noise(&mut iq, -20.0, 1);
    for id in ["am", "usb", "nfm", "wfm", "qpsk", "qam-64", "afsk-fm"] {
        let mut s = super::stream::Stream::new(id, 2_000_000, 250_000.0).unwrap();
        let mut out = Vec::new();
        report(&format!("{id} live"), iq.len(), || {
            out.clear();
            s.process(&iq, &mut out);
        });
    }
}
