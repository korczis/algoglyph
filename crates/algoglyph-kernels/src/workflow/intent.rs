//! A sentence → the normalised intent, deterministically: the catalogue's vocabulary (Czech and
//! English phrases, compared folded: lower case, without diacritics) and its endpoint words
//! ("z A do B", "from A to B"), or an explicit mode. No model and no network: the same text,
//! mode and defaults always give the same intent, and the page and an MCP client pass that
//! intent to the same planner.
use serde::{Deserialize, Serialize};

use super::{
    catalogue, check_version, refuse, ContractError, Reason, CONTRACT_VERSION, INTERPRET_ID,
    MAX_INTENT_CHARS,
};

/// What the planner is asked: the goal, its endpoints and the requests that shape the plan.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Intent {
    /// A goal the catalogue declares; `shortest_path` in this version.
    pub goal: String,
    pub start: String,
    pub target: String,
    /// Run every applicable search and compare their expansions; false when absent.
    #[serde(default)]
    pub compare_expansions: bool,
    /// `auto` when absent.
    #[serde(default)]
    pub heuristic: HeuristicChoice,
}

/// Which estimate A* may use.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum HeuristicChoice {
    /// An informed estimate when the input proves one admissible, else h = 0.
    #[default]
    Auto,
    /// h = 0.
    Zero,
    /// An informed estimate; refused with the data it needs when the input does not prove it.
    Informed,
}

/// An explicit choice that overrides what the text says about comparing.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Mode {
    /// Read the goal from the text.
    #[default]
    Auto,
    /// The cheapest path, one search.
    ShortestPath,
    /// The cheapest path by every applicable search, compared.
    CompareExpansions,
}

/// The input of `algoglyph.workflow.interpret`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct InterpretRequest {
    #[serde(default = "super::default_version")]
    pub contract_version: u32,
    pub text: String,
    #[serde(default)]
    pub mode: Mode,
    /// The start to use when the text names none (the page's start field).
    #[serde(default)]
    pub start: Option<String>,
    /// The target to use when the text names none.
    #[serde(default)]
    pub target: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Status {
    /// The intent is complete.
    Understood,
    /// No supported goal was recognised; `options` lists the supported ones.
    Ambiguous,
    /// The goal is known but an endpoint is not; `missing` names it.
    Incomplete,
}

/// A phrase of the text and what it was read as.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Matched {
    pub text: String,
    pub means: String,
}

/// A supported reading to offer when the text is ambiguous.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Choice {
    pub mode: Mode,
    pub label: String,
}

/// The output of `algoglyph.workflow.interpret`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Interpretation {
    pub capability: String,
    pub contract_version: u32,
    pub status: Status,
    /// The normalised intent, when the status is `understood`.
    pub intent: Option<Intent>,
    pub matched: Vec<Matched>,
    pub missing: Vec<String>,
    pub options: Vec<Choice>,
    pub message: String,
}

/// A word of the text: as written, and folded.
#[derive(Clone, Debug, PartialEq)]
pub struct Token {
    pub raw: String,
    pub norm: String,
}

/// Lower case without Czech (and Latin-1) diacritics.
pub fn fold(s: &str) -> String {
    s.chars()
        .flat_map(char::to_lowercase)
        .map(|c| match c {
            'á' | 'à' | 'â' | 'ä' => 'a',
            'č' | 'ç' => 'c',
            'ď' => 'd',
            'é' | 'ě' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' => 'i',
            'ň' | 'ñ' => 'n',
            'ó' | 'ò' | 'ô' | 'ö' => 'o',
            'ř' => 'r',
            'š' => 's',
            'ť' => 't',
            'ú' | 'ů' | 'ù' | 'û' | 'ü' => 'u',
            'ý' => 'y',
            'ž' => 'z',
            c => c,
        })
        .collect()
}

/// Words: runs of letters, digits, `_`, `-` and `*`; `=` stands alone; everything else separates.
pub fn tokens(s: &str) -> Vec<Token> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let flush = |cur: &mut String, out: &mut Vec<Token>| {
        if !cur.is_empty() {
            out.push(Token {
                norm: fold(cur),
                raw: std::mem::take(cur),
            });
        }
    };
    for c in s.chars() {
        if c.is_alphanumeric() || c == '_' || c == '-' || c == '*' {
            cur.push(c);
        } else {
            flush(&mut cur, &mut out);
            if c == '=' {
                out.push(Token {
                    raw: "=".into(),
                    norm: "=".into(),
                });
            }
        }
    }
    flush(&mut cur, &mut out);
    out
}

