//! A weighted directed graph, read from an edge table (CSV) or given typed, and the facts read
//! from its data. A fact is a word a step's precondition can name; it is inferred from the
//! edges and coordinates actually present, never declared by the caller.
use std::collections::{BTreeMap, HashMap};

use serde::{Deserialize, Serialize};

use super::{refuse, sha256, ContractError, Reason, MAX_COST, MAX_EDGES, MAX_NAME_CHARS};

/// One directed edge.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct EdgeIn {
    pub from: String,
    pub to: String,
    pub cost: f64,
}

/// A graph given as data rather than as CSV: directed edges, and optionally a position for
/// every vertex. With positions, and every edge's cost at least the straight-line distance
/// between its ends, the Euclidean estimate is admissible (`euclidean_admissible`).
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TypedGraph {
    pub edges: Vec<EdgeIn>,
    /// `[x, y]` by vertex name; empty or absent when the graph has no geometry.
    #[serde(default)]
    pub coordinates: BTreeMap<String, [f64; 2]>,
}

/// The graph a search runs on: vertices in order of first appearance, edges in input order.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Digraph {
    /// The digest of the input it was read from.
    pub source: String,
    pub vertices: Vec<String>,
    pub edges: Vec<EdgeIn>,
    /// The facts read from the data, sorted.
    pub facts: Vec<String>,
    /// Each vertex's position, in vertex order, when every vertex has one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub coordinates: Option<Vec<[f64; 2]>>,
    /// Where each edge came from, for a refusal that cites it ("line 4", "edges[3]").
    #[serde(skip)]
    pub origin: Vec<String>,
}

impl Digraph {
    pub fn index(&self, name: &str) -> Option<usize> {
        self.vertices.iter().position(|v| v == name)
    }

    pub fn has(&self, fact: &str) -> bool {
        self.facts.iter().any(|f| f == fact)
    }

    /// Outgoing edges of every vertex, as edge indices in input order.
    pub fn adjacency(&self) -> Vec<Vec<usize>> {
        let ix: HashMap<&str, usize> = self
            .vertices
            .iter()
            .enumerate()
            .map(|(i, v)| (v.as_str(), i))
            .collect();
        let mut adj = vec![Vec::new(); self.vertices.len()];
        for (k, e) in self.edges.iter().enumerate() {
            adj[ix[e.from.as_str()]].push(k);
        }
        adj
    }

    /// Why a fact does not hold, citing the data: what a refusal says.
    pub fn evidence(&self, fact: &str) -> String {
        match fact {
            "nonnegative_weights" => match self.edges.iter().position(|e| e.cost < 0.0) {
                Some(k) => {
                    let e = &self.edges[k];
                    format!(
                        "{} ({} → {}) costs {}",
                        self.origin[k], e.from, e.to, e.cost
                    )
                }
                None => "every cost is non-negative".into(),
            },
            "euclidean_admissible" | "has_coordinates" => {
                if self.has("no_geometry") {
                    "the input carries no coordinates".into()
                } else if self.coordinates.is_none() {
                    "some vertices have no coordinates".into()
                } else {
                    "some edge costs less than the straight-line distance between its ends".into()
                }
            }
            other => format!("the input does not show {other}"),
        }
    }

    fn build(
        source: String,
        edges: Vec<EdgeIn>,
        origin: Vec<String>,
        coords: &BTreeMap<String, [f64; 2]>,
    ) -> Result<Self, ContractError> {
        let mut vertices: Vec<String> = Vec::new();
        let mut seen: HashMap<String, ()> = HashMap::new();
        for e in &edges {
            for v in [&e.from, &e.to] {
                if seen.insert(v.clone(), ()).is_none() {
                    vertices.push(v.clone());
                }
            }
        }
        for name in coords.keys() {
            if !seen.contains_key(name) {
                return refuse(
                    Reason::InvalidGraph,
                    &format!("coordinates.{name}"),
                    format!("'{name}' is not a vertex of any edge"),
                );
            }
        }
        for (name, [x, y]) in coords {
            if !x.is_finite() || !y.is_finite() {
                return refuse(
                    Reason::InvalidGraph,
                    &format!("coordinates.{name}"),
                    "a coordinate is not a finite number",
                );
            }
        }
        let coordinates = (!vertices.is_empty() && vertices.iter().all(|v| coords.contains_key(v)))
            .then(|| vertices.iter().map(|v| coords[v]).collect::<Vec<_>>());
        let mut facts = vec!["directed".to_string(), "finite_weights".to_string()];
        if edges.iter().all(|e| e.cost >= 0.0) {
            facts.push("nonnegative_weights".into());
        }
        if coords.is_empty() {
            facts.push("no_geometry".into());
        }
        if let Some(c) = &coordinates {
            facts.push("has_coordinates".into());
            let ix: HashMap<&str, usize> = vertices
                .iter()
                .enumerate()
                .map(|(i, v)| (v.as_str(), i))
                .collect();
            let admissible = edges.iter().all(|e| {
                let (a, b) = (c[ix[e.from.as_str()]], c[ix[e.to.as_str()]]);
                e.cost >= (a[0] - b[0]).hypot(a[1] - b[1])
            });
            if admissible && facts.iter().any(|f| f == "nonnegative_weights") {
                facts.push("euclidean_admissible".into());
            }
        }
        facts.sort();
        Ok(Digraph {
            source,
            vertices,
            edges,
            facts,
            coordinates,
            origin,
        })
    }

