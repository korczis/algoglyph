//! `algoglyph.lab.graph-search`: breadth-first and depth-first search on the same grid. Both are
//! the entries' own algorithm packages, run unedited through the registry. The breadth-first
//! package reads a grid, so a grid is the graph both search, and its input is this lab's input; the
//! depth-first one is given the grid's open cells as vertices, each with its open neighbours in the
//! order the breadth-first one looks at them (right, down, left, up).
use std::sync::Arc;

use serde::Serialize;
use serde_json::{json, Value};

use super::{answer, lab, origin, refuse, LabResult, Member, Run, Status, CONTRACT_VERSION};
use crate::{schema_of, Capability, Descriptor, Example, InvokeError, Registry};

pub const CAPABILITY_ID: &str = "algoglyph.lab.graph-search";
const LAB: &str = "graph-search";
const BREADTH: &str = "breadth-first-search";
const DEPTH: &str = "depth-first-search";
const WORK: &str = "cells visited up to and including the goal, or every reachable cell when there is no path";

const RULES: &[(&str, &str)] = &[
    ("graph", "the grid's open cells, each joined to its open neighbours right, down, left and up, tried in that order"),
    ("kernels", "each entry's own algorithm package runs unedited; the depth-first package walks the whole graph, and its work is read from the time it entered the goal"),
    ("work", WORK),
    ("paths", "the breadth-first path is a shortest one; the depth-first path is the one its walk was on when it entered the goal"),
];

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "GridGraph")]
struct Input {
    /// Open cells.
    cells: u64,
    /// Open cells the start reaches, itself included.
    reachable: u64,
}

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "SearchMeasures")]
struct Measures {
    /// Whether the search reached the goal.
    found: bool,
    /// Moves on its path; null when there is none.
    path_length: Option<u64>,
    /// The path's cells as [x, y], from start to goal; empty when there is none.
    path: Vec<[i64; 2]>,
}

pub struct GraphSearch {
    breadth: Arc<dyn Capability>,
    depth: Arc<dyn Capability>,
    /// The most vertices the depth-first package takes, read from its own schema.
    max_cells: usize,
}

/// The grid of a request the breadth-first package has accepted.
struct Grid {
    width: i64,
    cells: Vec<[i64; 2]>,
    /// The vertex of each cell, row by row; `None` for a wall.
    vertex: Vec<Option<usize>>,
}

impl Grid {
    fn of(req: &Value) -> Grid {
        let side = |k: &str| req["grid"][k].as_i64().expect("an accepted grid has its sides");
        let (width, height) = (side("width"), side("height"));
        let mut vertex = vec![Some(0); (width * height) as usize];
        for w in req["grid"]["walls"].as_array().expect("an accepted grid has its walls") {
            let [x, y] = cell(w);
            vertex[(y * width + x) as usize] = None;
        }
        let mut cells = Vec::new();
        for (i, v) in vertex.iter_mut().enumerate() {
            if v.is_some() {
                *v = Some(cells.len());
                cells.push([i as i64 % width, i as i64 / width]);
            }
        }
        Grid { width, cells, vertex }
    }

    fn at(&self, [x, y]: [i64; 2]) -> Option<usize> {
        if x < 0 || y < 0 || x >= self.width {
            return None;
        }
        self.vertex.get((y * self.width + x) as usize).copied().flatten()
    }

    fn edges(&self) -> Vec<[usize; 2]> {
        let mut out = Vec::new();
        for (u, [x, y]) in self.cells.iter().enumerate() {
            for [dx, dy] in [[1, 0], [0, 1], [-1, 0], [0, -1]] {
                out.extend(self.at([x + dx, y + dy]).map(|v| [u, v]));
            }
        }
        out
    }
}

fn cell(v: &Value) -> [i64; 2] {
    serde_json::from_value(v.clone()).expect("an accepted cell is [x, y]")
}

impl GraphSearch {
    /// The lab over the two packages `r` already holds.
    pub fn new(r: &Registry) -> Self {
        let package = |name: &str| {
            let id = format!("{}{name}", crate::script::BUILTIN_PREFIX);
            r.items.iter().find(|c| c.descriptor().id == id).unwrap_or_else(|| panic!("no package '{id}'")).clone()
        };
        let depth = package(DEPTH);
        let max = depth.descriptor().input_schema["properties"]["vertices"]["maximum"].as_u64();
        GraphSearch { breadth: package(BREADTH), depth, max_cells: max.expect("the package bounds its vertices") as usize }
    }
}

fn member(entry: &str) -> &'static Member {
    lab(LAB).members.iter().find(|m| m.entry == entry).unwrap_or_else(|| panic!("the lab has no entry '{entry}'"))
}

fn breadth_run(out: &Value) -> Run<Measures> {
    let path: Vec<[i64; 2]> = serde_json::from_value(out["path"].clone()).expect("the package answers a path");
    let work = out["processed"].as_u64().expect("the package counts the cells it took");
    Run::of(member(BREADTH), Status::Finished, work, measures(path))
}

fn measures(path: Vec<[i64; 2]>) -> Measures {
    Measures { found: !path.is_empty(), path_length: (path.len() as u64).checked_sub(1), path }
}

fn depth_run(out: &Value, grid: &Grid, start: usize, goal: usize, reachable: u64) -> Run<Measures> {
    let at = |k: &str, v: usize| out[k][v].as_i64().expect("the package answers a list per vertex");
    // up the parents from the goal: they end at the start, or at the root of another tree
    let mut up = vec![goal];
    while let Ok(p) = usize::try_from(at("parent", up[up.len() - 1])) {
        up.push(p);
    }
    let found = up[up.len() - 1] == start;
    let path = if found { up.iter().rev().map(|v| grid.cells[*v]).collect() } else { Vec::new() };
    let work = if found { at("pre", goal) as u64 + 1 } else { reachable };
    Run::of(member(DEPTH), Status::Finished, work, measures(path))
}

