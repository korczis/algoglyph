# RFC 0002 — FlowLink v2: portable, versioned and content-addressable workflow links

Status: implemented. The canonical form (`src/flow/canon.ts`), the version 2 wire with codecs
`j` and `d`, separated configuration and seed, explicit overrides, the link check, bounded
decoding and version 1 compatibility (`src/flow/link.ts`), content identity
(`src/flow/identity.ts`) and reproducibility levels (`src/flow/repro.ts`) are enforced by
`test/flow-canon.test.ts`, `test/flow-link.test.ts`, `test/flow-link-v1.test.ts`,
`test/flow-identity.test.ts` and the browser gate's `flow` section. The editor's share panel and
the product page are not part of this RFC's code yet (§14). ADR 0014 records the decision; ADR
0011 and rule `project.typed-flow` stay as they are. Guide: `docs/FLOWLINK.md`.

Examined: `origin/main` at b5c14bfc5c0ce42068aca195c8ded4e2d24b21aa on 2026-12-08. Every claim
names the file it rests on.

## 1. Problem

A flow is a typed, validated document (`algoglyph.graph/v1`, `src/flow/graph.ts`). Its link,
version 1, is the whole document as one base64url token: `#/flow?g=<token>`. That link works and
stays. Four things it cannot do:

- **Tell a moved card from a changed computation.** The token mixes the editor's coordinates
  with parameters and edges, so two links to the same computation differ, and nothing can say
  "this is the workflow you were sent".
- **Vary a configuration.** Changing one parameter or the seed means decoding, editing and
  re-encoding the whole document; a person cannot write `n=256` into a link.
- **Stay short.** base64url of verbose JSON grows by a third over text that is already
  repetitive.
- **Say what it promises.** A link opened next month runs on whatever build GitHub Pages serves
  then. Version 1 says nothing about that.

## 2. What version 1 is, and stays

`encodeGraph()` writes base64url of `serialiseGraph()`; `decodeGraph()` bounds the token, decodes
it strictly as UTF-8 and hands the text to `parseGraph()`, the importer. A `g` without a dot is
version 1, now and later: `decodeLink()` passes it to `decodeGraph()` unchanged.
`test/fixtures/flow/v1-links.json` freezes the link of every example as written before version
2 existed; `test/flow-link.test.ts` opens each one. A fixture that stops opening means a node
type, port or parameter was removed: the remedy is a migration in `graph.ts`, never a new
fixture.

## 3. Design in one line

```text
FlowLink v2 query → bounded decode → canonical parts → reconstructWorkflow()
                 → parseGraph() → check() → FlowStore → Runtime
```

Version 2 is a transport. The model in memory is still `GraphDoc` v1, the validator is still
`check()`, the executor is still `Runtime`; `src/flow/link.ts` contains no rule about ports,
units or cycles and runs nothing.

## 4. Canonical form (`src/flow/canon.ts`)

A document is split into four concerns, each with one canonical text:

| concern | holds | function |
| --- | --- | --- |
| topology | node ids with their types, edges between ports | `canonicalTopology` |
| configuration | every parameter of every node at its effective value, and node-owned state | `canonicalConfiguration` |
| seed | the graph's seed; `null` in the execution view when no node declares `seeded` | `canonicalExecution`, `seedMatters` |
| presentation | card positions in whole pixels | `canonicalPresentation` |

`canonicalJson()` is the one writer: object keys sorted by code unit at every depth, nodes by id,
edges by source then target, `-0` written as `0`, numbers as ECMAScript writes them (the
shortest text that reads back to the same double), no whitespace. It throws on a non-finite
number, an `undefined`, a string that is not well-formed Unicode and anything that is not plain
data. It never repairs.

Rules that decide identity:

- **Effective values.** A parameter left out and the same parameter written at its default are
  one configuration. A range value is snapped to its control's grid by the same `paramValue()`
  an import passes, so float noise around a grid value is that value; a value the contract
  refuses throws.
- **Ids are identity.** A node id is part of the topology. Two graphs that differ only in ids
  are two graphs; no graph isomorphism is computed or claimed.
- **Strings are exact.** No Unicode normalisation: a column key has to stay the header it names.
- **Presentation never computes.** Moving a card changes `canonicalPresentation` and nothing in
  `canonicalExecution`.

## 5. The wire

```text
#/flow?g=ag2.<codec>.<topology>&p=<codec>.<configuration>&seed=<n>&ui=<codec>.<presentation>
       &h=<check>[&set.<node>.<parameter>=<value>]…
       [&ref=<workflow>.<contract>.<outputs>.<build>][&in.<node>=<digest>]…
```

