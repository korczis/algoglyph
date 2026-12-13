//! References from outside the code under test: the arithmetic of trees, the number of spanning
//! trees of small grids, closed forms of the biased generators, and the `png` crate's decoder.
use super::capability::*;
use super::Algorithm as Kind;
use super::*;
use std::collections::HashMap;

const REFERENCE: &str = include_str!("../../fixtures/maze/reference.json");

/// Passages as a set of edges, read from `open` alone.
fn edges(m: &Maze) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    for (c, o) in m.open.iter().enumerate() {
        if o & EAST != 0 {
            assert!(
                c % m.width + 1 < m.width,
                "a passage through the right border"
            );
            out.push((c, c + 1));
        }
        if o & SOUTH != 0 {
            assert!(
                c / m.width + 1 < m.height,
                "a passage through the bottom border"
            );
            out.push((c, c + m.width));
        }
    }
    out
}

#[test]
fn every_generator_carves_a_spanning_tree_of_every_shape() {
    for algorithm in Algorithm::ALL {
        for (w, h) in [(1, 1), (1, 9), (9, 1), (2, 2), (7, 5), (40, 31)] {
            for seed in 0..5 {
                let m = Maze::generate(w, h, algorithm, seed);
                let e = edges(&m);
                assert_eq!(
                    (e.len(), m.carved.len()),
                    (w * h - 1, w * h - 1),
                    "{algorithm:?} {w}x{h}"
                );
                // V - 1 edges that never close a cycle join every cell
                let mut root: Vec<usize> = (0..w * h).collect();
                fn find(root: &mut [usize], mut c: usize) -> usize {
                    while root[c] != c {
                        root[c] = root[root[c]];
                        c = root[c];
                    }
                    c
                }
                for &(a, b) in &e {
                    let (a, b) = (find(&mut root, a), find(&mut root, b));
                    assert_ne!(a, b, "{algorithm:?} {w}x{h} closes a cycle");
                    root[a] = b;
                }
                let mut carved: Vec<_> = m
                    .carved
                    .iter()
                    .map(|&[a, b]| (a.min(b) as usize, a.max(b) as usize))
                    .collect();
                carved.sort_unstable();
                let mut e = e;
                e.sort_unstable();
                assert_eq!(
                    carved, e,
                    "the carving order names the passages that are open"
                );
                assert_eq!(m, Maze::generate(w, h, algorithm, seed), "the seed decides");
            }
        }
    }
}

/// Aldous-Broder and Wilson draw every spanning tree alike. A 2 by 3 grid has 15; over 15,000
/// seeds each is expected 1000 times, and chi-square with 14 degrees of freedom passes 36.1 once
/// in a thousand. The biased generators never reach most of them.
#[test]
fn the_walking_generators_are_uniform_and_the_others_are_not() {
    let census = |kind| {
        let mut seen: HashMap<Vec<u8>, f64> = HashMap::new();
        for seed in 0..15_000 {
            *seen
                .entry(Maze::generate(2, 3, kind, seed).open)
                .or_default() += 1.0;
        }
        seen
    };
    for algorithm in [Algorithm::AldousBroder, Algorithm::Wilson] {
        let seen = census(algorithm);
        assert_eq!(seen.len(), 15, "{algorithm:?}");
        let chi: f64 = seen.values().map(|n| (n - 1000.0).powi(2) / 1000.0).sum();
        assert!(chi < 36.1, "{algorithm:?}: chi-square {chi}");
    }
    // two coins: the left cells of the first two rows
    assert_eq!(census(Algorithm::Binary).len(), 4);
}

