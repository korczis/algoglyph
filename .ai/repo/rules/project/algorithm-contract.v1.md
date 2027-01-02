---
id: project.algorithm-contract
version: 1
kind: rule
title: An algorithm has one contract, authored in its catalogue entry, judged by an oracle outside the editable Rhai
description: Every contracted algorithm declares its runtime mode, preconditions, oracle, properties, trace adapter, formal relation to the Rhai and pedagogy once in the catalogue entry's contract block; every id resolves to a real implementation in src/contract/registry.mjs; the compiled contract.json is content-addressed and versioned; a missing run(), an unbumped change, an unknown id, a missing entry, a stale README, a sorry, a lying check() and a rule without a real validator are each refused.
statement: Declare an algorithm's contract only in its catalogue entry (contract, pedagogy.exercises) and its cases in algorithms/<id>/cases.json; name only ids the registry implements; raise contract.version with every change to the declarations and run npm run contract; never author the README or contract.json; never let the editable check() be the judge (the oracle and properties live in src/contract/registry.mjs); never call a model proof a proof of the Rhai unless a theorem rhai_refines_model proves the bridge; never write that a rule is ENFORCED by a file that does not exist or that no gate runs.
status: active
class: blocking
depends_on: [project.algorithm-package@1, project.lean-proofs@1, project.derived-facts@1, project.no-fake-science@1]
tags: [contract, oracle, rhai, lean, ide, derived, honesty]
---

# Rationale

ADR 0031 (Algorithm Contract v2). An algorithm's promises were spread over a Rhai `check()`, a
README, a Lean file and plate code, each able to drift. The IDE lets a reader edit the Rhai, which
includes `check()`: a check the reader can rewrite to `true` proves nothing. The contract therefore
has one authored source (the catalogue entry), one judge outside the editable script, and one
compiled, content-addressed artefact (`algorithms/<id>/contract.json`) that the IDE, the MCP
capability and the gate read.

# Required behaviour

- **One authored source.** `contract` (version, runtime mode `live` or `run-only`, preconditions
  by validator id, oracle id, property ids, trace path and adapter id, formal relation) and
  `pedagogy.exercises` live in the catalogue entry, schema `algoglyph.entry/v2` extended
  additively (schema file `catalogue/schema/entry.yaml`). For a package that entry is the front
  matter of `algorithms/<id>/README.md` (ADR 0021 moved it there from `catalogue/entries/<id>.md`,
  which still holds entries without a folder); the README's derived parts stay derived;
  `algorithms/<id>/cases.json` holds reference cases written apart from the script,
  and may list `refused` requests (`id`, `why`, `input`, `validator`, none left out): each must be
  refused by the precondition it names, which `npm run contract` checks and the IDE shows, and by
  the package itself when it is asked as a tool, with that precondition in its answer. Each case also carries
  a negative control: the oracle must refuse it with a wrong expectation (its `contradict`).
