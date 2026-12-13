//! A maze as maze-rs wrote it: text, links and a PNG.
use std::fmt::Write;

use super::{Maze, EAST, SOUTH};

/// The marks of a solution in the text, by distance modulo their number.
const MARKS: &[u8; 62] = b"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/// The maze in `+---+` art, three characters a cell. The cells of `route` carry their distance
/// from its first cell, as one digit or letter modulo 62.
pub fn ascii(m: &Maze, route: &[usize]) -> String {
    let mut mark = vec![b' '; m.cells()];
    for (d, &c) in route.iter().enumerate() {
        mark[c] = MARKS[d % MARKS.len()];
    }
    let mut out = String::with_capacity((4 * m.width + 2) * (2 * m.height + 1));
    let _ = writeln!(out, "+{}", "---+".repeat(m.width));
    for (open, marks) in m.open.chunks(m.width).zip(mark.chunks(m.width)) {
        out.push('|');
        for (o, k) in open.iter().zip(marks) {
            let _ = write!(
                out,
                " {} {}",
                *k as char,
                if o & EAST != 0 { ' ' } else { '|' }
            );
        }
        out.push_str("\n+");
        for o in open {
            out.push_str(if o & SOUTH != 0 { "   +" } else { "---+" });
        }
        out.push('\n');
    }
    out
}

/// A cell as `[x, y]`.
pub fn xy(m: &Maze, c: usize) -> [u32; 2] {
    [(c % m.width) as u32, (c / m.width) as u32]
}

/// Every passage both ways, `[[x, y], [x, y]]`, cell by cell: maze-rs's `links`.
pub fn links(m: &Maze) -> Vec<[[u32; 2]; 2]> {
    (0..m.cells())
        .flat_map(|c| m.linked(c).map(move |b| [xy(m, c), xy(m, b)]))
        .collect()
}

/// The sizes and colours of a picture.
pub struct Style {
    pub cell: u32,
    pub wall: u32,
    pub cell_rgb: [u8; 3],
    pub wall_rgb: [u8; 3],
}

/// The picture's width and height in pixels: the cells and one wall more than cells each way.
pub fn size(width: usize, height: usize, cell: u32, wall: u32) -> (u64, u64) {
    let side = |n: usize| n as u64 * u64::from(cell) + (n as u64 + 1) * u64::from(wall);
    (side(width), side(height))
}

/// A PNG of two colours, one bit a pixel.
pub fn png(m: &Maze, s: &Style) -> Vec<u8> {
    let (w, h) = size(m.width, m.height, s.cell, s.wall);
    let (w, h) = (w as usize, h as usize);
    let (cell, wall) = (s.cell as usize, s.wall as usize);
    let row_bytes = w.div_ceil(8);
    // two kinds of pixel row a maze row: through its cells, and along the walls below them
    let paint = |solid: &dyn Fn(usize) -> bool| {
        let mut row = vec![0u8; row_bytes];
        for px in 0..w {
            // even slots are walls (or the gap of a passage), odd slots cells
            let (i, rest) = (px / (cell + wall), px % (cell + wall));
            if solid(2 * i + usize::from(rest >= wall)) {
                row[px / 8] |= 0x80 >> (px % 8);
            }
        }
        row
    };
    let mut data = Vec::with_capacity(row_bytes * h);
    let solid = paint(&|_| true);
    (0..wall).for_each(|_| data.extend_from_slice(&solid));
    for (y, open) in m.open.chunks(m.width).enumerate() {
        let through = paint(&|slot| slot % 2 == 0 && (slot == 0 || open[slot / 2 - 1] & EAST == 0));
        (0..cell).for_each(|_| data.extend_from_slice(&through));
        // a corner post is solid where any of the four walls around it stands
        let below = m.open.get((y + 1) * m.width..(y + 2) * m.width);
        let along = paint(&|slot| {
            let x = slot / 2;
            if slot % 2 == 1 {
                return open[x] & SOUTH == 0;
            }
            x == 0
                || x == m.width
                || open[x - 1] & (EAST | SOUTH) != EAST | SOUTH
                || open[x] & SOUTH == 0
                || below.is_none_or(|b| b[x - 1] & EAST == 0)
        });
        (0..wall).for_each(|_| data.extend_from_slice(&along));
    }
    let mut out = Vec::new();
    let mut enc = png::Encoder::new(&mut out, w as u32, h as u32);
    enc.set_color(png::ColorType::Indexed);
    enc.set_depth(png::BitDepth::One);
    enc.set_palette([s.cell_rgb, s.wall_rgb].concat());
    let mut writer = enc.write_header().expect("a picture of at least one pixel");
    writer
        .write_image_data(&data)
        .expect("the rows fill the picture");
    writer.finish().expect("writing to memory does not fail");
    out
}
