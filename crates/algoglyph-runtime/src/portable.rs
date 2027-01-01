//! The mathematics a script may use, with the same digits on every machine.
//!
//! Rhai takes the sine, the logarithm, the power and their like from the system, and a system's
//! own library rounds the last digit its own way: the native server and the page then answered one
//! request with two texts. Here every one of them comes from the `libm` crate, compiled into the
//! native binary and into the wasm module alike. The four operations and the square root need
//! nothing: IEEE 754 fixes their every digit.
use rhai::{Engine, EvalAltResult, LexError, Position, Token, TokenizerControlBlock};
use std::cell::RefCell;
use std::rc::Rc;

/// Rhai's own precedence of `**`.
const POWER: u8 = 190;

/// What `**` is called once it is read: nothing a script could write, or define a function by.
///
/// Under its own name the optimizer would write `x = x ** y` as `x **= y`, which Rhai computes with
/// the system's power. The optimizer has to stay on: it keeps a constant that a closure reads from
/// being shared, and without that `c.list.all(|v| v < c.top)` ends in a data race.
const READ_AS: &str = "(**)";

/// Gives `engine` the functions, over the ones its packages brought, and the operator `**`.
///
/// Rhai computes `**` of two numbers itself, before it looks for a registered function. So the
/// built-in operator is switched off and one of the same name and precedence takes its place.
/// Two ways back to the built-in one are closed as well: `x **= y` does not compile, and the
/// optimizer does not write `x = x ** y` that way, because it meets the operator as [`READ_AS`].
///
/// Rhai lets no registered operator bind to the right, so `a ** b ** c` would quietly mean
/// `(a ** b) ** c`. It does not compile either; brackets say which power comes first.
///
/// One difference to Rhai's own operator is left: in `x ** { x = 3; 2 }` the right side runs first,
/// as it does in a call of a function.
///
/// ```
/// let mut engine = rhai::Engine::new();
/// algoglyph_runtime::portable::register(&mut engine);
/// assert_eq!(engine.eval::<f64>("2.0 * 3.0 ** 2").unwrap(), 18.0);
/// assert_eq!(engine.eval::<i64>("2 ** 10").unwrap(), 1024);
/// ```
pub fn register(engine: &mut Engine) {
    for (name, f) in ONE {
        engine.register_fn(*name, *f);
    }
    engine.register_fn("atan", libm::atan2);
    engine.register_fn("hypot", libm::hypot);
    engine.register_fn("log", |x: f64, base: f64| libm::log(x) / libm::log(base));
    engine.disable_symbol("**=");
    engine.disable_symbol("**");
    for name in ["**", READ_AS] {
        engine.register_custom_operator(name, POWER).expect("a disabled operator or a free name");
    }
    engine.register_fn(READ_AS, whole_power);
    engine.register_fn(READ_AS, libm::pow);
    engine.register_fn(READ_AS, |x: f64, n: i64| libm::pow(x, n as f64));
    engine.register_fn(READ_AS, |n: i64, y: f64| libm::pow(n as f64, y));
    let open = RefCell::new(Powers::default());
    #[allow(deprecated)] // Rhai's word for an interface that may change; its version is pinned
    engine.on_parse_token(move |token, _, reader| open.borrow_mut().read(token, &reader.tokenizer_control));
}

/// Where a script being read stands: for every bracket still open, and for the script itself,
/// whether the operand to the right of a `**` goes on.
///
/// What does not surely end the operand leaves it open. A power that is then refused wants a pair
/// of brackets; one that was let through would quietly be another number.
#[derive(Default)]
struct Powers {
    exponent: Vec<bool>,
    /// Whether the token before was a `}`: the end of a statement, unless the next one goes on with it.
    after_block: bool,
    /// The reader of this script. Held, so that the next script's is never taken for it.
    reader: Option<Rc<RefCell<TokenizerControlBlock>>>,
}