- **A refusal names the precondition it breaks** (issue #56). When the inferred schema or the
  script's own `throw` refuses a request of a contracted package, the message ends with
  `[precondition <id>: <statement>]`, from the native server and in the page alike
  (`crates/algoglyph-runtime/src/refusals.rs`, one place for every package). The link is derived,
  never typed: `npm run contract` reads each package's refused requests, judges them by its
  validators and writes `crates/algoglyph-runtime/src/refusals.json` (`scripts/lib/refusals.mjs`).
  Two ids joined by `or` mean that one `throw` guards both. A request that breaks no precondition
  (an unknown field, the operation limit) names none. A crash of the script (`script_error`) names
  none either: the runtime cannot tell a request that breaks a precondition from a defect of the
  script. So a crash is a defect of the package, never its refusal, and a request the package lists
  as refused may not end in one. In `tests/requests.json`, `refused` is what the script says when it
  is run alone; where the schema refuses first, `schema` is what the tool says, and both are checked.
  A stale row is refused, and so is a `throw`
  of a package with several preconditions that no refused request of `tests/requests.json` reaches.
  `config/unnamed-preconditions.txt` lists the packages that were on their way to the trunk then
  and only shrinks: `node scripts/contract.mjs --base <rev>` refuses an id that the commit did not list.
- **A new package brings a refused request** (issue #56). `cases.json` has at least one whole
  `refused` request; `config/without-refused-requests.txt` lists the packages without one and only shrinks:
  `node scripts/contract.mjs --base <rev>` refuses an id that the commit did not list, and
  `npm run contract` takes out a package that has one now (`scripts/lib/refused-requests.mjs`).
- **Every id is real.** A validator, oracle, property or adapter id must exist in
  `src/contract/registry.mjs`; an unknown id is a schema error, not a wish.
- **Discovered, not listed (ADR 0032).** Registry entries live in `src/contract/<id>.mjs`;
  `src/contract/modules.generated.mjs` is derived by `npm run contract` and refused when stale;
  one id defined twice is an error. The IDE picture is chosen by trace adapter id
  (`src/contract/views/<adapter>.ts`), with a generic trace table as the fallback. Each contract
  declares its `walk` (the edit the browser gate plants, the property the oracle must name, the step
  word, the properties a lying check() must trip); a contract without it is refused. Negative
  controls run for every contracted package from its own data. `formal.case_theorems` states the
  reference cases to Lean in a derived file (Lean maturity level 4, output correspondence on those
  cases; never a claim about the Rhai).
- **The judge is outside the Rhai.** The oracle and properties are not read from `algorithm.rhai`;
  a `check()` that always returns true is caught by the oracle (`test/contract.test.ts`, and the
  browser audit runs the broken variants of `pedagogy.exercises`).
- **Immutable versions.** `contract.json` records the digest of each version's declarations in its
  history; changing the declarations without raising `contract.version` is refused, and so is a
  `contract.json` that does not match its sources.
- **Honest formal status.** The Lean file proves a model; `relation_to_rhai: model-only` says so
  and the IDE shows it. `bridged` requires `theorem rhai_refines_model`. A `sorry` is refused.
- **Honest runtime.** Live recompute re-executes the AST in the WASM worker; it is not a JIT and
  the UI and docs say so. A result shown beside an edited source it was not computed from is
  marked stale.
- **Every contract is a lesson.** The Academy (`#/book`) and `lessons.json` derive one lesson from
  each contract's `pedagogy`; a contract without an objective or an exercise fails the build
  (`scripts/lib/lessons.mjs`, `test/lessons.test.ts`), and a lesson is never listed by hand.
- **A rule needs a real validator.** A rule that says it is ENFORCED by a file, naming the file in
  backticks, must name an existing file that `scripts/verify-all.sh`, `.github/workflows/ci.yml` and `package.json` all run.

# Failure behaviour

`node scripts/contract.mjs` exits 1 and names each refusal. `--negative-control` plants each defect
above in a copy and requires the refusal. ENFORCED by `scripts/contract.mjs`. The MCP surface is
proved by a real SDK client: every contracted tool answers every reference case, the answer passes the
contract's oracle and equals the CLI's, and a request a validator refuses is refused; ENFORCED by `scripts/mcp-contract.mjs`.
A graph of typed algorithm nodes (`src/contract/_node.mjs`, derived from the capability and the compiled
contract, canonical and digest-checked) opens from a link at `#/graph?g=<code>`, is checked before it runs
and runs each package unedited in the browser; a doctored code and a binding that does not fit its port
are refused, in a real browser by ENFORCED by `scripts/graph-route-check.mjs`.

# Verification

`node scripts/contract.mjs` and `--negative-control` in `npm run verify` and CI;
`npx vitest run test/contract.test.ts test/contract-gate.test.ts test/refusals.test.ts test/refused-requests.test.ts`; the browser gate's `contract`
section (`node scripts/audit-ui.mjs --only contract`).