impl Capability for GraphSearch {
    fn descriptor(&self) -> Descriptor {
        let breadth = self.breadth.descriptor();
        let reference = breadth.examples[0].input.clone();
        let mut closed = reference.clone();
        closed["grid"]["walls"].as_array_mut().expect("the reference grid has walls").push(json!([10, 2]));
        let mut errors = breadth.errors.clone();
        errors.as_array_mut().expect("a list of refusals").push(json!({ "code": "limit_exceeded", "reason": "too_many_cells" }));
        Descriptor {
            id: CAPABILITY_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: lab(LAB).title.clone(),
            summary: "Run breadth-first and depth-first search from the same start to the same goal of one grid; \
                      return the cells each visits, the path each finds and its length."
                .into(),
            catalogue: vec![],
            input_schema: breadth.input_schema,
            output_schema: schema_of::<LabResult<Input, Measures>>(),
            error_schema: schema_of::<InvokeError>(),
            limits: json!({ "max_cells": self.max_cells, "breadth-first-search": breadth.limits }),
            rules: RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors,
            examples: vec![
                Example { name: "reference".into(), input: reference },
                Example { name: "reference-no-path".into(), input: closed },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        // the breadth-first package reads and refuses the request: one validation, its own
        let breadth = self.breadth.invoke(input)?;
        let req: Value = serde_json::from_str(input).expect("the package read it");
        let grid = Grid::of(&req);
        if grid.cells.len() > self.max_cells {
            return Err(refuse(
                "limit_exceeded",
                "too_many_cells",
                "grid",
                format!("{} open cells; the depth-first package walks at most {}", grid.cells.len(), self.max_cells),
            ));
        }
        let vertex = |k: &str| grid.at(cell(&req[k])).expect("an accepted start and goal are open cells");
        let (start, goal) = (vertex("start"), vertex("goal"));
        let graph = json!({ "vertices": grid.cells.len(), "directed": true, "start": start, "edges": grid.edges() });
        let depth = self.depth.invoke(&graph.to_string())?;
        // the start is finished last of the cells it reaches
        let reachable = depth["post"][start].as_u64().expect("every vertex is finished") + 1;
        let runs = vec![breadth_run(&breadth), depth_run(&depth, &grid, start, goal, reachable)];
        Ok(answer(lab(LAB), WORK, Input { cells: grid.cells.len() as u64, reachable }, runs))
    }

    fn origin(&self) -> Value {
        origin(LAB)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(v: Value) -> Result<Value, InvokeError> {
        Registry::builtin().invoke(CAPABILITY_ID, &v.to_string())
    }

    #[test]
    fn both_packages_search_one_grid_and_only_the_breadth_first_path_is_shortest() {
        // 3 x 3, open: the depth-first walk goes right, then down, then left before it can end
        let out = ask(json!({ "grid": { "width": 3, "height": 3, "walls": [] }, "start": [0, 0], "goal": [0, 1] })).unwrap();
        let (b, d) = (&out["runs"][0], &out["runs"][1]);
        assert_eq!((&b["entry"], &d["entry"]), (&json!(BREADTH), &json!(DEPTH)));
        assert_eq!(out["input"], json!({ "cells": 9, "reachable": 9 }));
        assert_eq!((&b["work"], &b["measures"]["path_length"]), (&json!(3), &json!(1)));
        assert_eq!(d["measures"]["path"][1], json!([1, 0]));
        assert!(d["measures"]["path_length"].as_u64() > Some(1));
        assert_eq!(out["ranking"], json!([BREADTH, DEPTH]));
    }

    #[test]
    fn a_goal_the_start_cannot_reach_costs_both_every_reachable_cell() {
        let out = ask(json!({ "grid": { "width": 4, "height": 1, "walls": [[2, 0]] }, "start": [0, 0], "goal": [3, 0] })).unwrap();
        assert_eq!(out["input"], json!({ "cells": 3, "reachable": 2 }));
        for r in out["runs"].as_array().unwrap() {
            assert_eq!((&r["work"], &r["status"]), (&json!(2), &json!("finished")));
            assert_eq!(r["measures"], json!({ "found": false, "path_length": null, "path": [] }));
        }
        let here = ask(json!({ "grid": { "width": 1, "height": 1, "walls": [] }, "start": [0, 0], "goal": [0, 0] })).unwrap();
        assert_eq!(here["runs"][1]["measures"], json!({ "found": true, "path_length": 0, "path": [[0, 0]] }));
    }

    #[test]
    fn a_refusal_is_the_packages_own_and_a_larger_graph_is_refused_by_the_lab() {
        let grid = |w: i64, h: i64| json!({ "grid": { "width": w, "height": h, "walls": [] }, "start": [0, 0], "goal": [1, 0] });
        assert_eq!(ask(grid(0, 3)).unwrap_err().field.as_deref(), Some("grid.width"));
        let mut out = grid(3, 3);
        out["goal"] = json!([9, 9]);
        assert_eq!(ask(out).unwrap_err().reason, "refused_by_algorithm");
        assert!(ask(grid(20, 15)).is_ok(), "300 cells");
        let e = ask(grid(43, 7)).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("limit_exceeded", "too_many_cells", Some("grid")));
    }
}
