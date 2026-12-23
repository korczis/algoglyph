//! The cover kernel against values written apart from it: the reference cases of
//! `algorithms/interval-cover/cases.json` (elementary segments and the half-integer point grid),
//! the point grid itself over many seeded requests, the one-shot sweep, every order of arrival of
//! one set, and the refusals.
use super::*;

/// The answers after each arrival and the final reach, from `algorithms/interval-cover/cases.json`.
#[allow(clippy::type_complexity)]
const CASES: [(i64, i64, &[(i64, i64)], &[bool], i64); 12] = [
    (
        0,
        10,
        &[(6, 9), (0, 3), (2, 6), (8, 10)],
        &[false, false, false, true],
        10,
    ),
    (0, 10, &[(5, 10), (0, 5)], &[false, true], 10),
    (
        0,
        10,
        &[(0, 4), (5, 10), (-3, 2), (9, 12)],
        &[false, false, false, false],
        4,
    ),
    (
        -5,
        5,
        &[(-10, 10), (0, 1), (20, 30)],
        &[true, true, true],
        10,
    ),
    (
        0,
        8,
        &[(7, 8), (5, 7), (3, 5), (1, 3), (0, 1)],
        &[false, false, false, false, true],
        8,
    ),
    (3, 4, &[], &[], 3),
    (
        0,
        2,
        &[(0, 0), (1, 1), (2, 2), (0, 1), (1, 2)],
        &[false, false, false, false, true],
        2,
    ),
    (0, 9, &[(4, 5), (4, 9), (0, 4)], &[false, false, true], 9),
    (
        -20,
        -10,
        &[(-15, -10), (-30, -16), (-16, -15)],
        &[false, false, true],
        -10,
    ),
    (0, 10, &[(12, 15), (0, 13)], &[false, true], 15),
    (0, 6, &[(1, 6), (0, 0), (-2, 1)], &[false, false, true], 6),
    (
        -1_000_000_000_000,
        1_000_000_000_000,
        &[(0, 1_000_000_000_000), (-1_000_000_000_000, -1), (-1, 0)],
        &[false, false, true],
        1_000_000_000_000,
    ),
];

/// Every half-integer point of [lo, hi] in one of the intervals: no prefix, no sort.
fn by_points(lo: i64, hi: i64, intervals: &[(i64, i64)]) -> bool {
    (2 * lo..=2 * hi).all(|p| intervals.iter().any(|&(a, b)| 2 * a <= p && p <= 2 * b))
}

/// A seeded xorshift stream, so a failure names its request.
fn stream(mut s: u64) -> impl FnMut(i64) -> i64 {
    move |n| {
        s ^= s << 13;
        s ^= s >> 7;
        s ^= s << 17;
        (s % n as u64) as i64
    }
}

#[test]
fn the_reference_cases_after_every_arrival() {
    for (lo, hi, ivs, answers, reach) in CASES {
        let mut c = Cover::new(lo, hi).unwrap();
        let got: Vec<bool> = ivs
            .iter()
            .map(|&(a, b)| c.add(a, b).unwrap().covered)
            .collect();
        assert_eq!(got, answers, "[{lo}, {hi}] {ivs:?}");
        assert_eq!(c.reach(), reach, "[{lo}, {hi}] {ivs:?}");
        assert_eq!(
            covers(lo, hi, ivs).unwrap(),
            answers.last().copied().unwrap_or(false)
        );
    }
}

#[test]
fn agrees_with_the_point_grid_after_every_arrival() {
    for seed in 1..=400u64 {
        let mut r = stream(seed * 0x9e37_79b9);
        let lo = r(20) - 10;
        let hi = lo + 1 + r(15);
        let ivs: Vec<(i64, i64)> = (0..r(14))
            .map(|_| {
                let a = r(40) - 20;
                (a, a + r(10))
            })
            .collect();
        let mut c = Cover::new(lo, hi).unwrap();
        for k in 0..ivs.len() {
            let step = c.add(ivs[k].0, ivs[k].1).unwrap();
            assert_eq!(
                step.covered,
                by_points(lo, hi, &ivs[..=k]),
                "seed {seed}, arrival {k}"
            );
            assert_eq!(
                covers(lo, hi, &ivs[..=k]).unwrap(),
                step.covered,
                "seed {seed}, arrival {k}"
            );
        }
    }
}

