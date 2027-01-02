//! Coverage of the algorithm packages, measured by running them.
//!
//! A package is `algorithms/<id>/algorithm.rhai`. It is run on the requests it ships with: its
//! `example()`, its `meta().examples`, and the cases and refused requests of `cases.json`. Rhai's
//! debugger reports every node evaluated, and a line counts as run when the statement that begins
//! on it was reached.
//!
//! `check(input, output)` answers `true` on a right result, so its refusals run only on a wrong
//! one. [`lies`] plants them: one place of a right result changed at a time. The lines a lie
//! reaches count, and so does the verdict: a check that accepts every lie judges nothing.
use std::cell::RefCell;
use std::collections::BTreeSet;
use std::rc::Rc;
use std::time::{Duration, Instant};

use algoglyph_runtime::script;
use rhai::debugger::DebuggerCommand;
use rhai::{ASTNode, CallFnOptions, Dynamic, Engine, EvalAltResult, Expr, OptimizationLevel, Position, Scope, Stmt, AST};
use serde_json::{json, Value};

/// How long [`search`] looks for requests, and then for lies, in one package.
pub const PATIENCE: Duration = Duration::from_secs(8);
/// Lies planted in one result: enough to reach every kind of field, few enough to stay quick.
pub const MAX_LIES: usize = 160;
/// Right results that are lied about, the smallest first: a refusal needs no large one.
const LIED_ABOUT: usize = 6;
/// Operations one measured run may take. A case that needs more is left out and named: the
/// debugger is called at every node, so a run costs far more than it does in a package's engine.
/// The longest shipped example walks a generator's cycle for 2^20 steps.
pub const MAX_OPERATIONS: u64 = 60_000_000;
/// Operations a lie may take: one can send `check` round a loop that only the bound ends.
const LIE_OPERATIONS: u64 = 5_000_000;

/// What one package's own requests ran.
#[derive(Debug, Default)]
pub struct Coverage {
    /// Lines on which a statement begins.
    pub lines: BTreeSet<usize>,
    /// Those of them that no request reached.
    pub missed: BTreeSet<usize>,
    /// Requests run to a result.
    pub requests: usize,
    /// Requests longer than [`MAX_OPERATIONS`], by name.
    pub too_long: Vec<String>,
    /// Lies planted, and those `check` accepted.
    pub lies: usize,
    pub accepted: usize,
    pub has_check: bool,
    /// Fields of the result about which `check` accepted every lie: it does not judge them.
    pub unjudged: BTreeSet<String>,
    /// Missed lines the package says no request can reach, with its reason for each.
    pub unreachable: Vec<(usize, String)>,
}

impl Coverage {
    pub fn json(&self) -> Value {
        json!({
            "lines": self.lines.len(),
            "covered": self.lines.len() - self.missed.len(),
            "missed": self.missed,
            "requests": self.requests,
            "too_long": self.too_long,
            "lies": self.lies,
            "accepted": self.accepted,
            "has_check": self.has_check,
            "unjudged": self.unjudged,
            "unreachable": self.unreachable.iter().map(|(l, why)| json!({ "line": l, "why": why })).collect::<Vec<_>>(),
        })
    }
}

/// The place of a statement as the debugger reports it: an expression statement is reported as its
/// expression. Blocks and empty statements are not statements a reader would point at.
fn place(node: &ASTNode) -> Option<Position> {
    match node {
        ASTNode::Stmt(Stmt::Noop(..) | Stmt::Block(..)) => None,
        ASTNode::Stmt(Stmt::Expr(e)) => (!matches!(**e, Expr::Stmt(..))).then(|| e.position()),
        ASTNode::Stmt(s) => Some(s.position()),
        _ => None,
    }
}

/// Every place a statement of the script begins at.
fn statements(ast: &AST) -> BTreeSet<(usize, usize)> {
    let mut out = BTreeSet::new();
    ast.walk(&mut |path| {
        if let Some(p) = path.last().and_then(place) {
            if let Some(line) = p.line() {
                out.insert((line, p.position().unwrap_or(0)));
            }
        }
        true
    });
    out
}

type Seen = Rc<RefCell<BTreeSet<(usize, usize)>>>;

