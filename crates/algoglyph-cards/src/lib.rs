//! The preview card a shared link shows: 1200 x 630, one per page and language.
//!
//! A card is a palette image: every pixel is one of a few inks at one of sixteen strengths over one
//! ground, so text stays smooth and a file stays near 15 kB. The mark on the right is drawn from the
//! page's key alone, so two pages never share a picture and the same page always gets the same one.
use ab_glyph::{point, Font, FontRef, PxScale, ScaleFont};
use serde::Deserialize;
use std::{fs, io::BufRead, path::{Component, Path}, thread};

pub const WIDTH: usize = 1200;
pub const HEIGHT: usize = 630;
const LEVELS: u8 = 16;
const GROUND: [u8; 3] = [17, 24, 39];
/// White, grey, and the site's five magma colours.
const INKS: [[u8; 3]; 7] = [
    [255, 255, 255], [176, 184, 198], [254, 159, 109], [222, 73, 104], [140, 41, 129], [252, 253, 191], [249, 115, 22],
];
const WHITE: u8 = 0;
const GREY: u8 = 1;
const ACCENT: u8 = 2;

/// One card, as the site's build describes it.
#[derive(Debug, Clone, Deserialize)]
pub struct Card {
    /// Where the file goes, relative to the output folder.
    pub path: String,
    /// The page's key; the mark is drawn from it.
    pub key: String,
    pub kicker: String,
    pub title: String,
    pub text: String,
    pub foot: String,
}

pub struct Fonts {
    regular: FontRef<'static>,
    bold: FontRef<'static>,
    /// What the text fonts lack: raised and lowered letters, then the signs of formulas.
    spare: [FontRef<'static>; 2],
}

impl Fonts {
    /// The font that draws `c` in a text set in `first`; `first` itself when no font has it.
    fn of<'a>(&'a self, first: &'a FontRef<'static>, c: char) -> &'a FontRef<'static> {
        std::iter::once(first).chain(&self.spare).find(|f| f.glyph_id(c).0 != 0).unwrap_or(first)
    }
}

impl Default for Fonts {
    fn default() -> Self {
        let font = |b: &'static [u8]| FontRef::try_from_slice(b).expect("the embedded font is a font");
        Fonts {
            regular: font(include_bytes!("../font/Inter-Regular.ttf")),
            bold: font(include_bytes!("../font/Inter-Bold.ttf")),
            spare: [font(include_bytes!("../font/NotoSans-Letters.ttf")), font(include_bytes!("../font/NotoSansMath-Symbols.ttf"))],
        }
    }
}

struct Canvas(Vec<u8>);

impl Canvas {
    fn put(&mut self, x: i64, y: i64, ink: u8, strength: f32) {
        if x < 0 || y < 0 || x >= WIDTH as i64 || y >= HEIGHT as i64 { return; }
        let level = (strength.clamp(0.0, 1.0) * f32::from(LEVELS - 1)).round() as u8;
        let at = &mut self.0[y as usize * WIDTH + x as usize];
        // overlapping edges of two letters keep the stronger one
        if level > 0 && level >= *at % LEVELS { *at = ink * LEVELS + level; }
    }
    fn rect(&mut self, x: i64, y: i64, w: i64, h: i64, ink: u8, strength: f32) {
        for j in y..y + h { for i in x..x + w { self.put(i, j, ink, strength); } }
    }
    #[allow(clippy::too_many_arguments)]
    fn text(&mut self, fonts: &Fonts, first: &FontRef<'static>, size: f32, x: f32, baseline: f32, ink: u8, s: &str) {
        let mut pen = x;
        for c in s.chars() {
            let font = fonts.of(first, c);
            let id = font.glyph_id(c);
            if let Some(o) = font.outline_glyph(id.with_scale_and_position(size, point(pen, baseline))) {
                let b = o.px_bounds();
                o.draw(|gx, gy, v| self.put(b.min.x as i64 + i64::from(gx), b.min.y as i64 + i64::from(gy), ink, v));
            }
            pen += font.as_scaled(PxScale::from(size)).h_advance(id);
        }
    }
}

fn width(fonts: &Fonts, first: &FontRef<'static>, size: f32, s: &str) -> f32 {
    s.chars().map(|c| { let f = fonts.of(first, c); f.as_scaled(PxScale::from(size)).h_advance(f.glyph_id(c)) }).sum()
}

/// Breaks `s` into lines no wider than `max`; a word wider than a line is cut between letters.
fn wrap(fonts: &Fonts, font: &FontRef<'static>, size: f32, max: f32, s: &str) -> Vec<String> {
    let mut lines: Vec<String> = Vec::new();
    let mut line = String::new();
    for word in s.split_whitespace() {
        let next = if line.is_empty() { word.to_string() } else { format!("{line} {word}") };
        if width(fonts, font, size, &next) <= max { line = next; continue; }
        if !line.is_empty() { lines.push(std::mem::take(&mut line)); }
        for c in word.chars() {
            line.push(c);
            if width(fonts, font, size, &line) > max {
                line.pop();
                lines.push(std::mem::take(&mut line));
                line.push(c);
            }
        }
    }
    if !line.is_empty() { lines.push(line); }
    lines
}