/// A phrase word matches a token as a prefix, or exactly when it is three characters or fewer.
fn word_matches(word: &str, token: &str) -> bool {
    if word.chars().count() <= 3 {
        token == word
    } else {
        token.starts_with(word)
    }
}

/// Where a phrase occurs in the tokens, as (first, past-last).
fn find(phrase: &str, toks: &[Token]) -> Option<(usize, usize)> {
    let words: Vec<String> = tokens(phrase).into_iter().map(|t| t.norm).collect();
    if words.is_empty() || words.len() > toks.len() {
        return None;
    }
    (0..=toks.len() - words.len())
        .find(|&i| {
            words
                .iter()
                .enumerate()
                .all(|(k, w)| word_matches(w, &toks[i + k].norm))
        })
        .map(|i| (i, i + words.len()))
}

fn quote(toks: &[Token], (a, b): (usize, usize)) -> String {
    toks[a..b]
        .iter()
        .map(|t| t.raw.as_str())
        .collect::<Vec<_>>()
        .join(" ")
}

/// A vertex name as written: a word that is not a single `*`.
fn vertex_at(toks: &[Token], i: usize) -> Option<&str> {
    toks.get(i)
        .map(|t| t.raw.as_str())
        .filter(|r| *r != "=" && !r.contains('*'))
}