#[test]
fn the_biased_generators_leave_their_corridors() {
    for seed in 0..20 {
        let m = Maze::generate(23, 17, Kind::Binary, seed);
        assert!(
            (0..16).all(|y| m.open[y * 23 + 22] & SOUTH != 0),
            "the last column is one corridor"
        );
        assert!(
            (0..22).all(|x| m.open[16 * 23 + x] & EAST != 0),
            "so is the last row"
        );
        // every cell opens right or down, so the route to the last corner never turns back
        assert_eq!(m.route(&m.distances(0), m.cells() - 1).len() - 1, 22 + 16);
        let s = Maze::generate(23, 17, Kind::Sidewinder, seed);
        assert!(
            (0..22).all(|x| s.open[16 * 23 + x] & EAST != 0),
            "sidewinder's last row is one corridor"
        );
        let route = s.route(&s.distances(0), s.cells() - 1);
        assert!(
            route.windows(2).all(|w| w[1] / 23 >= w[0] / 23),
            "and its route never climbs"
        );
        assert_eq!((m.walk_steps, s.walk_steps), (0, 0));
    }
}

/// The share of dead ends: 1/4 in a binary tree (both neighbours' coins fall the other way), and
/// 8/π²·(1 − 2/π) ≈ 0.2945 in a uniform spanning tree of the plane (Manna, Dhar and Majumdar, 1992).
#[test]
fn dead_ends_are_as_many_as_theory_says() {
    let pi = std::f64::consts::PI;
    for (algorithm, want) in [
        (Algorithm::Binary, 0.25),
        (Algorithm::AldousBroder, 8.0 / (pi * pi) * (1.0 - 2.0 / pi)),
        (Algorithm::Wilson, 8.0 / (pi * pi) * (1.0 - 2.0 / pi)),
    ] {
        let kind = algorithm;
        let m = Maze::generate(256, 256, kind, 11);
        let share = m.dead_ends() as f64 / m.cells() as f64;
        assert!(
            (share - want).abs() < 0.01,
            "{algorithm:?}: {share} against {want}"
        );
    }
}

#[test]
fn distances_are_steps_and_the_route_is_the_only_one() {
    let m = Maze::generate(30, 20, Kind::Wilson, 5);
    let (start, goal) = (41, 577);
    let d = m.distances(start);
    assert_eq!(d[start], 0);
    for (a, b) in edges(&m) {
        assert_eq!(d[a].abs_diff(d[b]), 1, "a passage is one step");
    }
    let route = m.route(&d, goal);
    assert_eq!(
        (route[0], *route.last().unwrap(), route.len() as u32 - 1),
        (start, goal, d[goal])
    );
    assert!(route.windows(2).all(|w| m.is_linked(w[0], w[1])));
    let mut back = m.route(&m.distances(goal), start);
    back.reverse();
    assert_eq!(back, route, "the way back is the same way");
    assert!(
        !m.is_linked(29, 30),
        "the end of a row does not touch the next row's start"
    );
}

fn ask(text: &str) -> Result<MazeResult, (ErrorCode, Reason, String)> {
    handle(text).map_err(|e| (e.code, e.reason, e.field.unwrap_or_default()))
}