| key | schema | carries | required |
| --- | --- | --- | --- |
| `g` | `algoglyph.flowlink-core/v2` | `{schema, nodes: [{id, type}], edges: [{from: [node, port], to: [node, port]}]}` | yes |
| `p` | `algoglyph.flowlink-params/v1` | `{schema, nodes: {<id>: {params?, state?}}, base?}` | when a node has a parameter or state |
| `seed` | — | a decimal integer from 1 | yes |
| `ui` | `algoglyph.flowlink-ui/v1` | `{schema, at: {<id>: [x, y]}}` | no: without it the cards are laid out by `layout()` |
| `set.<node>.<key>` | — | one parameter as text, applied over `p` | no |
| `h` | — | sixteen hex digits of SHA-256 over what `g` and `p` carry | no; written by the encoder |
| `ref` | — | a recorded run: workflow hash, contract hash, outputs hash (sixteen hex digits each) and the build | no: a reproducible run link |
| `in.<node>` | — | sixteen hex digits of the digest of the text that run had attached to a provider | no |

`ag2` is the link version; the schema inside each part is that part's own version, so the
configuration format can move without touching the topology format. A codec is one lower-case
letter: `j` is the part's canonical JSON as UTF-8, then base64url without padding; `d` is §10. The encoder
tries every codec it knows and writes the shortest token, the first in a fixed order on a tie,
so one document always gives one query (`encodeLink`).

The types, ports, options, defaults and bounds a part is checked against are the registry's
(`src/flow/nodes.ts`, derived from the catalogue); the wire names them and defines none.

### Configuration: explicit by default, pinned on request

`encodeLink(doc, reg)` writes every parameter of every node. A default that changes in a later
build then cannot change what the link computes. `encodeLink(doc, reg, { defaults: 'pinned' })`
leaves out the parameters that equal their default and adds `base`, sixteen hex digits of
SHA-256 over the canonical defaults of the node types used (`defaultsDigest`). A build whose
defaults give another digest refuses the link (code `defaults`): it cannot know which values
were meant. State is always written. The trade-off is size against durability, and the choice is
visible in the link.

When an explicit link does not name a parameter (the node gained it after the link was written)
the default applies and `decodeLink` reports it in `defaulted`; the editor says which
parameters those are. Nothing is filled in silently.

### Precedence

Lowest first: the contract's defaults, the configuration in `p`, the explicit overrides
`set.<node>.<key>`. An override is text read as the kind its parameter declares (a decimal
number, `true`/`false`, an option) and validated by the same `paramValue()`; a value out of range
is refused, never clamped, and a value between two steps of its control is refused with the
nearest step, never snapped. A version 1 link takes the same overrides over its document. One
topology therefore carries many configurations:

```text
…&seed=42                                                  quicksort, 64 keys, seed 42
…&seed=42&set.sort.kernel=mergesort-top-down&set.keys.n=256
…&seed=100&set.keys.n=256
```

The editor folds overrides into `p` the next time it writes the link.

## 6. Decoding is a bounded pipeline

`decodeLink()` treats the query as hostile and checks in order of cost; each step has a code a
caller can branch on (`LinkErrorCode`):

| step | refusal code |
| --- | --- |
| the whole query is at most `QUERY_LIMIT` characters, before it is parsed | `size` |
| a graph is present | `no-graph` |
| token syntax, a part named once | `syntax` |
| link version, part schema | `version` |
| codec known | `codec` |
| encoded and decoded size, bounded inflation, node and edge counts (`LIMITS` of `graph.ts`, not a copy) | `size` |
| base64url with one spelling per payload (no dropped trailing bits), strict UTF-8 | `encoding` |
| JSON without a reviver, no byte order mark | `json` |
| nesting depth | `depth` |
| exact shape of each part: no unknown key | `shape` |
| seed | `seed` |
| the check `h` against what `g` and `p` carry | `digest` |
| pinned defaults digest | `defaults` |
| ids, types, ports, parameters, state, cycles: `parseGraph()` and `check()` | `graph` |

`QUERY_LIMIT` is three parts at their cap plus room for the seed and overrides, so a refusal
costs the same whatever a link was padded with; under it, decoding is linear in the query.

A refused link is never opened as some other workflow. The editor raises an alert with the
reason that stays until it is dismissed; the first example is on the canvas and does not run,
and the address bar keeps the refused link, until the reader acts. Nothing a link says is
dropped silently: query keys the build does not read (a mistyped `sett.keys.n` among them) are
returned in `ignored`, obeyed by nothing, and named in the editor's status line.
Parts are copied into objects without a prototype; a key such as `__proto__`
is an unknown node or parameter and is refused as one. Nothing in a link is evaluated or names
code to load (`test/flow-boundaries.test.ts` holds `canon.ts` and `link.ts` to the headless
rules: no DOM, network, storage or code loading).

