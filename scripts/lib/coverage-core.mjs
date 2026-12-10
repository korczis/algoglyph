// Line coverage of changed code, from V8's block coverage of the browser gate (scripts/coverage.mjs):
// the pure parts, each tested on its own (test/coverage-gate.test.ts). No dependency: a source
// map's mappings are decoded here, and a run is kept as sorted intervals of the bytes V8 counted.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const DIGIT = new Map([...B64].map((c, i) => [c, i]));

function vlq(segment) {
  const out = [];
  let value = 0;
  let shift = 0;
  for (const c of segment) {
    const d = DIGIT.get(c);
    if (d === undefined) throw new Error(`a source map's mappings hold ${c}, which is not base64 VLQ`);
    value += (d & 31) * 2 ** shift;
    if (d & 32) shift += 5;
    else {
      out.push(value % 2 ? -(value - 1) / 2 : value / 2);
      value = 0;
      shift = 0;
    }
  }
  return out;
}

/** A source map's `mappings`, decoded to [generated line, generated column, source, original line], all 0-based. */
export function decodeMappings(mappings) {
  const out = [];
  let source = 0;
  let line = 0;
  const lines = mappings.split(';');
  for (let g = 0; g < lines.length; g++) {
    let column = 0;
    for (const s of lines[g].split(',')) {
      if (!s) continue;
      const f = vlq(s);
      column += f[0];
      if (f.length < 4) continue;
      source += f[1];
      line += f[2];
      out.push([g, column, source, line]);
    }
  }
  return out;
}

/**
 * The bytes of one script V8 counted as run, as sorted [start, end) intervals. Block coverage
 * nests ranges (a function, its blocks, the functions inside it), and the innermost range that
 * holds a byte gives its count; painting ranges outermost first does exactly that.
 */
export function executed(length, functions) {
  const ranges = functions.flatMap((f) => f.ranges).sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  const bits = new Uint8Array(length);
  for (const r of ranges) bits.fill(r.count > 0 ? 1 : 0, Math.min(r.startOffset, length), Math.min(r.endOffset, length));
  return intervals(bits);
}

/** The runs of set bytes, as [start, end) intervals. */
export function intervals(bits) {
  const out = [];
  let start = -1;
  for (let i = 0; i <= bits.length; i++) {
    const on = i < bits.length && bits[i] === 1;
    if (on && start < 0) start = i;
    else if (!on && start >= 0) { out.push([start, i]); start = -1; }
  }
  return out;
}

/** Two interval lists merged into one: a byte any run counted. */
export function union(a, b) {
  const all = [...a, ...b].sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [s, e] of all) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

/** Whether a byte lies in one of the sorted intervals. */
export function within(runs, offset) {
  let lo = 0;
  let hi = runs.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offset < runs[mid][0]) hi = mid - 1;
    else if (offset >= runs[mid][1]) lo = mid + 1;
    else return true;
  }
  return false;
}

/** The lines a `git diff --unified=0` adds or changes, by file, on the new side (1-based). */
export function changedLines(diff) {
  const out = new Map();
  let file = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) { file = line.startsWith('+++ b/') ? line.slice(6) : null; continue; }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!h || !file) continue;
    const start = Number(h[1]);
    const n = h[2] === undefined ? 1 : Number(h[2]);
    if (!out.has(file)) out.set(file, new Set());
    for (let i = 0; i < n; i++) out.get(file).add(start + i);
  }
  return out;
}

/**
 * Every original line a built chunk holds code of, and whether any run counted it: for each chunk
 * its code, its source map (sources relative to the repository) and the intervals a run counted
 * (none when no page loaded it). A line no mapping reaches is not code: a type, a comment, a brace.
 */
export function lineHits(chunks) {
  const hits = new Map();
  for (const { code, map, ran } of chunks) {
    const starts = [0];
    for (let i = 0; i < code.length; i++) if (code.charCodeAt(i) === 10) starts.push(i + 1);
    for (const [g, column, source, line] of decodeMappings(map.mappings)) {
      const file = map.sources[source];
      if (!file) continue;
      if (!hits.has(file)) hits.set(file, new Map());
      const lines = hits.get(file);
      const hit = Boolean(ran) && within(ran, (starts[g] ?? 0) + column);
      lines.set(line + 1, lines.get(line + 1) || hit);
    }
  }
  return hits;
}

/** A path glob (`*` within a folder, `**` across folders) as a regular expression. */
export function glob(pattern) {
  const re = pattern.split('**').map((part) => part.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*');
  return new RegExp(`^${re}$`);
}

/** The files a verdict judges: src/, scripts only (no declarations). */
export const JUDGED = /^src\/.*\.(ts|js|mjs)$/;

/**
 * The verdict on the changed lines of the judged files: each line of code no run counted is
 * untested; a changed line of code in a file no chunk holds is unmeasured (`code` gives, for such
 * a file, the lines its own transpilation has code on; a line it lacks is a type or a comment);
 * an exempted file is listed with its reason.
 */
export function judge(changed, hits, exempt = [], judged = JUDGED, code = new Map()) {
  const verdict = { tested: 0, untested: [], unmeasured: [], exempted: [] };
  for (const [file, lines] of [...changed].sort(([a], [b]) => a.localeCompare(b))) {
    if (!judged.test(file) || file.endsWith('.d.ts')) continue;
    const ex = exempt.find((e) => glob(e.path).test(file));
    if (ex) { verdict.exempted.push({ file, lines: lines.size, reason: ex.reason }); continue; }
    const known = hits.get(file);
    if (!known) {
      const own = code.get(file);
      const left = [...lines].filter((l) => !own || own.has(l)).sort((a, b) => a - b);
      if (left.length) verdict.unmeasured.push({ file, lines: left });
      continue;
    }
    for (const line of [...lines].sort((a, b) => a - b)) {
      if (!known.has(line)) continue;
      if (known.get(line)) verdict.tested++;
      else verdict.untested.push({ file, line });
    }
  }
  return verdict;
}
