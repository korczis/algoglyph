//! The Rhai formatter and analyser: one implementation behind `algoglyph fmt`, the lab's `analyse`
//! request and, through it, every Rhai editor of the site (ADR 0040).
//!
//! The formatter changes white space at the edges of lines and nothing else: indentation follows
//! the brackets, blank lines come one at a time, the file ends with one newline. A line that
//! starts inside a string or a block comment is copied as it is, and one that a `"…"` string leaves
//! open keeps its place, because Rhai drops the next line's white space up to the column of the quote.
//! The tests check that the program does not change, on every script here and on made ones.
//! `proofs/rhai-format.lean` proves of a model without strings that no other character changes.
use rhai::Engine;
use serde::Serialize;

const INDENT: &str = "    ";

#[derive(Clone, Copy, PartialEq)]
enum Mode {
    /// `"…"`
    Text,
    /// `` `…` ``
    Tick,
    /// `${…}` inside a backtick string, with its own open braces
    Interpolation(usize),
    /// `/* … */`, nested
    Comment(usize),
    /// `#"…"#` with this many `#`
    Raw(usize),
}

/// What the lines read so far leave open.
#[derive(Default)]
struct Reader {
    modes: Vec<Mode>,
    /// The indentation of the line each open bracket is on.
    open: Vec<usize>,
    /// The last character of code, comments and white space aside.
    last: Option<char>,
}

impl Reader {
    /// Reads one line whose brackets belong to an indentation of `indent` (`{` to `block`).
    fn line(&mut self, line: &str, indent: usize, block: usize) {
        let c: Vec<char> = line.chars().collect();
        let at = |i: usize| c.get(i).copied();
        let mut i = 0;
        while i < c.len() {
            let ch = c[i];
            match self.modes.last().copied() {
                Some(Mode::Text) => {
                    if ch == '\\' {
                        i += 1;
                    } else if ch == '"' {
                        self.modes.pop();
                    }
                }
                Some(Mode::Tick) => {
                    if ch == '\\' {
                        i += 1;
                    } else if ch == '`' {
                        self.modes.pop();
                    } else if ch == '$' && at(i + 1) == Some('{') {
                        self.modes.push(Mode::Interpolation(0));
                        i += 1;
                    }
                }
                Some(Mode::Comment(n)) => {
                    if ch == '/' && at(i + 1) == Some('*') {
                        self.replace(Mode::Comment(n + 1));
                        i += 1;
                    } else if ch == '*' && at(i + 1) == Some('/') {
                        self.modes.pop();
                        if n > 1 {
                            self.modes.push(Mode::Comment(n - 1));
                        }
                        i += 1;
                    }
                }
                Some(Mode::Raw(n)) => {
                    if ch == '"' && (1..=n).all(|k| at(i + k) == Some('#')) {
                        self.modes.pop();
                        i += n;
                    }
                }
                code => {
                    if ch == '/' && at(i + 1) == Some('/') {
                        return;
                    }
                    if ch == '/' && at(i + 1) == Some('*') {
                        self.modes.push(Mode::Comment(1));
                        i += 2;
                        continue;
                    }
                    if ch.is_whitespace() {
                        i += 1;
                        continue;
                    }
                    self.last = Some(ch);
                    match ch {
                        '"' => self.modes.push(Mode::Text),
                        '`' => self.modes.push(Mode::Tick),
                        '\'' => {
                            // a character: 'x', '\n', '\''
                            i += if at(i + 1) == Some('\\') { 3 } else { 2 };
                            while i < c.len() && c[i] != '\'' {
                                i += 1;
                            }
                        }
                        '#' => {
                            let n = c[i..].iter().take_while(|x| **x == '#').count();
                            if at(i + n) == Some('"') {
                                self.modes.push(Mode::Raw(n));
                                i += n;
                            }
                        }
                        '{' | '(' | '[' => match code {
                            Some(Mode::Interpolation(n)) => {
                                if ch == '{' {
                                    self.replace(Mode::Interpolation(n + 1));
                                }
                            }
                            _ => self.open.push(if ch == '{' { block } else { indent }),
                        },
                        '}' | ')' | ']' => match code {
                            Some(Mode::Interpolation(0)) if ch == '}' => {
                                self.modes.pop();
                            }
                            Some(Mode::Interpolation(n)) => {
                                if ch == '}' {
                                    self.replace(Mode::Interpolation(n - 1));
                                }
                            }
                            _ => {
                                self.open.pop();
                            }
                        },
                        _ => {}
                    }
                }
            }
            i += 1;
        }
    }

    fn replace(&mut self, m: Mode) {
        *self.modes.last_mut().expect("inside a mode") = m;
    }