## 7. Privacy

Rule `project.user-data-stays-local` applies unchanged. `encodeLink` reads the document only;
text a reader attached lives in the tab's memory (`studio.ts` `sides`) and has no path into it.
The link of a graph with a table carries the schema the reader approved (column keys and units),
never a value. A plain link carries no digest either. A reproducible run link (§12) may name the
digest of the attached text (`in.<node>`), so that someone who has the same file can attach it
and compare; a digest identifies data to those who hold it and carries none of it. A link opened
elsewhere shows the table node waiting for a CSV. A URL fragment is not sent to the server, and it is not a secret: it is in the address bar, in
history and wherever the link is pasted.

## 8. The editor

`src/flow/studio.ts` opens either version through `decodeLink` and writes version 2 into the
address bar (debounced, `history.replaceState`, no navigation) and on Copy link. Export and
import stay the version 1 document: the file format did not change.

## 9. Test matrix

| area | test |
| --- | --- |
| canonical text, refusals | `test/flow-canon.test.ts` `canonicalJson` |
| listing permutations, seeded variants of every example | `canonical parts do not depend on the listing` |
| identity boundaries: moved card, changed kernel, seed where it matters, ids, defaults, grid, state | `identity boundaries` |
| precedence, variants, refused overrides, layout without `ui` | `reconstructWorkflow` |
| version 1 fixtures, export and import, routes | `test/flow-link.test.ts` `version 1 links stay readable` |
| wire of the sorting example, round trips, cross-format equivalence | `version 2: separate parts, one workflow` |
| pinned defaults and their refusal | `pinned defaults` |
| malformed and hostile links, by code | `a link is untrusted` |
| a reader's table | `a reader's table never enters a link` |
| a reopened link against an independent sort; incremental re-runs | `a reopened link computes what was shared` |
| the query limit, unread keys, version 1 overrides, off-step overrides, one token per payload | `test/flow-link-hardening.test.ts` |
| codec `d`: frozen bytes, an independent inflater, a bomb, truncation | `test/flow-identity.test.ts` `codec d` |
| frozen version 2 links; the check | `frozen version 2 links stay readable`, `the check` |
| hashes against `node:crypto`; what moves each one; capabilities | `content identity`, `the outputs of a run` |
| levels, the frozen run link, tampered references, missing and other data | `reproducibility levels are derived` |
| budget, synthetic graphs, the sizes document | `the URL budget` |
| the command line | `the command line` |
| a real browser: write, the clipboard's content, reopen in a clean context, overrides on both versions, unread keys named, refusals as alerts that run nothing and keep the address bar, replay, a long link, the budget | `scripts/lib/audit-flowlink.mjs` |

## 10. Compression: codec `d`

Canonical JSON, raw DEFLATE, base64url. The compressor is `fflate`, pinned to one exact version
in `package.json`, at level 9, primed with a dictionary of the wire's own words: the three
schema ids and the keys of the three parts (`CODEC_DICTIONARY` in `link.ts`). The dictionary
names no node type, port or parameter, so the registry can change without touching the codec.
Compressor, options and dictionary together are the codec: changing any of them is a new letter.

- **Deterministic.** `fflate` is pure JavaScript with no platform dependency, so the same text
  gives the same bytes in every engine. `test/fixtures/flow/v2-links.json` freezes the token of
  every part of every example; `codec d` in `test/flow-identity.test.ts` re-encodes each one and
  compares bytes.
- **Not private to one implementation.** The same test inflates every frozen token with
  `node:zlib` and the dictionary, and decodes a stream `node:zlib` wrote at another level.
- **Bounded.** Inflation writes into a buffer of `LIMITS.bytes + 1` that is never grown. A part
  that would inflate past the limit is refused with code `size`; the test's stream expands to
  thirty-two mebibytes and stores none of it.
- **Chosen per part.** The encoder writes the shorter token, `j` on a tie.

Measured sizes of every example and of three seeded graphs the examples do not reach
(parameter-dominated, state-heavy, at the node limit) are in `docs/flowlink-sizes.md`, written
by `npm run flow -- sizes --markdown` and refused by a test when stale. Codec `j` alone is about
the size of version 1; `d` is what shortens a link. `npm run flow -- sizes --timings` prints
this machine's encode, decode and hash times; they are a few milliseconds at the node limit and
are not written into any document.

**Budget.** The site shares a link of at most `URL_BUDGET` characters, the whole URL. Past it
Copy link refuses, says the length and points to Export JSON: chat tools, mail and proxies cut
long URLs, and a cut link is a refused link. There is no shortener and no store; a hash cannot
fetch a graph from nowhere. The browser gate opens a link that uses most of the budget.

## 11. Content identity (`src/flow/identity.ts`)

SHA-256 over canonical text, each tested against `node:crypto`:

| hash | over | changes when |
| --- | --- | --- |
| `topology` | `canonicalTopology` | a node, its type, an id or an edge changes |
| `configuration` | `canonicalConfiguration` | an effective parameter or node-owned state changes |
| `workflow` | `canonicalExecution` | topology, configuration, or the seed when a node reads it |
| `presentation` | `canonicalPresentation` | a card moves; nothing else moves it |
| `contractHash` | each node's typed surface as configured | a port, a parameter contract or the entry a node runs changes |
| `executionHash` | workflow, input digests, contract | any of the three |
| `outputsHash` | every output of a finished run, bit for bit | the run computes another value |

A node's surface leaves out the options of a family node's kernel choice and keeps the chosen
entry, so an entry going live elsewhere in the catalogue does not change the contract of a graph
that does not use it. `capabilities()` reads, per node, its level (declared or derived), the
catalogue entries it runs, how it depends on the outside (pure, seeded, external input) and its
contract hash; nothing is typed in. A link shows sixteen hex digits; the tools print the whole
hash. A hash identifies. It is not a signature and proves nothing about who wrote a link. The
runtime's incremental cache keeps its own in-memory fingerprints (`runtime.ts`), unchanged.

The check `h` is separate from identity on purpose: it covers what `g` and `p` carry, as
carried, so it does not depend on the registry, and it leaves the seed and the overrides outside,
because those are the part of a link a person may edit.

## 12. Reproducibility (`src/flow/repro.ts`)

Idempotence, determinism, replay, content identity and bitwise equality are different facts.
`assess()` derives four levels and stops at the first that does not hold:

| level | holds when | fails with |
| --- | --- | --- |
| structural | the link decodes and the graph validates | (a refused link is not opened) |
| compatible | this build has every node type, the link named every parameter, and the contracts are the ones a reference names | the defaulted parameters, or both contract hashes |
| deterministic | every provider that reads attached text has it, and no node failed | the nodes that wait for data |
| verified | a run here produced the outputs hash the link recorded | "another workflow", "other data", or both output hashes |

"Verified" is never shown without an actual run and a recorded reference: without a reference
the check reads "records no reference run", before a run "nothing to compare yet". A
reproducible run link is a link plus `ref`, made by `npm run flow -- link encode --run` from a
finished run (`referenceOf`). The editor judges a `ref` once its first run of the opened graph
finishes and says the verdict in its status line; `npm run flow -- link verify` does the same
and exits 1 when a recorded run is not reproduced.

Limits stated where they apply:

- **One build.** GitHub Pages serves the current build. An old link runs on new code. `ref`
  names the build it was made with; the verdict says when this build is another one. A link
  cannot summon old code.
- **Floating point.** Sorted integer keys and operation counts are exact in every engine. Values
  from transcendental functions may differ in their last bits between JavaScript engines; a
  bitwise comparison then says "computes other values", which is true.
- **Contracts are not code.** A contract hash covers a node's typed surface, not its
  implementation. The outputs hash is what notices a changed kernel.
- **The executor is TypeScript.** The flow's nodes run in the page's TypeScript runtime and in
  the same runtime headless. The Rust and WebAssembly capabilities of ADR 0013 are another
  surface; no flow node runs through them, and no cross-runtime equivalence is claimed here.
- **External data.** A link never carries a reader's table. Without it the graph is not
  deterministic here, and says which node waits.

## 13. Rejected

- **A new document schema.** It would be a second source of truth beside `algoglyph.graph/v1`
  and a second validator within a release.
- **One opaque token for everything.** Shorter by the base64 framing of three parts, but a
  configuration could not vary without re-encoding, and a moved card would change the one token.
- **Graph isomorphism for identity.** Costly, and ids are how intents, undo and views address a
  node; a renamed node is a different document.
- **A URL shortener or a content-addressed store.** There is no backend; a hash cannot fetch a
  graph from nowhere. Past the URL budget the answer is the exported JSON file.
- **A binary format (CBOR, a custom layout).** Not before measurements show JSON with DEFLATE is
  not enough.
- **Clamping out-of-range values**, as plate links do (`src/core/share.ts`). A plate link redraws
  a picture; a workflow link claims a computation, so a value outside the contract is refused.

## 14. Not in this RFC's code yet

- The editor's share panel (identity, level, sizes, a button for a run link) and the product
  page. The editor already reads and writes links and says a run link's verdict.
- A capability that runs through the Rust registry as a flow node. When one exists, its
  identity joins `capabilities()` from the registry's manifest; it is not listed by hand.