    /// A typed graph: every edge's names and cost checked, its digest the SHA-256 of its JSON.
    pub fn from_typed(g: &TypedGraph) -> Result<Self, ContractError> {
        if g.edges.len() > MAX_EDGES {
            return refuse(
                Reason::TooManyEdges,
                "graph.edges",
                format!("{} edges; at most {MAX_EDGES}", g.edges.len()),
            );
        }
        if g.edges.is_empty() {
            return refuse(
                Reason::InvalidGraph,
                "graph.edges",
                "a graph needs at least one edge",
            );
        }
        for (k, e) in g.edges.iter().enumerate() {
            let at = format!("graph.edges[{k}]");
            name(&e.from).map_err(|m| ContractError::new(Reason::InvalidGraph, Some(&at), m))?;
            name(&e.to).map_err(|m| ContractError::new(Reason::InvalidGraph, Some(&at), m))?;
            if !e.cost.is_finite() || e.cost.abs() > MAX_COST {
                return refuse(
                    Reason::InvalidGraph,
                    &at,
                    format!("the cost is not a finite number of at most {MAX_COST:e} in size"),
                );
            }
        }
        let source = sha256::hex(
            serde_json::to_string(g)
                .expect("a graph serialises")
                .as_bytes(),
        );
        let origin = (0..g.edges.len()).map(|k| format!("edges[{k}]")).collect();
        Digraph::build(source, g.edges.clone(), origin, &g.coordinates)
    }

    /// The text an edge table is read and named by: without a leading byte-order mark, with
    /// CRLF line ends as LF. The same file saved on any system has one digest.
    pub fn normalise(text: &str) -> String {
        text.strip_prefix('\u{feff}')
            .unwrap_or(text)
            .replace("\r\n", "\n")
    }

