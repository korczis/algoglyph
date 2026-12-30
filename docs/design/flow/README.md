# The flow studio: references and what is derived

The owner's reference screens for `#/flow` (uploaded 2026-12-09) and, for each, the route that
answers it, what it shows and where every value on it comes from. A screen is *shipped* when it is
on `main`, deployed, and checked by the browser gate (`scripts/audit-ui.mjs --only flow`, its
studio checks in `scripts/lib/audit-flow-studio.mjs`); until then it is *planned*, with the data
it will read named here.

The design language is the site's Flowbite Pro theme with four studio tokens in
`src/styles/app.css` (`--color-studio-ground`, `-panel`, `-raised`, `-line`): a deep navy ground,
panels a step lighter with fine lines, cyan for the primary action (Run), violet for selection,
small radii, a dot-grid canvas (`.flow-canvas`), typed ports whose colour, dash and shape all say
the kind of value, a thin icon rail, and the breadcrumb `algoglyph / Flow / <screen>`. In the
light theme the same roles take the theme's light grounds.

| Reference | Screen | Route | Status | Derived from |
|-----------|--------|-------|--------|--------------|
| [ref-02](ref-02.jpg), [ref-09](ref-09.jpg), [ref-11](ref-11.jpg) | Studio shell and Flow Manager | `#/flow` | shipped | below |
| [ref-03](ref-03.jpg) | Workflow Registry | `#/flow` | planned | the examples (`src/flow/presets.ts`) and the MCP tools (`mcp/tools.json`) |
| [ref-04](ref-04.jpg) | MCP Connection | `#/mcp` | shipped (issue #57) | only what exists: `connectionOptions()` (`src/mcp-routes/connection.ts`) over the server card's transports, each with its live state: the install line and manifest (stdio), the service worker's `POST /mcp`, `document.modelContext` and the tools registered on it (WebMCP); no fake *Connect*; `scripts/webmcp-check.mjs` checks each against its source |
| [ref-05](ref-05.jpg) | Tool Contract | `#/mcp?tool=<name>` | planned | the tool schemas and native example replies; Test Call through the same `POST /mcp` |
| [ref-06](ref-06.jpg) | Types & Components | `#/flow`, the library's Types tab | shipped | `KINDS` and the port types (`src/flow/types.ts`), `typeSystem()` and `signature()` (`src/flow/studio-model.ts`), and `canConnect()` |
| [ref-07](ref-07.jpg) | Run Inspector | `#/flow`, dock's Run tab | shipped in part | `timeline()` of the runtime's `Execution`: order, status, time and reuse per node on one axis. Not yet: per-node input and output previews |
| [ref-08](ref-08.jpg) | Share & Restore | `#/flow`, Share menu | shipped in part | the link (`encodeLink`), Copy link, Export and Import JSON; Restore: a pasted link decoded by `decodeLink`, previewed by `docSummary()` (nodes, edges, ports, parameters), opened only on request. Not yet: versions, include toggles |
| [ref-10](ref-10.jpg) | From intent to result | `#/workflow` | planned | the workflow screen (`src/workflow/`) |

## Studio shell and Flow Manager (`#/flow`)

The studio fills the viewport while `#/flow` is open: `body.studio-open` hides the site's top
bar, sidebar and footer; Escape (once nothing else is open) or the close button returns to the
collection, and Back returns to the studio. The graph stays in the address bar as a FlowLink.

- **Top bar.** The breadcrumb, the example picker, Undo and Redo, the pane toggles, the theme,
  Share (copy the link, Export JSON, Import JSON), Run (every node again, nothing reused), Stop
  (cancels the run in flight) and Leave.
- **Icon rail.** The neighbouring routes: the collection, the Flow Manager, `#/workflow`, `#/mcp`.
- **Block library** (left). Its groups (Sources, Processors, Views), tiles, counts and search
  are `library()` in `src/flow/studio-model.ts` over the node registry (`REGISTRY`); a derived
  node shows how many catalogue kernels it runs, and the search also finds a node by the title
  of a kernel it runs. Click a block to add it, or drag it onto the canvas. A starred block is
  listed first under Favorites; the list is this browser's (`localStorage`, kept by
  `src/main.ts`, never by `src/flow/`) and never travels in a link. The catalogue coverage
  panel sits at its foot.