#[test]
fn the_text_is_maze_rs_art() {
    // 2 by 2 with both coins known by the passages: read the art back against `open`
    let r =
        ask(r#"{"width":2,"height":2,"algorithm":"sidewinder","seed":3,"solution":true}"#).unwrap();
    let m = Maze::generate(2, 2, Kind::Sidewinder, 3);
    let Output::Ascii { text } = r.output else {
        panic!("ascii is the default form")
    };
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(
        (lines.len(), lines[0], lines[4]),
        (5, "+---+---+", "+---+---+")
    );
    assert!(lines.iter().all(|l| l.len() == 9));
    assert_eq!(
        &lines[1][4..5],
        if m.open[0] & EAST != 0 { " " } else { "|" }
    );
    assert_eq!(
        &lines[2][1..4],
        if m.open[0] & SOUTH != 0 { "   " } else { "---" }
    );
    assert_eq!(&lines[3][4..5], " ", "the last row is a corridor");
    assert_eq!(&lines[1][0..4], "| 0 ", "the solution starts at distance 0");
    assert_eq!(
        text.chars().filter(char::is_ascii_digit).count() as u32,
        r.solution_steps + 1
    );
    let plain = render::ascii(&m, &[]);
    assert!(!plain.contains(|c: char| c.is_ascii_alphanumeric()));
}

#[test]
fn links_and_cells_describe_the_same_maze() {
    let Output::Links { x, y, links } = ask(r#"{"width":9,"height":6,"format":"links"}"#)
        .unwrap()
        .output
    else {
        panic!()
    };
    let Output::Cells {
        open,
        carved,
        distance,
        route,
    } = ask(r#"{"width":9,"height":6,"format":"cells"}"#)
        .unwrap()
        .output
    else {
        panic!()
    };
    assert_eq!((x, y, links.len(), carved.len()), (9, 6, 2 * 53, 53));
    for [a, b] in &links {
        assert!(
            links.contains(&[*b, *a]),
            "every passage is listed both ways"
        );
        let at = |c: &[u32; 2]| (c[1] * 9 + c[0]) as usize;
        let (lo, hi) = (at(a).min(at(b)), at(a).max(at(b)));
        assert_ne!(open[lo] & if hi - lo == 9 { SOUTH } else { EAST }, 0);
    }
    assert_eq!(
        (route[0], route[route.len() - 1], distance[53] as usize),
        (0, 53, route.len() - 1)
    );
}

#[test]
fn the_picture_decodes_to_the_walls() {
    let r = ask(
        r##"{"width":7,"height":5,"seed":9,"format":"png","cell_size":4,"wall_size":2,"color_cell":"hotpink","color_wall":"#012"}"##,
    )
    .unwrap();
    let Output::Png {
        width,
        height,
        base64,
    } = r.output
    else {
        panic!()
    };
    assert_eq!((width, height), (7 * 4 + 8 * 2, 5 * 4 + 6 * 2));
    let bytes = base64::Engine::decode(&base64::engine::general_purpose::STANDARD, base64).unwrap();
    let mut dec = png::Decoder::new(std::io::Cursor::new(bytes));
    dec.set_transformations(png::Transformations::EXPAND);
    let mut reader = dec.read_info().unwrap();
    let mut px = vec![0; reader.output_buffer_size().unwrap()];
    reader.next_frame(&mut px).unwrap();
    let at = |x: usize, y: usize| &px[3 * (y * width as usize + x)..][..3];
    let (cell, wall): (&[u8], &[u8]) = (&[255, 105, 180], &[0, 17, 34]);
    let m = Maze::generate(7, 5, Kind::AldousBroder, 9);
    for y in 0..5 {
        for x in 0..7 {
            let o = m.open[y * 7 + x];
            assert_eq!(at(6 * x + 3, 6 * y + 3), cell);
            assert_eq!(
                at(6 * x + 6, 6 * y + 3),
                if o & EAST != 0 { cell } else { wall }
            );
            assert_eq!(
                at(6 * x + 3, 6 * y + 6),
                if o & SOUTH != 0 { cell } else { wall }
            );
        }
    }
    // in a perfect maze every corner post touches a wall
    for y in 0..=5 {
        for x in 0..=7 {
            assert_eq!(at(6 * x, 6 * y), wall, "post {x},{y}");
        }
    }
}

#[test]
fn the_limits_are_accepted_and_one_past_them_refused() {
    use ErrorCode::{InvalidInput, LimitExceeded};
    assert_eq!(
        ask(r#"{"width":256,"height":256}"#).unwrap().passages,
        MAX_CELLS - 1
    );
    assert_eq!(
        ask(r#"{"width":1000,"height":1}"#).unwrap().solution_steps,
        999
    );
    for (text, code, reason, field) in [
        (r#"{"height":0}"#, InvalidInput, Reason::EmptyMaze, "height"),
        (
            r#"{"width":1001,"height":1}"#,
            LimitExceeded,
            Reason::MazeTooLarge,
            "width",
        ),
        (
            r#"{"width":257,"height":256}"#,
            LimitExceeded,
            Reason::MazeTooLarge,
            "width",
        ),
        (
            r#"{"seed":9007199254740992}"#,
            InvalidInput,
            Reason::InvalidSeed,
            "seed",
        ),
        (
            r#"{"start":[5,0]}"#,
            InvalidInput,
            Reason::CellOutside,
            "start",
        ),
        (
            r#"{"goal":[0,5]}"#,
            InvalidInput,
            Reason::CellOutside,
            "goal",
        ),
        (
            r#"{"format":"png","wall_size":0}"#,
            InvalidInput,
            Reason::InvalidSize,
            "wall_size",
        ),
        (
            r#"{"format":"png","cell_size":4294967295,"wall_size":4294967295}"#,
            LimitExceeded,
            Reason::PictureTooLarge,
            "cell_size",
        ),
        (
            r#"{"format":"png","color_wall":"nope"}"#,
            InvalidInput,
            Reason::InvalidColor,
            "color_wall",
        ),
        (
            r#"{"algorithm":"prim"}"#,
            InvalidInput,
            Reason::MalformedRequest,
            "",
        ),
        (
            r#"{"contract_version":2}"#,
            ErrorCode::UnsupportedVersion,
            Reason::UnsupportedVersion,
            "contract_version",
        ),
    ] {
        assert_eq!(
            ask(text).unwrap_err(),
            (code, reason, field.to_owned()),
            "{text}"
        );
    }
    let direct = MazeRequest {
        contract_version: 2,
        ..MazeRequest::default()
    };
    assert_eq!(
        generate(&direct).unwrap_err().reason,
        Reason::UnsupportedVersion
    );
    // a native caller may ask for maze-rs's largest benchmark
    let big = MazeRequest {
        algorithm: Kind::Binary,
        width: 1000,
        height: 1000,
        ..MazeRequest::default()
    };
    assert_eq!(generate(&big).unwrap_err().reason, Reason::MazeTooLarge);
    assert_eq!(
        generate_within(&big, MAX_NATIVE_CELLS)
            .unwrap()
            .solution_steps,
        1998
    );
}

#[test]
fn the_fixture_is_what_the_kernel_answers() {
    for (format, text) in [
        (
            "ascii",
            include_str!("../../fixtures/maze/reference.ascii.json"),
        ),
        (
            "cells",
            include_str!("../../fixtures/maze/reference.cells.json"),
        ),
        (
            "links",
            include_str!("../../fixtures/maze/reference.links.json"),
        ),
        (
            "png",
            include_str!("../../fixtures/maze/reference.png.json"),
        ),
    ] {
        assert_eq!(respond(&reference(format)), text.trim_end(), "{format}");
    }
    assert!(respond_bytes(&[0xFF], 1).contains("malformed_request"));
}

fn reference(format: &str) -> String {
    REFERENCE.replace(
        "\"format\": \"ascii\"",
        &format!("\"format\": \"{format}\""),
    )
}

#[test]
#[ignore = "writes the fixtures; run with --ignored after changing the kernel (just maze-fixtures)"]
fn write_fixtures() {
    for format in ["ascii", "cells", "links", "png"] {
        let path = format!(
            "{}/fixtures/maze/reference.{format}.json",
            env!("CARGO_MANIFEST_DIR")
        );
        std::fs::write(path, respond(&reference(format)) + "\n").unwrap();
    }
}

#[test]
fn bytes_are_refused_by_length_before_they_are_decoded() {
    let reason = |text: &str| {
        serde_json::from_str::<serde_json::Value>(text).unwrap()["error"]["reason"].clone()
    };
    assert_eq!(
        handle(&" ".repeat(MAX_REQUEST_BYTES + 1))
            .unwrap_err()
            .reason,
        Reason::RequestTooLarge
    );
    let mut cut = vec![b' '; MAX_REQUEST_BYTES];
    cut.push(0xC3);
    assert_eq!(reason(&respond_bytes(&cut, cut.len())), "request_too_large");
    assert_eq!(
        reason(&respond_bytes(&[], MAX_REQUEST_BYTES + 1)),
        "request_too_large"
    );
    assert_eq!(
        reason(&respond_bytes(&[0xFF, b'{'], 2)),
        "malformed_request"
    );
    let ok = br#"{"width":3,"height":2,"seed":1}"#;
    assert!(respond_bytes(ok, ok.len()).starts_with(r#"{"ok":true"#));
}