    /// An edge table: the header `from,to,cost`, then one directed edge per row. Blank lines and
    /// lines starting with `#` are skipped. A refusal names the line and the field. The digest is
    /// of the normalised text (`normalise`).
    pub fn from_csv(text: &str) -> Result<Self, ContractError> {
        let text = &Self::normalise(text);
        let mut lines = text
            .split('\n')
            .enumerate()
            .map(|(i, l)| (i + 1, l.strip_suffix('\r').unwrap_or(l)));
        let mut lines = lines
            .by_ref()
            .filter(|(_, l)| !l.trim().is_empty() && !l.trim_start().starts_with('#'));
        let Some((hl, header)) = lines.next() else {
            return refuse(
                Reason::InvalidCsv,
                "csv",
                "the table is empty; it needs the header from,to,cost and at least one row",
            );
        };
        let cols: Vec<String> = header.split(',').map(|c| c.trim().to_lowercase()).collect();
        if cols != ["from", "to", "cost"] {
            return refuse(
                Reason::InvalidCsv,
                &format!("line {hl}"),
                format!("the header is '{}'; it must be from,to,cost", header.trim()),
            );
        }
        let (mut edges, mut origin) = (Vec::new(), Vec::new());
        for (n, line) in lines {
            if edges.len() == MAX_EDGES {
                return refuse(
                    Reason::TooManyEdges,
                    &format!("line {n}"),
                    format!("more than {MAX_EDGES} rows"),
                );
            }
            let at = format!("line {n}");
            if line.contains('"') {
                return refuse(
                    Reason::InvalidCsv,
                    &at,
                    "quoted fields are not supported; a name has no comma or quote",
                );
            }
            let f: Vec<&str> = line.split(',').map(str::trim).collect();
            if f.len() != 3 {
                return refuse(
                    Reason::InvalidCsv,
                    &at,
                    format!("{} fields; a row is from,to,cost", f.len()),
                );
            }
            for (col, v) in [("from", f[0]), ("to", f[1])] {
                name(v).map_err(|m| {
                    ContractError::new(Reason::InvalidCsv, Some(&format!("{at}, {col}")), m)
                })?;
            }
            let cost = decimal(f[2]).ok_or_else(|| {
                ContractError::new(
                    Reason::InvalidCsv,
                    Some(&format!("{at}, cost")),
                    format!("'{}' is not a finite plain decimal", f[2]),
                )
            })?;
            if cost.abs() > MAX_COST {
                return refuse(
                    Reason::InvalidCsv,
                    &format!("{at}, cost"),
                    format!("{at} ({} → {}) costs {}; a cost is at most {MAX_COST:e} in size, so that every path sum stays exact and finite", f[0], f[1], f[2]),
                );
            }
            edges.push(EdgeIn {
                from: f[0].into(),
                to: f[1].into(),
                cost,
            });
            origin.push(at);
        }
        if edges.is_empty() {
            return refuse(
                Reason::InvalidCsv,
                "csv",
                "the table has a header but no rows",
            );
        }
        Digraph::build(
            sha256::hex(text.as_bytes()),
            edges,
            origin,
            &BTreeMap::new(),
        )
    }
}

fn name(v: &str) -> Result<(), String> {
    if v.is_empty() {
        return Err("a vertex name is empty".into());
    }
    if v.chars().count() > MAX_NAME_CHARS {
        return Err(format!(
            "a vertex name is longer than {MAX_NAME_CHARS} characters"
        ));
    }
    if v.chars().any(char::is_control) {
        return Err("a vertex name holds a control character".into());
    }
    Ok(())
}