/// The packages' own engine, telling `seen` each place it evaluates.
fn watched(seen: &Seen, operations: u64) -> Engine {
    let mut e = script::engine();
    e.set_max_operations(operations);
    // nothing folded away: a statement the optimiser removed could never be seen to run
    e.set_optimization_level(OptimizationLevel::None);
    let seen = Rc::clone(seen);
    let last = RefCell::new((0, 0));
    #[allow(deprecated)] // "volatile", not deprecated: rhai is pinned exactly
    e.register_debugger(
        |_, d| d,
        move |_, _, _, _, pos| {
            if let Some(line) = pos.line() {
                let at = (line, pos.position().unwrap_or(0));
                if last.replace(at) != at {
                    seen.borrow_mut().insert(at);
                }
            }
            Ok(DebuggerCommand::StepInto)
        },
    );
    e
}

/// A step into a value: a field, or an item of a list.
#[derive(Clone)]
enum Step {
    Key(String),
    Item(usize),
}

/// What may stand in one place instead of `v`: values of its own kind that are not it.
fn instead(v: &Value) -> Vec<Value> {
    let mut out = match v {
        Value::Null => vec![json!(1)],
        Value::Bool(b) => vec![json!(!b)],
        Value::Number(n) => match n.as_i64() {
            Some(n) => vec![json!(n.wrapping_add(1)), json!(n.wrapping_sub(1)), json!(0), json!(-7), json!(1_000_003)],
            None => {
                let n = n.as_f64().unwrap_or_default();
                vec![json!(n + 1.0), json!(n - 1.0), json!(n * 1.5), json!(-n), json!(0.0)]
            }
        },
        Value::String(s) => vec![json!(format!("{s}x")), json!("")],
        Value::Array(a) => match a.first() {
            None => vec![],
            Some(first) => vec![
                json!([]),
                json!(a[1..]),
                json!(a[..a.len() - 1]),
                Value::Array(a.iter().chain([first]).cloned().collect()),
                Value::Array(vec![first.clone(); a.len()]),
                Value::Array(a.iter().rev().cloned().collect()),
            ],
        },
        Value::Object(_) => vec![],
    };
    out.retain(|x| x != v);
    out
}

/// `v` with one place changed at a time, the outer places first; of a list, its first, middle and
/// last items. Lazy: a large result is copied only for the lies that are told.
pub fn lies(v: &Value) -> impl Iterator<Item = Value> + '_ {
    let mut level: Vec<(Vec<Step>, &Value)> = vec![(vec![], v)];
    let mut places = Vec::new();
    while !level.is_empty() {
        let mut next = Vec::new();
        for (path, x) in level {
            let into = |s: Step| path.iter().cloned().chain([s]).collect::<Vec<_>>();
            match x {
                Value::Object(m) => next.extend(m.iter().map(|(k, y)| (into(Step::Key(k.clone())), y))),
                Value::Array(a) if !a.is_empty() => {
                    let some = BTreeSet::from([0, a.len() / 2, a.len() - 1]);
                    next.extend(some.into_iter().map(|i| (into(Step::Item(i)), &a[i])));
                }
                _ => {}
            }
            places.push((path, x));
        }
        level = next;
    }
    places.into_iter().flat_map(move |(path, x)| {
        instead(x).into_iter().map(move |y| {
            let mut whole = v.clone();
            let place = path.iter().fold(&mut whole, |at, step| match step {
                Step::Key(k) => &mut at[k.as_str()],
                Step::Item(i) => &mut at[*i],
            });
            *place = y;
            whole
        })
    })
}

/// Why a call gave no value.
#[derive(Debug, PartialEq)]
pub enum Stop {
    /// More than [`MAX_OPERATIONS`].
    TooLong,
    /// The script's own `throw`, its words.
    Refused(String),
    /// Anything else: a missing item, a wrong type.
    Failed(String),
}

fn stop(e: &EvalAltResult) -> Stop {
    match e {
        EvalAltResult::ErrorTooManyOperations(_) => Stop::TooLong,
        EvalAltResult::ErrorRuntime(v, _) => Stop::Refused(v.to_string()),
        EvalAltResult::ErrorInFunctionCall(_, _, inner, _) => stop(inner),
        other => Stop::Failed(other.to_string()),
    }
}

