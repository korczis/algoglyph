# Workflow links

A workflow built in the flow editor (`#/flow`) travels as a link. This is the practical guide;
the design and its reasons are in `docs/rfc/0002-flowlink-v2.md`, the decision in ADR 0014, the
measured sizes in `docs/flowlink-sizes.md`.

## Share a workflow

1. Open `#/flow`, pick an example or add nodes from the palette, connect ports, set parameters.
2. The address bar always holds the link of what is on screen. **Copy link** copies it.
3. Whoever opens it gets the same nodes, connections, parameters, seed and card positions,
   validated again before anything runs.

**Export JSON** saves the document (`algoglyph.graph/v1`) and **Import JSON** reads one. Use the
file when a graph is too large for a link: past the budget (`URL_BUDGET` in `src/flow/link.ts`)
Copy link refuses and says so.

## What a link carries

```text
#/flow?g=ag2.d.…&p=d.…&seed=4242&ui=d.…&h=…
```

| part | meaning |
| --- | --- |
| `g` | the topology: node ids, their types, the edges |
| `p` | the configuration: every parameter and each node's own state |
| `seed` | the seed, read by nodes that draw seeded data |
| `ui` | where the cards sit; leave it out and they are laid out for you |
| `h` | a check over `g` and `p`; a damaged link is refused instead of opening as something else |

A link never carries a table you attached. It carries the column names and units you approved,
because they are part of the graph; the rows stay in your tab. Opened elsewhere, the table node
waits for a CSV. A URL fragment is not sent to the server, and it is not secret: it is in the
address bar, the history and wherever you paste it.

## Change a parameter or the seed in the link

`seed` and `set.<node>.<parameter>=<value>` are yours to edit by hand:

```text
…&seed=100&set.keys.n=256&set.sort.kernel=mergesort-top-down
```

The node and parameter names are the ones the editor's inspector shows; `npm run flow -- nodes`
lists every node type with its parameters, ranges and options. A value outside its range or an
option the node does not offer is refused, never clamped. The editor folds overrides into `p`
the next time it writes the link.

## Identity

`npm run flow -- link hash <link|file>` prints the hashes of a workflow. Moving a card changes
`presentation` only. Changing a parameter changes `configuration` and `workflow`. Changing the
seed changes `workflow` only when some node reads the seed. A node's id is part of the identity:
a renamed node is another graph. A hash identifies a workflow; it does not prove who wrote it.

## What "reproducible" means here

| level | meaning |
| --- | --- |
| structural | the link decodes and the graph is valid |
| compatible | this build has every node the link uses, under the same contracts |
| deterministic | every input is present, so the same build computes the same values again |
| verified | a run here produced, bit for bit, the outputs the link recorded |

A **reproducible run link** records a finished run:

```sh
npm run flow -- preset sorting > sorting.json
npm run flow -- link encode sorting.json --run      # prints the URL, with ref=…
npm run flow -- link verify '<that URL>'            # runs it, compares, exits 1 if it differs
```

Opened in the editor, the status line says "Replay verified" or what differs. What it cannot
promise: GitHub Pages serves one build, so an old link runs on today's code (the verdict names
both builds when they differ); and values from transcendental functions may differ in their
last bits between JavaScript engines, in which case the comparison says so.

## Links that carry code

A function block travels whole: its Rhai source and its contract are in the link. Opening one shows
the graph and runs nothing of that code. The block waits, its Code tab shows the source, and **Allow
this code to run** starts it. The code has no network and no files, and is bounded in time and memory.
What was allowed is remembered in this browser by the digest of the source, so a changed source is
asked about again. The contract in a link is not believed: it is derived from the source again before
the first run, and a link whose contract differs is refused (ADR 0045).

## Command line

The page's codec and validator, headless (`scripts/flow.mjs`, `src/flow/cli.ts`):

```sh
npm run flow -- link encode <file|->  [--no-ui] [--pinned] [--codec j|d] [--run] [--trust] [--base <url>]
npm run flow -- link decode <url>     # the document the link carries
npm run flow -- link inspect <url|file>   # parts, sizes, hashes, each node's capability, the level
npm run flow -- link hash <url|file>
npm run flow -- link verify <url> [--trust]
npm run flow -- run <file|-> [--side <node>=<csv file>] [--trust]   # run a document; --side attaches a csv node's table, which no link carries; --trust runs the code of its function blocks
npm run flow -- function <file|->     # a Rhai source as a function block, its ports derived
npm run flow -- sizes [--markdown|--timings]
```

Every answer is JSON. A refusal is `{ "ok": false, "code": …, "errors": […] }` and exit 1; the
codes are the ones in the RFC's decoding table. `--pinned` leaves out parameters at their
default and names the digest of those defaults: shorter, and refused by a build whose defaults
changed.

## Agents and MCP

An agent proposes a graph document; the validator decides. `npm run flow -- nodes` is the
discovery surface (types, ports with units, parameters), `check -` validates a proposal from
standard input, `link encode -` turns an accepted one into a link a person opens, and `run -`
or `link verify` executes it headless. Nothing an agent writes is trusted: an unknown node
type, port, unit or parameter is refused by name.

The site is static: it is not an MCP server and a link never calls one. The native `algoglyph`
binary serves the registry's capabilities over MCP as a local process (ADR 0013,
`docs/ARCHITECTURE.md`); those capabilities are single computations with their own contracts.
A whole workflow runs in the TypeScript runtime, in the page or through `npm run flow`.

## When a link is refused

| the editor says | cause |
| --- | --- |
| `FlowLink version N; this build reads versions 1 and 2` | a link from a newer format |
| `the link's check … does not match what it carries` | the link was cut or changed on the way; ask for it again or for the JSON |
| `the part is not base64url`, `not UTF-8`, `not JSON` | a damaged part |
| `inflates past … bytes`, `more than … nodes`, `a link is at most …` | over the document limits (`LIMITS` in `src/flow/graph.ts`) or the query limit |
| `no node type …`, `has no parameter …`, `… is outside …` | the graph names something this build does not have, or a value out of range |
| `left out parameters equal to their defaults` | a `--pinned` link and a build with other defaults |
| `names no seed` | a version 2 link always names its seed |

A refused link is never opened as another workflow. The editor raises an alert with the reason
that stays until you dismiss it; the first example is on the canvas and does not run, and the
address bar keeps the refused link, until you run the example or edit. A key the build does not
read, such as a mistyped `sett.keys.n`, does not refuse the link: the status line names it and
nothing is applied from it. A value between two steps of a control (`set.keys.n=63.6`) is
refused with the nearest step.