/// A plain decimal: an optional sign, digits with at most one point, an optional exponent;
/// finite. No hex, no `inf`, no `nan`, no thousands separators.
fn decimal(s: &str) -> Option<f64> {
    let b = s.as_bytes();
    let mut i = usize::from(matches!(b.first(), Some(b'+' | b'-')));
    let (mut digits, mut point) = (0, false);
    while i < b.len() && (b[i].is_ascii_digit() || (b[i] == b'.' && !point)) {
        point |= b[i] == b'.';
        digits += usize::from(b[i].is_ascii_digit());
        i += 1;
    }
    if digits == 0 {
        return None;
    }
    if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
        i += 1;
        i += usize::from(matches!(b.get(i), Some(b'+' | b'-')));
        let start = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        if i == start {
            return None;
        }
    }
    if i != b.len() {
        return None;
    }
    s.parse::<f64>().ok().filter(|v| v.is_finite())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plain_decimals_only() {
        for (s, v) in [
            ("3", 3.0),
            ("-2.5", -2.5),
            ("+.5", 0.5),
            ("1e3", 1000.0),
            ("7.", 7.0),
            ("0", 0.0),
        ] {
            assert_eq!(decimal(s), Some(v), "{s}");
        }
        for s in [
            "", "-", ".", "1e", "inf", "NaN", "0x10", "1,0", "1 0", "1e999", "e5",
        ] {
            assert_eq!(decimal(s), None, "{s}");
        }
    }

    #[test]
    fn a_refusal_names_the_line_and_the_field() {
        let e = |t: &str| Digraph::from_csv(t).unwrap_err();
        assert_eq!(e("").reason, Reason::InvalidCsv);
        assert_eq!(e("a,b\n").field.as_deref(), Some("line 1"));
        assert_eq!(
            e("from,to,cost\n").message,
            "the table has a header but no rows"
        );
        assert_eq!(
            e("from,to,cost\nA,B,1\nA,B\n").field.as_deref(),
            Some("line 3")
        );
        assert_eq!(
            e("from,to,cost\nA,B,x\n").field.as_deref(),
            Some("line 2, cost")
        );
        assert_eq!(
            e("from,to,cost\n,B,1\n").field.as_deref(),
            Some("line 2, from")
        );
        assert_eq!(e("from,to,cost\n\"A\",B,1\n").reason, Reason::InvalidCsv);
        let long = format!("from,to,cost\n{},B,1\n", "x".repeat(MAX_NAME_CHARS + 1));
        assert!(e(&long).message.contains("longer"));
        assert!(e("from,to,cost\nA\u{7},B,1\n").message.contains("control"));
        let many = format!("from,to,cost\n{}", "A,B,1\n".repeat(MAX_EDGES + 1));
        assert_eq!(e(&many).reason, Reason::TooManyEdges);
    }

    #[test]
    fn facts_are_read_from_the_data() {
        let g = Digraph::from_csv("# a comment\r\nFrom, To ,COST\r\n\r\nA,B,1\nB,A,-2\n").unwrap();
        assert_eq!(g.facts, ["directed", "finite_weights", "no_geometry"]);
        assert_eq!(g.evidence("nonnegative_weights"), "line 5 (B → A) costs -2");
        assert_eq!(
            g.evidence("euclidean_admissible"),
            "the input carries no coordinates"
        );
        assert_eq!(g.evidence("other"), "the input does not show other");
        let ok = Digraph::from_csv("from,to,cost\nA,B,0\n").unwrap();
        assert_eq!(
            ok.evidence("nonnegative_weights"),
            "every cost is non-negative"
        );

        let typed = |coords: &[(&str, [f64; 2])], cost: f64| TypedGraph {
            edges: vec![EdgeIn {
                from: "A".into(),
                to: "B".into(),
                cost,
            }],
            coordinates: coords.iter().map(|(k, v)| (k.to_string(), *v)).collect(),
        };
        let both = [("A", [0.0, 0.0]), ("B", [3.0, 4.0])];
        let g = Digraph::from_typed(&typed(&both, 5.0)).unwrap();
        assert!(g.has("euclidean_admissible") && g.has("has_coordinates") && !g.has("no_geometry"));
        let g = Digraph::from_typed(&typed(&both, 4.9)).unwrap();
        assert!(!g.has("euclidean_admissible"));
        assert!(g.evidence("euclidean_admissible").contains("straight-line"));
        let g = Digraph::from_typed(&typed(&both[..1], 9.0)).unwrap();
        assert!(!g.has("has_coordinates") && !g.has("no_geometry"));
        assert_eq!(
            g.evidence("has_coordinates"),
            "some vertices have no coordinates"
        );
        let bad = Digraph::from_typed(&typed(&[("Z", [0.0, 0.0])], 1.0)).unwrap_err();
        assert_eq!(
            (bad.reason, bad.field.as_deref()),
            (Reason::InvalidGraph, Some("coordinates.Z"))
        );
        assert_eq!(
            Digraph::from_typed(&typed(&[("A", [f64::NAN, 0.0])], 1.0))
                .unwrap_err()
                .reason,
            Reason::InvalidGraph
        );
        assert_eq!(
            Digraph::from_typed(&typed(&[], f64::INFINITY))
                .unwrap_err()
                .field
                .as_deref(),
            Some("graph.edges[0]")
        );
        assert_eq!(
            Digraph::from_typed(&TypedGraph {
                edges: vec![],
                coordinates: BTreeMap::new()
            })
            .unwrap_err()
            .reason,
            Reason::InvalidGraph
        );
        let e = TypedGraph {
            edges: vec![EdgeIn {
                from: "".into(),
                to: "B".into(),
                cost: 1.0,
            }],
            coordinates: BTreeMap::new(),
        };
        assert_eq!(
            Digraph::from_typed(&e).unwrap_err().reason,
            Reason::InvalidGraph
        );
        let e = TypedGraph {
            edges: vec![EdgeIn {
                from: "A".into(),
                to: "".into(),
                cost: 1.0,
            }],
            coordinates: BTreeMap::new(),
        };
        assert_eq!(
            Digraph::from_typed(&e).unwrap_err().reason,
            Reason::InvalidGraph
        );
        let many = TypedGraph {
            edges: vec![
                EdgeIn {
                    from: "A".into(),
                    to: "B".into(),
                    cost: 1.0
                };
                MAX_EDGES + 1
            ],
            coordinates: BTreeMap::new(),
        };
        assert_eq!(
            Digraph::from_typed(&many).unwrap_err().reason,
            Reason::TooManyEdges
        );
    }
}