/// A compiled package and what its runs have reached.
struct Package {
    engine: Engine,
    ast: AST,
    seen: Seen,
}

impl Package {
    fn new(source: &str, operations: u64) -> Result<Self, String> {
        let seen = Seen::default();
        let engine = watched(&seen, operations);
        let ast = engine.compile(source).map_err(|e| format!("does not compile: {e}"))?;
        Ok(Package { engine, ast, seen })
    }

    fn has(&self, name: &str, n: usize) -> bool {
        self.ast.iter_functions().any(|f| f.name == name && f.params.len() == n)
    }

    fn call(&self, name: &str, args: &[&Value]) -> Result<Value, Stop> {
        let args: Vec<Dynamic> = args
            .iter()
            .map(|a| rhai::serde::to_dynamic(a).map_err(|e| Stop::Failed(e.to_string())))
            .collect::<Result<_, _>>()?;
        let options = CallFnOptions::new().eval_ast(false);
        self.engine
            .call_fn_with_options::<Dynamic>(options, &mut Scope::new(), &self.ast, name, args)
            .map_err(|e| stop(&e))
            .and_then(|d| rhai::serde::from_dynamic(&d).map_err(|e| Stop::Failed(e.to_string())))
    }
}

/// The requests a package ships with, by name: `example()`, `meta().examples` and its cases.
fn shipped(p: &Package, cases: Option<&Value>) -> Result<Vec<(String, Value)>, String> {
    let mut out = vec![("example()".to_string(), p.call("example", &[]).map_err(|e| format!("example(): {e:?}"))?)];
    if p.has("meta", 0) {
        let meta = p.call("meta", &[]).map_err(|e| format!("meta(): {e:?}"))?;
        out.extend(meta["examples"].as_object().into_iter().flatten().map(|(n, i)| (n.clone(), i.clone())));
    }
    out.extend(listed(cases, "cases").map(|c| (c["id"].as_str().unwrap_or("a case").into(), c["input"].clone())));
    Ok(out)
}

fn listed<'a>(from: Option<&'a Value>, key: &str) -> impl Iterator<Item = &'a Value> {
    from.and_then(|c| c[key].as_array()).into_iter().flatten()
}

/// The first place two values differ, as a JSON pointer, and what `to` holds there. Lists of two
/// lengths differ as a whole.
fn difference(from: &Value, to: &Value, at: &str) -> Option<(String, Value)> {
    match (from, to) {
        _ if from == to => None,
        (Value::Object(a), Value::Object(b)) if a.len() == b.len() => {
            a.iter().find_map(|(k, v)| difference(v, b.get(k)?, &format!("{at}/{k}")))
        }
        (Value::Array(a), Value::Array(b)) if a.len() == b.len() => {
            a.iter().zip(b).enumerate().find_map(|(i, (v, w))| difference(v, w, &format!("{at}/{i}")))
        }
        _ => Some((at.into(), to.clone())),
    }
}

/// The input of an authored request. `repeat` ({ "/edges": 200001 }) fills the list it points at to
/// that length with its own items over again: a bound on a size needs no file of that size.
fn asked(request: &Value) -> Result<Value, String> {
    let mut input = request["input"].clone();
    for (at, n) in request["repeat"].as_object().into_iter().flatten() {
        let list = input.pointer_mut(at).and_then(Value::as_array_mut).filter(|l| !l.is_empty());
        let (Some(list), Some(n)) = (list, n.as_u64()) else {
            return Err(format!("{}: repeat {at} needs a list with an item, and a length", request["id"]));
        };
        *list = list.iter().cycle().take(n as usize).cloned().collect();
    }
    Ok(input)
}

/// The result a lie tells: `output` as written, or the package's own answer with the places
/// `set` names changed, which stays a lie about one thing when the package answers more.
fn told(p: &Package, lie: &Value) -> Result<Value, String> {
    let id = &lie["id"];
    if let Some(output) = lie.get("output") {
        return Ok(output.clone());
    }
    let mut out = p.call("run", &[&lie["input"]]).map_err(|e| format!("run() fails for the lie {id}: {e:?}"))?;
    for (at, v) in lie["set"].as_object().ok_or(format!("the lie {id} has neither output nor set"))? {
        let place = out.pointer_mut(at).ok_or(format!("the lie {id} sets {at}, which the result does not have"))?;
        if place == v {
            return Err(format!("the lie {id} sets {at} to what it is"));
        }
        *place = v.clone();
    }
    Ok(out)
}