/// The first `n` lines, the last one ending in an ellipsis when text was left out.
fn clamp(fonts: &Fonts, font: &FontRef<'static>, size: f32, max: f32, mut lines: Vec<String>, n: usize) -> Vec<String> {
    if lines.len() <= n { return lines; }
    lines.truncate(n);
    if let Some(last) = lines.last_mut() {
        while !last.is_empty() && width(fonts, font, size, &format!("{last}…")) > max { last.pop(); }
        *last = format!("{}…", last.trim_end_matches([' ', ',', '.', ';', ':']));
    }
    lines
}

fn hash(s: &str) -> u64 {
    s.bytes().fold(0xcbf2_9ce4_8422_2325, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3))
}

/// The characters of the card the fonts cannot draw; a card with one would show an empty box.
pub fn undrawable(fonts: &Fonts, card: &Card) -> Vec<char> {
    let missing = |f: &FontRef<'static>, s: &str| s.chars().filter(|c| !c.is_whitespace() && fonts.of(f, *c).glyph_id(*c).0 == 0).collect::<Vec<_>>();
    let mut out = missing(&fonts.bold, &card.title);
    for s in [&card.kicker, &card.text, &card.foot] { out.extend(missing(&fonts.regular, s)); }
    out
}

/// The card's pixels as palette indices, row by row.
pub fn draw(fonts: &Fonts, card: &Card) -> Vec<u8> {
    let mut c = Canvas(vec![0; WIDTH * HEIGHT]);
    // the mark: bars whose heights and colours come from the key, as the site's logo is bars
    let mut h = hash(&card.key);
    for i in 0..9_i64 {
        h = (h ^ (h >> 29)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        let tall = 90 + (h >> 40) as i64 % 350;
        let ink = 2 + ((h >> 20) % 4) as u8;
        c.rect(840 + i * 34, 530 - tall, 22, tall, ink, 0.95);
        c.rect(840 + i * 34, 530 - tall - 22, 22, 12, 6, if h.is_multiple_of(3) { 0.95 } else { 0.0 });
    }
    c.rect(0, 0, WIDTH as i64, 8, ACCENT, 1.0);
    c.text(fonts, &fonts.regular, 30.0, 64.0, 92.0, ACCENT, &card.kicker);
    let max = 730.0;
    let (mut size, mut lines) = (76.0, Vec::new());
    for s in [76.0, 66.0, 56.0, 48.0] {
        size = s;
        lines = wrap(fonts, &fonts.bold, s, max, &card.title);
        if lines.len() <= 3 { break; }
    }
    let lines = clamp(fonts, &fonts.bold, size, max, lines, 3);
    let mut y = 108.0;
    for l in &lines { y += size * 1.12; c.text(fonts, &fonts.bold, size, 64.0, y, WHITE, l); }
    y += 24.0;
    let room = (((540.0 - y) / 42.0).floor().max(1.0)) as usize;
    for l in clamp(fonts, &fonts.regular, 31.0, max, wrap(fonts, &fonts.regular, 31.0, max, &card.text), room.min(5)) {
        y += 42.0;
        c.text(fonts, &fonts.regular, 31.0, 64.0, y, GREY, &l);
    }
    c.text(fonts, &fonts.bold, 30.0, 64.0, 594.0, WHITE, "algoglyph");
    let w = width(fonts, &fonts.regular, 26.0, &card.foot);
    c.text(fonts, &fonts.regular, 26.0, WIDTH as f32 - 64.0 - w, 594.0, GREY, &card.foot);
    c.0
}

/// The card as a PNG file.
pub fn png(fonts: &Fonts, card: &Card) -> Result<Vec<u8>, png::EncodingError> {
    let mut palette = Vec::new();
    for ink in INKS {
        for l in 0..LEVELS {
            let t = f32::from(l) / f32::from(LEVELS - 1);
            for k in 0..3 { palette.push((f32::from(GROUND[k]) + (f32::from(ink[k]) - f32::from(GROUND[k])) * t).round() as u8); }
        }
    }
    let mut out = Vec::new();
    let mut e = png::Encoder::new(&mut out, WIDTH as u32, HEIGHT as u32);
    e.set_color(png::ColorType::Indexed);
    e.set_depth(png::BitDepth::Eight);
    e.set_palette(palette);
    e.set_compression(png::Compression::Balanced);
    e.set_filter(png::Filter::NoFilter);
    let mut w = e.write_header()?;
    w.write_image_data(&draw(fonts, card))?;
    w.finish()?;
    Ok(out)
}

/// Reads one card per line of `input` as JSON and writes each PNG under `out`; how many were drawn.
///
/// # Errors
/// Every line that is no card or leaves the folder, and every card that cannot be drawn or written.
pub fn draw_all(input: impl BufRead, out: &Path) -> Result<usize, String> {
    let mut cards: Vec<Card> = Vec::new();
    for (i, l) in input.lines().enumerate() {
        let l = l.map_err(|e| e.to_string())?;
        if l.trim().is_empty() { continue; }
        let c: Card = serde_json::from_str(&l).map_err(|e| format!("line {}: {e}", i + 1))?;
        if Path::new(&c.path).components().any(|p| !matches!(p, Component::Normal(_))) { return Err(format!("line {}: {} leaves the output folder", i + 1, c.path)); }
        cards.push(c);
    }
    let n = thread::available_parallelism().map_or(2, |n| n.get()).min(8);
    let part = cards.len().div_ceil(n).max(1);
    let errors: Vec<String> = thread::scope(|s| {
        let jobs: Vec<_> = cards.chunks(part).map(|chunk| s.spawn(move || {
            let fonts = Fonts::default();
            chunk.iter().filter_map(|c| {
                let bad = undrawable(&fonts, c);
                if !bad.is_empty() { return Some(format!("{}: the font has no {bad:?}", c.path)); }
                let file = out.join(&c.path);
                let write = || -> Result<(), String> {
                    if let Some(d) = file.parent() { fs::create_dir_all(d).map_err(|e| e.to_string())?; }
                    fs::write(&file, png(&fonts, c).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
                };
                write().err().map(|e| format!("{}: {e}", c.path))
            }).collect::<Vec<_>>()
        })).collect();
        jobs.into_iter().flat_map(|j| j.join().unwrap_or_else(|_| vec!["a drawing thread stopped".into()])).collect()
    });
    if errors.is_empty() { Ok(cards.len()) } else { Err(errors.join("\n")) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn card(key: &str, title: &str, text: &str) -> Card {
        Card { path: "x.png".into(), key: key.into(), kicker: "tabule · řazení".into(), title: title.into(), text: text.into(), foot: "korczis.github.io/algoglyph".into() }
    }

    #[test]
    fn a_card_is_a_1200_by_630_png_and_the_same_each_time() {
        let f = Fonts::default();
        let c = card("quicksort", "Quicksort", "Příliš žluťoučký kůň úpěl ďábelské ódy.");
        let a = png(&f, &c).unwrap();
        assert_eq!(a, png(&f, &c).unwrap());
        assert_eq!(&a[..8], b"\x89PNG\r\n\x1a\n");
        assert_eq!((&a[16..20], &a[20..24]), (&1200_u32.to_be_bytes()[..], &630_u32.to_be_bytes()[..]));
        assert!(a.len() < 60_000, "{} bytes", a.len());
    }

    #[test]
    fn two_keys_make_two_pictures() {
        let f = Fonts::default();
        assert_ne!(draw(&f, &card("a", "Same", "Same.")), draw(&f, &card("b", "Same", "Same.")));
    }

    #[test]
    fn czech_greek_and_formulas_can_be_drawn_and_a_missing_letter_is_named() {
        let f = Fonts::default();
        assert!(undrawable(&f, &card("a", "Řazení ⌊lg n⌋ ≤ θ ∈ ȳ", "Čebyšev, O(n²), α → β, xᵢ, Aᵀ, ⟨u⟩ ∥ ✓ „uvozovky“")).is_empty());
        assert_eq!(undrawable(&f, &card("a", "漢", "ok")), vec!['漢']);
    }

    #[test]
    fn long_text_is_wrapped_cut_with_an_ellipsis_and_never_leaves_its_column() {
        let f = Fonts::default();
        let long = "slovo ".repeat(200) + &"x".repeat(300);
        let lines = wrap(&f, &f.regular, 31.0, 730.0, &long);
        assert!(lines.iter().all(|l| width(&f, &f.regular, 31.0, l) <= 730.0));
        let cut = clamp(&f, &f.regular, 31.0, 730.0, lines, 3);
        assert_eq!(cut.len(), 3);
        assert!(cut[2].ends_with('…') && width(&f, &f.regular, 31.0, &cut[2]) <= 731.0);
        assert_eq!(draw(&f, &card("a", &long, &long)).len(), WIDTH * HEIGHT);
    }

    #[test]
    fn every_line_becomes_a_file_and_every_bad_line_is_named() {
        let out = std::env::temp_dir().join(format!("algoglyph-cards-{}", std::process::id()));
        let line = |path: &str, title: &str| format!(r#"{{"path":"{path}","key":"k","kicker":"k","title":"{title}","text":"t","foot":"f"}}"#);
        let ok = format!("{}\n\n{}\n", line("en/a.png", "A"), line("cs/a.png", "Á"));
        assert_eq!(draw_all(ok.as_bytes(), &out), Ok(2));
        assert!(out.join("en/a.png").is_file() && out.join("cs/a.png").is_file());
        assert_eq!(draw_all("".as_bytes(), &out), Ok(0));
        assert!(draw_all("{".as_bytes(), &out).unwrap_err().starts_with("line 1:"));
        assert!(draw_all(line("../a.png", "A").as_bytes(), &out).unwrap_err().contains("leaves the output folder"));
        assert!(draw_all(line("b.png", "漢").as_bytes(), &out).unwrap_err().contains("the font has no"));
        // a file where a folder is needed
        assert!(draw_all(line("en/a.png/b.png", "A").as_bytes(), &out).unwrap_err().starts_with("en/a.png/b.png:"));
        fs::remove_dir_all(&out).unwrap();
    }
}