impl Powers {
    /// Hands the token on: a `**` as [`READ_AS`], or as an error where it follows another one's exponent.
    fn read(&mut self, token: Token, reader: &Rc<RefCell<TokenizerControlBlock>>) -> Token {
        // an engine reads one script after another, the one before perhaps only up to its error
        if !self.reader.as_ref().is_some_and(|r| Rc::ptr_eq(r, reader)) {
            *self = Powers { exponent: vec![false], after_block: false, reader: Some(reader.clone()) };
        }
        if matches!(token, Token::Comment(..)) {
            return token;
        }
        let after_block = std::mem::replace(&mut self.after_block, token == Token::RightBrace);
        let opens = matches!(token, Token::LeftParen | Token::LeftBracket | Token::LeftBrace | Token::MapStart | Token::QuestionBracket);
        let closes = matches!(token, Token::RightParen | Token::RightBracket | Token::RightBrace);
        if closes && self.exponent.len() > 1 {
            self.exponent.pop();
        }
        let here = self.exponent.last_mut().expect("the script's own level is never closed");
        if matches!(&token, Token::Custom(name) if name.as_str() == "**") {
            if std::mem::replace(here, true) {
                let why = "a ** b ** c needs brackets: (a ** b) ** c or a ** (b ** c)";
                return Token::LexError(LexError::ImproperSymbol("**".into(), why.into()).into());
            }
            return Token::Custom(Box::new(READ_AS.into()));
        }
        let looser = token.precedence().is_some_and(|p| p.get() < POWER);
        let next = matches!(token, Token::SemiColon | Token::Comma | Token::Colon | Token::DoubleArrow | Token::Equals);
        // `if x ** 2 > y ** 2 { .. } z ** 2`: a block ended the statement, unless its value is used
        let goes_on = closes
            || matches!(token, Token::Else | Token::Period | Token::Elvis | Token::LeftBracket)
            || matches!(token, Token::QuestionBracket | Token::LeftShift | Token::RightShift);
        if looser || next || after_block && !goes_on {
            *here = false;
        }
        if opens {
            self.exponent.push(false);
        }
        token
    }
}

/// The power of two whole numbers, exact, and refused where Rhai refuses it and in its words.
fn whole_power(x: i64, n: i64) -> Result<i64, Box<EvalAltResult>> {
    let refused = |why: &str| Box::new(EvalAltResult::ErrorArithmetic(format!("{why}: {x} ** {n}"), Position::NONE));
    if n < 0 {
        return Err(refused("Integer raised to a negative power"));
    }
    u32::try_from(n).ok().and_then(|n| x.checked_pow(n)).ok_or_else(|| refused("Exponential overflow"))
}

/// The functions of one number, by the names Rhai gives them; `log` of one number is to base 10.
const ONE: &[(&str, fn(f64) -> f64)] = &[
    ("sin", libm::sin),
    ("cos", libm::cos),
    ("tan", libm::tan),
    ("asin", libm::asin),
    ("acos", libm::acos),
    ("atan", libm::atan),
    ("sinh", libm::sinh),
    ("cosh", libm::cosh),
    ("tanh", libm::tanh),
    ("asinh", libm::asinh),
    ("acosh", libm::acosh),
    ("atanh", libm::atanh),
    ("exp", libm::exp),
    ("ln", libm::log),
    ("log", libm::log10),
];

#[cfg(test)]
mod tests {
    use super::*;

    /// Every engine a script meets: a package's, the workflows' and a bare one.
    fn engines() -> Vec<Engine> {
        let mut bare = Engine::new();
        register(&mut bare);
        vec![crate::script::engine(), crate::rhai_host::engine(std::sync::Arc::new(crate::Registry::empty())), bare]
    }

    fn bits(engine: &Engine, script: &str) -> u64 {
        engine.eval::<f64>(script).unwrap_or_else(|e| panic!("{script}: {e}")).to_bits()
    }