/// Measure one package: its source, its `cases.json` and its `tests/requests.json`, when it has
/// them. The last holds what the first two cannot: `requests` ({ id, input }) whose result
/// `check` must accept, or which the script must refuse in the words of `refused` (a long list is written with `repeat`;
/// `schema`, what the tool says when its schema refuses first, is judged by test/refusals.test.ts); `lies`
/// ({ id, input, set } or { id, input, output }), results `check` must not accept; and
/// `unreachable` ({ line, why }), the text of a line no request can reach. One that is reached, or
/// is not in the script, is refused.
pub fn measure(source: &str, cases: Option<&Value>, tests: Option<&Value>) -> Result<Coverage, String> {
    let mut p = Package::new(source, MAX_OPERATIONS)?;
    let mut requests = shipped(&p, cases)?;

    for r in listed(tests, "requests") {
        let (id, input) = (r["id"].as_str().unwrap_or("a request"), asked(r)?);
        match r["refused"].as_str() {
            None => requests.push((id.into(), input)),
            Some(why) => match p.call("run", &[&input]) {
                Err(Stop::Refused(said)) if said == why => {}
                other => return Err(format!("run() on {id}: expected the refusal \"{why}\", got {other:?}")),
            },
        }
    }

    let mut out = Coverage { has_check: p.has("check", 2), ..Coverage::default() };
    let mut answered: Vec<(Value, Value)> = Vec::new();
    for (name, input) in requests {
        match p.call("run", &[&input]) {
            Ok(result) => {
                out.requests += 1;
                if out.has_check {
                    match p.call("check", &[&input, &result]) {
                        Ok(Value::Bool(true)) => {}
                        Err(Stop::TooLong) => out.too_long.push(format!("check of {name}")),
                        other => return Err(format!("check() does not hold on {name}: {other:?}")),
                    }
                }
                answered.push((input, result));
            }
            Err(Stop::TooLong) => out.too_long.push(name),
            Err(e) => return Err(format!("run() fails on {name}: {e:?}")),
        }
    }
    // a refused request belongs to the contract's preconditions; the script may refuse it too
    for r in listed(cases, "refused") {
        let _ = p.call("run", &[&r["input"]]);
    }
    p.engine.set_max_operations(LIE_OPERATIONS);
    if out.has_check {
        answered.sort_by_key(|(i, o)| i.to_string().len() + o.to_string().len());
        let mut refused = BTreeSet::new();
        for (input, result) in answered.iter().take(LIED_ABOUT) {
            for lie in lies(result).take(MAX_LIES) {
                out.lies += 1;
                // a lie may break the check itself (a missing item): refused all the same
                let field = difference(result, &lie, "").and_then(|(at, _)| at.split('/').nth(1).map(String::from));
                if matches!(p.call("check", &[input, &lie]), Ok(Value::Bool(true))) {
                    out.accepted += 1;
                    out.unjudged.extend(field);
                } else {
                    refused.extend(field);
                }
            }
        }
        out.unjudged.retain(|f| !refused.contains(f));
    }

    for l in listed(tests, "lies") {
        if p.call("check", &[&l["input"], &told(&p, l)?]) == Ok(Value::Bool(true)) {
            return Err(format!("check() accepts the lie {}", l["id"]));
        }
    }

    let seen = p.seen.borrow();
    for at in statements(&p.ast) {
        out.lines.insert(at.0);
        if !seen.contains(&at) {
            out.missed.insert(at.0);
        }
    }
    let text: Vec<&str> = source.lines().map(str::trim).collect();
    for u in listed(tests, "unreachable") {
        let line = u["line"].as_str().unwrap_or_default();
        let why = u["why"].as_str().filter(|w| w.len() >= 20).ok_or(format!("unreachable: \"{line}\" says no reason"))?;
        let here: Vec<usize> = out.missed.iter().copied().filter(|&l| text[l - 1] == line).collect();
        if here.is_empty() {
            return Err(format!("unreachable: no missed line reads \"{line}\""));
        }
        for l in here {
            out.missed.remove(&l);
            out.unreachable.push((l, why.into()));
        }
    }
    Ok(out)
}