/// Read a sentence (and an explicit mode) as the normalised intent.
pub fn interpret(req: &InterpretRequest) -> Result<Interpretation, ContractError> {
    check_version(req.contract_version)?;
    if req.text.chars().count() > MAX_INTENT_CHARS {
        return refuse(
            Reason::TooManyEdges,
            "text",
            format!("the intent is longer than {MAX_INTENT_CHARS} characters"),
        );
    }
    let cat = catalogue();
    let toks = tokens(&req.text);
    let mut matched = Vec::new();
    let mut means = |m: &str| -> bool {
        let Some(v) = cat.vocabulary.iter().find(|v| v.means == m) else {
            return false;
        };
        let mut any = false;
        for p in &v.phrases {
            if let Some(at) = find(p, &toks) {
                let text = quote(&toks, at);
                if !matched.iter().any(|x: &Matched| x.text == text) {
                    matched.push(Matched {
                        text,
                        means: m.into(),
                    });
                }
                any = true;
            }
        }
        any
    };
    let path = means("shortest_path");
    let compare = means("compare_expansions");
    let zero = means("heuristic:zero");
    let informed = means("heuristic:informed");

    // endpoints: the first "<start word> X <target word> Y" in the text, in any declared language
    let mut start: Option<String> = None;
    let mut target: Option<String> = None;
    'outer: for i in 0..toks.len() {
        for e in &cat.endpoints {
            if toks[i].norm == e.start && toks.get(i + 2).is_some_and(|t| t.norm == e.target) {
                if let (Some(s), Some(t)) = (vertex_at(&toks, i + 1), vertex_at(&toks, i + 3)) {
                    matched.push(Matched {
                        text: quote(&toks, (i, i + 4)),
                        means: format!("start {s}, target {t}"),
                    });
                    start = Some(s.into());
                    target = Some(t.into());
                    break 'outer;
                }
            }
        }
    }
    let start = start.or_else(|| req.start.clone().filter(|s| !s.trim().is_empty()));
    let target = target.or_else(|| req.target.clone().filter(|s| !s.trim().is_empty()));

    let compare_expansions = match req.mode {
        Mode::Auto => compare,
        Mode::ShortestPath => false,
        Mode::CompareExpansions => true,
    };
    let goal_known = req.mode != Mode::Auto || path || compare;
    let heuristic = if informed {
        HeuristicChoice::Informed
    } else if zero {
        HeuristicChoice::Zero
    } else {
        HeuristicChoice::Auto
    };
    let options: Vec<Choice> = cat
        .goals
        .iter()
        .map(|g| Choice {
            mode: if g.id == "compare_expansions" {
                Mode::CompareExpansions
            } else {
                Mode::ShortestPath
            },
            label: g.label.clone(),
        })
        .collect();
    let missing: Vec<String> = [("start", &start), ("target", &target)]
        .iter()
        .filter(|(_, v)| v.is_none())
        .map(|(k, _)| k.to_string())
        .collect();
    let (status, intent, message) = if !goal_known {
        let labels: Vec<&str> = options.iter().map(|o| o.label.as_str()).collect();
        (
            Status::Ambiguous,
            None,
            format!(
                "No supported goal was recognised. Choose one: {}.",
                labels.join(", ")
            ),
        )
    } else if !missing.is_empty() {
        (
            Status::Incomplete,
            None,
            format!(
                "The intent names no {}: write \"from X to Y\" or fill the field.",
                missing.join(" and no ")
            ),
        )
    } else {
        let intent = Intent {
            goal: "shortest_path".into(),
            start: start.clone().unwrap_or_default(),
            target: target.clone().unwrap_or_default(),
            compare_expansions,
            heuristic,
        };
        let what = if compare_expansions {
            "compare every applicable search"
        } else {
            "the cheapest path"
        };
        (
            Status::Understood,
            Some(intent),
            format!(
                "Understood: {what} from {} to {}.",
                start.unwrap_or_default(),
                target.unwrap_or_default()
            ),
        )
    };
    Ok(Interpretation {
        capability: INTERPRET_ID.into(),
        contract_version: CONTRACT_VERSION,
        status,
        intent,
        matched,
        missing: if goal_known { missing } else { Vec::new() },
        options: if status == Status::Ambiguous {
            options
        } else {
            Vec::new()
        },
        message,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(text: &str, mode: Mode) -> Interpretation {
        interpret(&InterpretRequest {
            contract_version: 1,
            text: text.into(),
            mode,
            start: None,
            target: None,
        })
        .unwrap()
    }

    #[test]
    fn the_two_examples_and_the_illustration_are_understood() {
        let a = read("Najdi nejlevnější cestu z A do B.", Mode::Auto);
        let i = a.intent.unwrap();
        assert_eq!(
            (i.start.as_str(), i.target.as_str(), i.compare_expansions),
            ("A", "B", false)
        );
        let b = read(
            "Porovnej Dijkstru a A* při hledání cesty z A do B.",
            Mode::Auto,
        );
        assert!(b.intent.unwrap().compare_expansions);
        let c = read(
            "Na přiložené mapě najdi nejlevnější cestu z A do B. A ukaž mi, kolik vrcholů by při tom prozkoumalo A* oproti Dijkstrovi.",
            Mode::Auto,
        );
        let ci = c.intent.unwrap();
        assert!(ci.compare_expansions && ci.start == "A" && ci.target == "B");
        let en = read(
            "Compare Dijkstra and A* on the cheapest path between S and G",
            Mode::Auto,
        )
        .intent
        .unwrap();
        assert!(en.compare_expansions && en.start == "S" && en.target == "G");
    }

    #[test]
    fn a_mode_overrides_the_text_and_defaults_fill_the_endpoints() {
        assert!(
            !read("Porovnej z A do B", Mode::ShortestPath)
                .intent
                .unwrap()
                .compare_expansions
        );
        assert!(
            read("z A do B", Mode::CompareExpansions)
                .intent
                .unwrap()
                .compare_expansions
        );
        let r = interpret(&InterpretRequest {
            contract_version: 1,
            text: "nejkratší cesta".into(),
            mode: Mode::Auto,
            start: Some("X".into()),
            target: Some("Y".into()),
        })
        .unwrap();
        assert_eq!(r.intent.unwrap().target, "Y");
    }

    #[test]
    fn ambiguous_and_incomplete_text_says_what_is_missing() {
        let r = read("Ahoj, co umíš?", Mode::Auto);
        assert_eq!((r.status, r.options.len()), (Status::Ambiguous, 2));
        let r = read("Find the cheapest path", Mode::Auto);
        assert_eq!(
            (r.status, r.missing.as_slice()),
            (
                Status::Incomplete,
                &["start".to_string(), "target".to_string()][..]
            )
        );
        // "vs" matches only as a whole word: "vstup" is not a comparison
        assert!(
            !read("cesta, vstup z A do B", Mode::Auto)
                .intent
                .unwrap()
                .compare_expansions
        );
    }

    #[test]
    fn heuristics_are_read_and_the_length_is_capped() {
        assert_eq!(
            read("cesta z A do B, h = 0", Mode::Auto)
                .intent
                .unwrap()
                .heuristic,
            HeuristicChoice::Zero
        );
        assert_eq!(
            read("cesta z A do B s informovanou heuristikou", Mode::Auto)
                .intent
                .unwrap()
                .heuristic,
            HeuristicChoice::Informed
        );
        let long = InterpretRequest {
            contract_version: 1,
            text: "x".repeat(MAX_INTENT_CHARS + 1),
            mode: Mode::Auto,
            start: None,
            target: None,
        };
        assert_eq!(interpret(&long).unwrap_err().reason, Reason::TooManyEdges);
    }
}