    #[test]
    fn every_function_is_the_crates_to_the_last_bit() {
        for engine in engines() {
            for (name, f) in ONE {
                for i in 1..2000 {
                    // acosh wants a number from 1 up, asin, acos and atanh one within 1
                    let x = if *name == "acosh" { 1.0 + f64::from(i) / 7.0 } else { f64::from(i) / 2001.0 };
                    assert_eq!(bits(&engine, &format!("({x:?}).{name}()")), f(x).to_bits(), "{name}({x})");
                }
            }
            for i in 1..200 {
                let (x, y) = (f64::from(i) / 7.0, f64::from(200 - i) / 13.0);
                assert_eq!(bits(&engine, &format!("atan({x:?}, {y:?})")), libm::atan2(x, y).to_bits());
                assert_eq!(bits(&engine, &format!("hypot({x:?}, {y:?})")), libm::hypot(x, y).to_bits());
                assert_eq!(bits(&engine, &format!("({x:?}).log({y:?})")), (libm::log(x) / libm::log(y)).to_bits());
                assert_eq!(bits(&engine, &format!("{x:?} ** {y:?}")), libm::pow(x, y).to_bits());
                assert_eq!(bits(&engine, &format!("{x:?} ** {i}")), libm::pow(x, f64::from(i)).to_bits());
                assert_eq!(bits(&engine, &format!("{i} ** {y:?}")), libm::pow(f64::from(i), y).to_bits());
            }
        }
    }

    #[test]
    fn a_name_of_the_functions_that_rhai_adds_is_not_missed() {
        // every function of numbers in Rhai's mathematics, but the ones IEEE 754 fixes
        let fixed = ["to_radians", "to_degrees", "sqrt", "floor", "ceiling", "round", "int", "fraction"];
        let engine = Engine::new();
        for name in ["sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh", "asinh", "acosh", "atanh", "exp", "ln", "log"] {
            assert!(ONE.iter().any(|(n, _)| *n == name), "{name}");
            assert!(engine.eval::<f64>(&format!("(0.5).{name}()")).is_ok(), "{name}");
        }
        assert!(fixed.iter().all(|f| !ONE.iter().any(|(n, _)| n == f)));
    }

    #[test]
    fn whole_numbers_have_rhais_own_powers_and_refusals() {
        let own = Engine::new();
        for engine in engines() {
            for script in ["3 * 2 ** 4", "(-3) ** 3", "0 ** 0", "2 ** 62", "2 ** 63", "2 ** 64", "1 ** 4294967296", "2 ** -1", "(-2) ** 63"] {
                let answer = |e: &Engine| e.eval::<i64>(script).map_err(|e| e.to_string().split(" (line").next().unwrap().to_string());
                assert_eq!(answer(&engine), answer(&own), "{script}");
            }
        }
    }

    #[test]
    fn no_way_leads_back_to_the_systems_power() {
        for engine in engines() {
            for i in 1..400 {
                let (x, y) = (f64::from(i) / 7.0, f64::from(400 - i) / 113.0);
                let want = libm::pow(x, y).to_bits();
                assert_eq!(bits(&engine, &format!("let x = {x:?}; x = x ** {y:?}; x")), want, "{x} {y}");
                assert_eq!(bits(&engine, &format!("let x = [{x:?}]; x[0] = x[0] ** {y:?}; x[0]")), want, "{x} {y}");
            }
            assert!(engine.compile("let x = 2.0; x **= 0.5;").is_err());
        }
    }

    #[test]
    fn a_closure_reads_the_constant_it_is_called_on() {
        // each of these runs on Rhai's own engine, and has to run on ours
        let own = Engine::new();
        let scripts = [
            "const C = #{ list: [1, 2, 3], top: 4 }; C.list.all(|v| v < C.top)",
            "const C = #{ list: [1, 2, 3], top: 2 }; C.list.filter(|v| v ** 2 < C.top ** 2).len() == 1",
            "c.list.all(|v| v < c.top)",
        ];
        for engine in engines().iter().chain([&own]) {
            for script in scripts {
                let mut scope = rhai::Scope::new();
                let c: rhai::Map = engine.eval("#{ list: [1, 2, 3], top: 4 }").unwrap();
                scope.push_constant("c", c);
                let ast = engine.compile_with_scope(&scope, script).unwrap();
                assert!(engine.eval_ast_with_scope::<bool>(&mut scope, &ast).unwrap(), "{script}");
            }
        }
    }