#[test]
fn every_order_of_arrival_gives_one_answer_and_absorbs_each_start_once() {
    let set = [(0, 2), (2, 4), (4, 6), (6, 8), (1, 3), (7, 9)];
    let mut order = [0, 1, 2, 3, 4, 5];
    let mut seen = 0;
    // Heap's algorithm: all 720 orders
    let mut stack = [0usize; 6];
    let mut check = |order: &[usize; 6]| {
        let mut c = Cover::new(0, 9).unwrap();
        let mut absorbed = 0;
        let mut waited = 0;
        let mut was = false;
        for &i in order {
            let s = c.add(set[i].0, set[i].1).unwrap();
            absorbed += s.absorbed;
            waited += (s.action == Action::Waits) as usize;
            assert!(!was || s.covered, "the answer turned back to false");
            was = s.covered;
        }
        assert!(
            c.covered() && c.reach() == 9 && c.waiting() == 0,
            "{order:?}"
        );
        assert_eq!(
            absorbed, waited,
            "{order:?}: every start that waited is absorbed once"
        );
        seen += 1;
    };
    check(&order);
    let mut i = 0;
    while i < 6 {
        if stack[i] < i {
            if i % 2 == 0 {
                order.swap(0, i)
            } else {
                order.swap(stack[i], i)
            }
            check(&order);
            stack[i] += 1;
            i = 0;
        } else {
            stack[i] = 0;
            i += 1;
        }
    }
    assert_eq!(seen, 720);
}

#[test]
fn each_arrival_is_classified_and_one_start_keeps_the_longer_end() {
    let mut c = Cover::new(0, 10).unwrap();
    let s = c.add(4, 5).unwrap();
    assert_eq!((s.action, s.waiting), (Action::Waits, 1));
    let s = c.add(4, 9).unwrap();
    assert_eq!((s.action, s.waiting), (Action::Waits, 1));
    let s = c.add(0, 2).unwrap();
    assert_eq!((s.action, s.reach, s.absorbed), (Action::Extends, 2, 0));
    let s = c.add(1, 2).unwrap();
    assert_eq!((s.action, s.reach), (Action::Behind, 2));
    let s = c.add(2, 4).unwrap();
    assert_eq!(
        (s.action, s.reach, s.absorbed, s.waiting, s.covered),
        (Action::Extends, 9, 1, 0, false)
    );
    let s = c.add(9, 10).unwrap();
    assert!(s.covered && c.covered());
}

#[test]
fn half_open_instants_cover_the_same_way() {
    // millisecond instants, as an evaluator holds them: [from, to) reports over [open, close)
    let (open, close) = (1_700_000_000_000i64, 1_700_000_600_000i64);
    let reports = [(open + 300_000, close), (open - 5_000, open + 300_000)];
    assert!(covers(open, close, &reports).unwrap());
    assert!(!covers(
        open,
        close,
        &[(open, open + 299_999), (open + 300_000, close)]
    )
    .unwrap());
}

#[test]
fn the_refusals_say_why_and_change_nothing() {
    assert_eq!(Cover::new(5, 5).unwrap_err(), CoverError::EmptyWindow);
    assert_eq!(Cover::new(9, 2).unwrap_err(), CoverError::EmptyWindow);
    let mut c = Cover::new(0, 10).unwrap();
    assert_eq!(c.add(7, 3), Err(CoverError::Reversed));
    assert_eq!((c.reach(), c.waiting(), c.covered()), (0, 0, false));
    assert_eq!(covers(0, 10, &[(0, 4), (7, 3)]), Err(CoverError::Reversed));
    assert_eq!(covers(3, 3, &[]), Err(CoverError::EmptyWindow));
    assert_eq!(
        format!("{}", CoverError::EmptyWindow),
        "the window is empty: lo must be before hi"
    );
    assert_eq!(
        format!("{}", CoverError::Reversed),
        "the interval ends before it starts"
    );
}