/// The input schema the runtime checks a request against before the script sees it.
fn contract(p: &Package) -> Result<Value, String> {
    let example = p.call("example", &[]).map_err(|e| format!("example(): {e:?}"))?;
    let meta = if p.has("meta", 0) { p.call("meta", &[]).map_err(|e| format!("meta(): {e:?}"))? } else { json!({}) };
    let hints = meta["params"].as_object().cloned().unwrap_or_default();
    Ok(script::infer_schema(&example, "", &hints))
}

/// Requests and lies that reach lines the shipped ones miss, found by changing those a place at a
/// time and keeping, then changing again, each that reaches a new line: the material of a
/// `tests/requests.json`, for its author to name and judge.
pub fn search(source: &str, cases: Option<&Value>, tests: Option<&Value>) -> Result<Value, String> {
    let before = measure(source, cases, tests)?;
    let mut p = Package::new(source, LIE_OPERATIONS / 20)?;
    // a changed size may ask for a list no memory holds, which no count of operations stops
    p.engine.set_max_array_size(20_000);
    let contract = contract(&p)?;
    let places = statements(&p.ast);
    // start from what the shipped requests reach
    let mut pool: Vec<Value> = shipped(&p, cases)?.into_iter().map(|(_, i)| i).collect();
    pool.extend(listed(tests, "requests").map(|r| r["input"].clone()));
    pool.extend(listed(cases, "refused").map(|r| r["input"].clone()));
    let checked = p.has("check", 2);
    let mut answered = Vec::new();
    for input in &pool {
        if let Ok(output) = p.call("run", &[input]) {
            if checked {
                let _ = p.call("check", &[input, &output]);
            }
            answered.push((input.clone(), output));
        }
    }
    // every place counted once: a set intersection on each try would cost more than the run
    let known = RefCell::new((0, 0));
    let reached = || {
        let seen = p.seen.borrow();
        let mut k = known.borrow_mut();
        if k.0 != seen.len() {
            *k = (seen.len(), seen.intersection(&places).count());
        }
        k.1
    };
    let (mut requests, mut found) = (Vec::new(), Vec::new());
    let since = Instant::now();
    pool.sort_by_key(|i| i.to_string().len());
    let mut at = 0;
    'asked: while at < pool.len() {
        let from = pool[at].clone();
        for input in lies(&from) {
            if since.elapsed() > PATIENCE || reached() == places.len() {
                break 'asked;
            }
            // only what the contract lets through reaches the script
            let Ok(input) = script::conform(&input, &contract, "") else { continue };
            let had = reached();
            let answer = p.call("run", &[&input]);
            let new = reached() > had;
            match answer {
                Err(Stop::Refused(why)) if new => requests.push(json!({ "input": input, "refused": why })),
                Ok(output) => {
                    let holds = !checked || p.call("check", &[&input, &output]) == Ok(Value::Bool(true));
                    if reached() > had {
                        requests.push(json!({ "input": input, "holds": holds }));
                        pool.push(input.clone());
                        if holds {
                            answered.push((input, output));
                        }
                    }
                }
                _ => {}
            }
        }
        at += 1;
    }
    if checked {
        answered.sort_by_key(|(i, o)| i.to_string().len() + o.to_string().len());
        let since = Instant::now();
        'lied: for (input, output) in &answered {
            for lie in lies(output) {
                if since.elapsed() > PATIENCE || reached() == places.len() {
                    break 'lied;
                }
                let had = reached();
                let verdict = p.call("check", &[input, &lie]);
                if reached() > had && verdict != Ok(Value::Bool(true)) {
                    let (at, v) = difference(output, &lie, "").expect("a lie differs");
                    found.push(json!({ "input": input, "set": { at: v } }));
                }
            }
        }
    }
    let seen = p.seen.borrow();
    let left: BTreeSet<usize> = places.difference(&seen).map(|p| p.0).filter(|l| before.missed.contains(l)).collect();
    Ok(json!({ "requests": requests, "lies": found, "missed": before.missed, "left": left }))
}
