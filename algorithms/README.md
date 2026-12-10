# Algorithm folders

Every algorithm has its own folder here, `algorithms/<id>/` (ADR 0021, rule
`project.algorithm-folder`), named by its catalogue id:

| Part | What it is |
|------|------------|
| `README.md` | its catalogue entry: YAML front matter and the summary and reading notes |
| `algorithm.toml` | its manifest, derived by `just algo sync`: identity, the parts it has, its capability's contract, its flow block's typed ports and parameters |
| `algorithm.rhai` | its Rhai package (below) |
| `algorithm.lean` | a Lean 4 statement or proof, when one exists |
| `plate/` | its TypeScript plate |
| `rust/` | its Rust implementation |
| `tests/`, `benches/` | its tests (vitest) and benchmarks (`just algo bench <id>`) |

[`catalogue/schema/algorithm.yaml`](../catalogue/schema/algorithm.yaml) declares the layout and
[`docs/ALGORITHM-SCHEMA.md`](../docs/ALGORITHM-SCHEMA.md) is generated from it. `just algo
check [id]` prints what each folder lacks; `just algo new <id>` scaffolds one; `just algo
migrate <id>` moves a scattered algorithm in.

Every folder can be tried over MCP, or says why not (rule `project.capability-coverage`, the
`mcp-tool` column of [`docs/CAPABILITY-COVERAGE.md`](../docs/CAPABILITY-COVERAGE.md)). A folder
has a tool when a served capability names it: a Rhai package by its `cell.origin.path`, a Rust
kernel by listing the folder's id in its `catalogue` (and, when the README's front matter names a
`capability`, the two must agree). A folder without one has its line in
[`config/algorithm-mcp-reasons.txt`](../config/algorithm-mcp-reasons.txt); adding a tool means
deleting that line and lowering the ceiling in `config/capability-coverage.yaml`.

## Algorithm packages

One algorithm, one file: `algorithms/<name>/algorithm.rhai` is a capability with the id
`algoglyph.<name>` (ADR 0015, rule `project.algorithm-package`). Nothing lists the packages; the
runtime finds them by this path when it is built. From the one file follow:

- its contract: the input schema, the parameters and their defaults, inferred from the reference
  request, and every request checked against it before the script runs;
- its result schema, inferred from the reference result as a description of what every answer
  shares: a null constrains nothing (it may be a number in another answer) and a list whose items
  differ in shape constrains its items not at all, because an MCP client checks every answer
  against it (`examples/output-schema/mcp-client.mjs`);
- its interfaces: a Rust capability in the registry, a Rhai function, a local HTTP operation, an
  MCP tool, the CLI's `capabilities invoke`, and the browser, where the same runtime runs as
  WebAssembly (`crates/algoglyph-lab`);
- its Smart Cell: controls from the parameters, views inferred from the shape of the reference
  result, at `#/book/cell/algoglyph.<name>` and usable in any livebook;
- the package region of its `README.md`: the parameters, the reference result, the views and how
  to run it everywhere, written by `just algorithms readme` between two markers. The rest of the
  README is the catalogue entry; edit the script for the region, never the region.

## The file

```rhai
//! # Euclid's algorithm
//!
//! The greatest common divisor of two positive integers by repeated remainder.
//!
//! Reading notes: each row of `steps` is one division, a = q·b + r.

fn example() {
    #{ a: 1071, b: 462 }
}

fn meta() {
    #{
        entry: "euclid-gcd",
        params: #{
            a: #{ min: 1, max: 1_000_000_000_000 },
            b: #{ min: 1, max: 1_000_000_000_000 },
        },
    }
}

fn run(input) {
    let a = input.a;
    let b = input.b;
    let steps = [];
    while b != 0 {
        steps.push(#{ a: a, b: b, q: a / b, r: a % b });
        let r = a % b;
        a = b;
        b = r;
    }
    #{ gcd: a, divisions: steps.len(), steps: steps }
}

// Independent of `run`: the answer divides both numbers, and no larger number does.
fn check(input, output) {
    let g = output.gcd;
    g > 0 && input.a % g == 0 && input.b % g == 0
}
```

| Part | Required | What it gives |
|------|----------|---------------|
| `//!` block | yes | `# Title`, then the summary (cards, manifest, MCP), then the README's notes |
| `fn example()` | yes | the reference request: schema, parameters, defaults; and the reference result the views are inferred from |
| `fn run(input)` | yes | the computation: one map in, one map out |
| `fn check(input, output)` | where an invariant exists | a check computed apart from `run`, run on every call and shown with every result; a package whose example fails it does not load |
| `fn meta()` | no | `entry` (its catalogue entry), `version`, per-parameter `min`, `max`, `step`, `unit`, `label`, `options`, `max_items`, `type`, `help`; `examples` (at most 8: each runs and is checked at every load); `views` |

A package reads only its request: no clock, no randomness, no modules, no I/O, and a bound on
operations. The real package is [`euclid-gcd/algorithm.rhai`](euclid-gcd/algorithm.rhai); its
check also proves that no larger number divides both.

## Its proof

A folder may also hold `algorithm.lean`: a Lean 4 definition of the algorithm and theorems about
it, with a header that lists what is proved and what is not, the relation to the Rhai script
included (rule `project.lean-proofs`). The root `lakefile.lean` builds every one by a glob under
the compiler `lean-toolchain` pins; `just lean` refuses a `sorry`, an `admit`, an axiom and a
header that does not say what it leaves out. [`euclid-gcd/algorithm.lean`](euclid-gcd/algorithm.lean)
proves that the check above is sound: an answer it accepts is the gcd. The README at the
repository's root lists every proof and its theorems.

## Commands

```sh
just algorithms new <name> --entry <catalogue id> --title "<title>"   # scaffold algorithms/<name>/algorithm.rhai
just algorithms list                     # name, id, version, entry, source digest
just algorithms readme                   # derive every README's package region
just algorithms readme --check           # refuse a stale one (CI)
just capabilities                        # rewrite public/capabilities.json with each package's card
echo '{"a":1071,"b":462}' | just capabilities invoke algoglyph.euclid-gcd -
```

Then open `#/book/cell/algoglyph.<name>` on the site, or add a Smart Cell to a livebook:

~~~markdown
<!-- algoglyph:{"cell":"gcd","kind":"smart","capability":"algoglyph.euclid-gcd","version":1} -->

```json
{ "a": 1071, "b": 462 }
```
~~~

A livebook can also carry a package of its own in a `package` cell; it is installed in that
session as `user.<cell id>` and gets a Smart Cell the same way, with nothing built.

## The packages

Each directory here holds one; its README says what it computes and how to run it.