    /// The indentation of `line`, and the one its `{` belongs to.
    fn indent(&self, line: &str) -> (usize, usize) {
        let closers = line.chars().take_while(|c| "})]".contains(*c)).count();
        if closers > 0 {
            let i = self.open.len().checked_sub(closers).and_then(|k| self.open.get(k)).copied().unwrap_or(0);
            return (i, i);
        }
        let base = self.open.last().map_or(0, |i| i + 1);
        let Some(last) = self.last else { return (base, base) };
        if line.starts_with("//") || line.starts_with("/*") {
            return (base, base);
        }
        let first = line.chars().next().unwrap_or(' ');
        let chained = line.starts_with('.') || line.starts_with("?.");
        if chained && !",([{;".contains(last) || "+-*/%&|^<>=?".contains(first) && !",([{;}".contains(last) {
            return (base + 1, base);
        }
        if "+-*/%&^<>=?".contains(last) {
            return (base + 1, base + 1);
        }
        (base, base)
    }
}

/// `source` with its lines indented by their brackets. Formatting twice is formatting once.
pub fn format(source: &str) -> String {
    let mut out = String::with_capacity(source.len());
    let mut r = Reader::default();
    let mut blank = false;
    let mut lines = source.split('\n').peekable();
    while let Some(line) = lines.next() {
        let inside = !r.modes.is_empty();
        let text = if inside { line } else { line.trim_start() };
        if !inside && text.trim_end().is_empty() {
            blank = !out.is_empty();
            continue;
        }
        if blank {
            out.push('\n');
            blank = false;
        }
        let (indent, block) = if inside { (0, 0) } else { r.indent(text) };
        r.line(text, indent, block);
        if !inside && r.modes.contains(&Mode::Text) {
            out.push_str(&line[..line.len() - text.len()]);
        } else {
            for _ in 0..indent {
                out.push_str(INDENT);
            }
        }
        // white space before an open string's line break belongs to the string, a carriage return too
        out.push_str(if r.modes.is_empty() { text.trim_end() } else { text });
        // a file that ends inside a comment ends as it did
        if r.modes.is_empty() || lines.peek().is_some() {
            out.push('\n');
        }
    }
    out
}

/// Where a script stops compiling, counted from one.
#[derive(Debug, Serialize, PartialEq)]
pub struct Fault {
    pub line: usize,
    pub column: usize,
    pub message: String,
}

/// A function the script defines, with the comment above it.
#[derive(Debug, Serialize, PartialEq)]
pub struct Function {
    pub name: String,
    pub params: Vec<String>,
    pub line: usize,
    pub doc: String,
}

/// What an editor shows about a script: its first error, its functions, and its formatted text,
/// which is absent while the script does not compile.
#[derive(Debug, Serialize)]
pub struct Analysis {
    pub fault: Option<Fault>,
    pub functions: Vec<Function>,
    pub formatted: Option<String>,
}

pub fn analyse(engine: &Engine, source: &str) -> Analysis {
    let fault = engine.compile(source).err().map(|e| {
        let end = source.split('\n').count();
        Fault { line: e.position().line().unwrap_or(end), column: e.position().position().unwrap_or(1), message: e.err_type().to_string() }
    });
    let formatted = fault.is_none().then(|| format(source));
    Analysis { fault, functions: functions(source), formatted }
}