- **Types & Components** (the library's Types tab, ref-06). `typeSystem()` lists every kind a
  port carries (`KINDS` in `src/flow/types.ts`: Series, Points, Table, Readouts, Number), what it holds,
  the blocks whose outputs make it and whose inputs take it; choosing a kind marks its ports on
  the canvas until Escape. The inspector's Info tab prints the block's type schema
  (`signature()`: inputs, the outputs the checker resolved, parameters). A connection the type
  system refuses is an alert: what was asked, `Expected:` and `Got:` types, and `canConnect()`'s
  reason; no edge is added, and Escape cancels it.
- **Canvas** (centre). Cards with typed ports on one SVG cable layer, zoom, fit, auto layout,
  panning by dragging the background (a canvas that fits needs none, and a drag on it moves
  nothing; the pan ends with the button), and a minimap (from 768 px) whose frame is the part of the canvas in view.
- **Inspector** (right). Parameters are `fields()` of the selected node's parameter schema;
  I/O lists its ports with the type the graph resolved and the connections `canConnect()` allows;
  Info names the block, its node type, its level (declared or derived) and its catalogue entry.
- **Code** (the inspector's first tab on a function block, ADR 0045). The site's Rhai editor over the
  block's source: highlighting, completion of the request's fields, the first error underlined,
  Format. 300 ms after the last key the contract is derived; one that holds changes the ports, the
  controls and the run, and the status line counts them and names each connection the new types no
  longer fit. While the text does not hold, the block runs its last working version. One sitting at
  the editor is one Undo. Code that came with a document is read-only under **Allow this code to
  run**. The editor is loaded with the first function block opened, and expands to the full screen.
- **Dock** (bottom). Results: one card per view node with its chart, scatter, readouts or CSV
  export (`Save N rows as CSV`, the series the runtime holds, axis and value each headed with
  its unit). Full screen puts a chart or a scatter in the Fullscreen API; where a browser has
  none for an element (Safari on an iPhone) or refuses it, the result is maximised over the
  studio with its own Exit button, and Escape leaves either without leaving the studio. Log: `runLines()` of every run (the revision, each node in execution order, ran or
  reused or waiting or failed with the reason, a summary) and every change the store committed.
- **Run.** The dock's Run tab lays the last run out on one time axis: the runtime runs one node
  at a time in execution order, so each bar starts where the nodes before it ended, a reused
  node takes no time, and a click on a row selects its node.
- **Narrow screens.** Below 1024 px the library and the inspector are drawers over the canvas,
  one at a time, closed by Escape or the backdrop; nothing scrolls sideways.
- **Your table.** A `csv` node reads a file chosen in its inspector (or pasted text) in this tab
  only, up to 256 KB: the header proposes a schema, every unit `1` until the reader declares it,
  and nothing runs before the schema is approved. A link carries the schema, never the table;
  `npm run flow -- run <doc> --side csv=<file>` runs the same graph on the same file.
- **Share & Restore.** The Share menu copies the graph's link, exports and imports it as JSON
  (a document over 64 KB is refused unread), and restores a pasted link: the link's own decoder reads it, the menu previews what it holds
  (nodes, edges, ports, parameters, every node by title) and opens it only on request; a
  refused link is said with the decoder's reason and opens nothing.
- **Status bar.** It says the last act: what an edit, a restore or an import did, or why it was
  refused. A refusal is about the act refused, so the next edit or Run lets it go: the bar never
  shows a refusal beside the run of a graph it is no longer about.
- **Keys.** Ctrl/⌘+K or `/` finds a block, Ctrl/⌘+Z and Shift+Ctrl/⌘+Z undo and redo, Delete
  removes the selected node, Escape steps back one level at a time.

The gate checks all of it at 390 and 1440 px in both themes, against the command line's own
registry and runtime (`scripts/flow.mjs nodes`, `run -`): the library equals the registry, each
node's fields equal its schema, and a parameter edited on the page computes the R² the runtime
computes for the page's own link; after a refused import, a run, an edit and a restored link
(after a refused one) each leave no refusal in the status bar. `scripts/lib/audit-flow-files.mjs` attaches a CSV file and
checks that the export saves what `flow run --side` computes for the page's link and the same
file, that a file over either limit is refused unread, that Full screen enters the Fullscreen
API and, with the API taken away, maximises with a focused exit, and that a drag on a canvas
that cannot scroll moves nothing and ends with its button. `scripts/lib/audit-flow-types.mjs`
checks the Types tab against `flow nodes` (every kind, the blocks that make and take it), the
marks against the ports' kinds, a type schema against `flow check`, and a refused connection's
alert against the reason `flow check` gives for the same edge.