    #[test]
    fn no_script_takes_the_operators_place() {
        for engine in engines() {
            for name in ["to_the_power", "power", "pow"] {
                assert_eq!(engine.eval::<i64>(&format!("fn {name}(a, b) {{ a - b }} 2 ** 3")).unwrap(), 8);
            }
            assert!(engine.compile("fn (**)(a, b) { a - b }").is_err());
            assert!(engine.compile("(**)(2, 3)").is_err());
            let refused = engine.eval::<i64>("\"a\" ** 2").unwrap_err().to_string();
            assert!(refused.contains("**"), "{refused}");
        }
    }

    #[test]
    fn a_power_after_a_block_is_a_new_statement() {
        let own = Engine::new();
        for engine in engines() {
            for script in [
                "let x = 3; if 1 < x ** 2 { x += 1; } x ** 2",
                "let x = 3; for i in 0..2 ** 3 { } x ** 2",
                "let x = 3; while x < 2 ** 3 { x += 1; } x ** 2",
                "let x = 3; if x > 2 ** 1 { x = 4 } else { x = 5 } x ** 2",
                "let x = 3; switch x ** 2 { 9 => { x = 2 } _ => { x = 1 } } x ** 3",
                "let x = 3; switch 2 { 1 => x ** 2, 2 => x ** 3, _ => 0 }",
                "fn f(x) { x ** 2 } f(2) ** 2",
                "let x = 3; if 1 < x ** 2 { } (x) ** 2",
                "let x = 3; if 1 < x ** 2 { } /* a remark */ x ** 2",
            ] {
                assert_eq!(engine.eval::<i64>(script).expect(script), own.eval::<i64>(script).unwrap(), "{script}");
            }
        }
    }

    #[test]
    fn a_power_of_a_power_says_which_comes_first() {
        for engine in engines() {
            for script in ["2 ** 3 ** 2", "2.0 ** -x ** 2.0", "a ** b.c[1 + 2] ** d", "f(1 ** 2 ** 3)", "2 ** (3) ** 2", "`${2 ** 3 ** 2}`",
                // an operand of more than one word, and an operator that binds tighter
                "2 ** f() ** 2", "fn f() { 2 ** this ** 2 }", "2 ** g.call(3) ** 2", "2 ** eval(\"3\") ** 2", "2 ** a?.b ** 2",
                "2 ** 3 << 1 ** 2", "2 ** if c { 3 } else { 3 } ** 2", "2 ** switch c { _ => 3 } ** 2", "2 ** #{ a: 3 }.a ** 2"] {
                let refused = engine.compile(script).expect_err(script).to_string();
                assert!(refused.contains("needs brackets"), "{script}: {refused}");
            }
            // a script refused half way, or ending in a power, leaves nothing behind for the next
            assert_eq!(engine.eval::<i64>("2 ** 3").unwrap(), 8);
            assert_eq!(engine.eval::<i64>("          2 ** 3").unwrap(), 8);
            assert_eq!(engine.eval::<i64>("(2 ** 3) ** 2").unwrap(), 64);
            assert_eq!(engine.eval::<i64>("2 ** (3 ** 2)").unwrap(), 512);
            assert_eq!(engine.eval::<i64>("2 ** 3 * 2 ** 2 + [2 ** 1, 2 ** 2][1] ** 2").unwrap(), 48);
            assert_eq!(engine.eval::<i64>("let a = #{ b: 2 ** 2 }; let c = a.b ** 2; if c == 2 ** 4 { c ** 1 } else { 0 }").unwrap(), 16);
        }
    }

    #[test]
    fn the_operator_keeps_its_place_among_the_others() {
        for engine in engines() {
            let value = |s: &str| engine.eval::<f64>(s).unwrap();
            assert_eq!(value("2.0 * 3.0 ** 2 + 1.0"), 19.0);
            assert_eq!(value("(1.0 + 1.0) ** 3 / 4.0"), 2.0);
            assert_eq!(value("let x = 3.0; x ** (1 + 1) - 1.0"), 8.0);
            assert_eq!(value("2.0 ** -1"), 0.5);
        }
    }
}