fn functions(source: &str) -> Vec<Function> {
    let mut out = Vec::new();
    let mut doc: Vec<&str> = Vec::new();
    let mut r = Reader::default();
    for (n, line) in source.split('\n').enumerate() {
        let outside = r.modes.is_empty();
        r.line(line, 0, 0);
        let text = line.trim();
        if !outside {
            continue;
        }
        if text.starts_with("//") && !text.starts_with("//!") {
            doc.push(text.trim_start_matches('/').trim());
            continue;
        }
        let head = text.strip_prefix("private ").unwrap_or(text).strip_prefix("fn ");
        if let Some((name, rest)) = head.and_then(|h| h.split_once('(')) {
            let params = rest.split(')').next().unwrap_or("");
            out.push(Function {
                name: name.trim().into(),
                params: params.split(',').map(str::trim).filter(|p| !p.is_empty()).map(Into::into).collect(),
                line: n + 1,
                doc: doc.join(" "),
            });
        }
        doc.clear();
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn is(source: &str, want: &str) {
        assert_eq!(format(source), want);
        assert_eq!(format(want), want, "formatting twice is formatting once");
    }

    #[test]
    fn brackets_give_the_indentation_and_a_closer_lines_up_with_its_line() {
        is("fn f(x) {\nif x {\n1\n} else {\n2\n}\n}", "fn f(x) {\n    if x {\n        1\n    } else {\n        2\n    }\n}\n");
        is("a.push(#{\nx: 1,\n});", "a.push(#{\n    x: 1,\n});\n");
        is("f(|x| {\nx\n}, [\n1,\n]);", "f(|x| {\n    x\n}, [\n    1,\n]);\n");
        is("}\n)", "}\n)\n");
    }

    #[test]
    fn an_expression_over_lines_is_indented_once() {
        is("let a =\n1\n+ 2;\nb", "let a =\n    1\n    + 2;\nb\n");
        is("if a\n&& b {\nc\n}", "if a\n    && b {\n    c\n}\n");
        is("x\n.map(|y| y)\n.len()", "x\n    .map(|y| y)\n    .len()\n");
        is("f(\n|| 1,\n|x| x,\n-1\n)", "f(\n    || 1,\n    |x| x,\n    -1\n)\n");
        is("let a = 1 +\n// why\n2;", "let a = 1 +\n// why\n    2;\n");
    }

    #[test]
    fn strings_and_comments_are_copied() {
        is("let s = `a  \n  {${ #{ x: \"}\" }.x + `}` } \n b`;\n  c", "let s = `a  \n  {${ #{ x: \"}\" }.x + `}` } \n b`;\nc\n");
        is("/* { /* ( */ \n  [ */ a", "/* { /* ( */ \n  [ */ a\n");
        is("let a = [\"{\\\"\", '{', '\\'', #\"{\"\"#, `\\``];\nb // {\nc", "let a = [\"{\\\"\", '{', '\\'', #\"{\"\"#, `\\``];\nb // {\nc\n");
        is("a /* b\n", "a /* b\n");
        is("let a = ##\"x\n \"# {\n\"##;\n b", "let a = ##\"x\n \"# {\n\"##;\nb\n");
        is("`${ if a { (1) } else { 2 } }`;\n b", "`${ if a { (1) } else { 2 } }`;\nb\n");
    }

    /// Formats `source` and expects the same value of it, before and after, and no second change.
    fn same(e: &Engine, source: &str) -> bool {
        let Ok(value) = e.eval::<rhai::Dynamic>(source) else { return false };
        let once = format(source);
        let after = e.eval::<rhai::Dynamic>(&once).unwrap_or_else(|x| panic!("{source:?} became {once:?}: {x}"));
        assert_eq!(after.to_string(), value.to_string(), "{source:?} became {once:?}");
        assert_eq!(format(&once), once, "{source:?}");
        true
    }

    #[test]
    fn a_string_over_lines_keeps_its_value() {
        let e = Engine::new();
        is("{\n  let a = \"x\\\n    y\";\na\n}", "{\n  let a = \"x\\\n    y\";\n    a\n}\n");
        for source in ["  \"a\\\n   b\"", "#\"a\r\r\nb\"#", "{\n\t\"a\\\n\t\t b\\\n  c\"\n}", "  `${ \"a\\\n     b\" }`", "  `a\r\n  b`"] {
            assert!(same(&e, source), "{source:?} runs");
        }
    }

    #[test]
    fn made_scripts_keep_their_value() {
        const PARTS: [&str; 26] = [
            "\"", "\"", "`", "`", "\\\n", "\n", "\n", "\r\n", "\r", " ", "   ", "\t", "a", "1", "+", "{", "}", "(", ")", "${", "#\"", "\"#", "/*", "*/", "//", ";",
        ];
        let e = Engine::new();
        let mut seed = 0x9e37_79b9_7f4a_7c15_u64;
        let mut pick = |n: usize| {
            seed ^= seed << 13;
            seed ^= seed >> 7;
            seed ^= seed << 17;
            (seed >> 33) as usize % n
        };
        let mut ran = 0;
        for _ in 0..60_000 {
            // what a string holds, in a frame that is a program for most of them
            let inner: String = (0..pick(9)).map(|_| PARTS[pick(PARTS.len())]).collect();
            let [open, close] = [["\"", "\""], ["`", "`"], ["#\"", "\"#"], ["/*", "*/1"], ["", ""], ["`${\"", "\"}`"]][pick(6)];
            let gap = ["", "  ", "\n", "\t", " \r\n "][pick(5)];
            ran += usize::from(same(&e, &format!("{gap}{{{gap}let b = 2;{gap}{open}{inner}{close}{gap}}}{gap}")));
        }
        assert!(ran > 5_000, "{ran} of the made scripts run");
    }

    #[test]
    fn blank_lines_come_one_at_a_time_and_none_at_the_ends() {
        is("\n\n a \r\n\n\n b  \n\n", "a\n\nb\n");
        is("", "");
        is(" \n", "");
    }

    #[test]
    fn an_analysis_names_the_error_the_functions_and_their_comments() {
        let e = Engine::new();
        let a = analyse(&e, "//! # T\n\n// Adds.\n// Twice.\nfn add(a, b) { a + b }\n\nprivate fn z() { `\nfn no(\n` }\n");
        assert_eq!(a.fault, None);
        let f = |name: &str, params: &[&str], line, doc: &str| Function { name: name.into(), params: params.iter().map(|p| p.to_string()).collect(), line, doc: doc.into() };
        assert_eq!(a.functions, [f("add", &["a", "b"], 5, "Adds. Twice."), f("z", &[], 7, "")]);
        assert!(a.formatted.is_some());
        let bad = analyse(&e, "let a = 1;\nlet b = ;");
        assert_eq!(bad.fault.as_ref().map(|f| (f.line, f.column)), Some((2, 9)));
        assert!(bad.formatted.is_none());
        assert_eq!(analyse(&e, "fn a() {\n").fault.unwrap().line, 2);
    }
}
