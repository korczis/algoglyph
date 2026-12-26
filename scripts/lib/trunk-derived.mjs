// Trunk-owned derived outputs (ADR 0035, rule project.trunk-derived): what they are, read from
// config/trunk-derived.yaml, and the pure judgements over them. scripts/trunk-derived.mjs runs them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';

export const CONFIG = 'config/trunk-derived.yaml';

/** The configuration at `root`, refused when it lacks a branch prefix or a generator is incomplete. */
export function loadConfig(root) {
  const cfg = parseYaml(readFileSync(join(root, CONFIG), 'utf8'));
  if (typeof cfg?.branch !== 'string' || !cfg.branch) throw new Error(`${CONFIG}: no branch prefix`);
  if (!Array.isArray(cfg.generators) || !cfg.generators.length) throw new Error(`${CONFIG}: no generators`);
  for (const g of cfg.generators) {
    for (const k of ['name', 'write', 'check']) if (!g[k]) throw new Error(`${CONFIG}: a generator has no ${k}`);
    g.outputs ??= [];
  }
  return cfg;
}

/** Every trunk-owned file path (whole files; a regions file is not one of them). */
export const outputs = (cfg) => cfg.generators.flatMap((g) => g.outputs);

/** The regions files and their markers. */
export const regionFiles = (cfg) => cfg.generators.map((g) => g.regions).filter(Boolean);

/**
 * Where the derived regions of `text` are: { name, start, end } with the body text.slice(start, end)
 * between `<begin><name> -->` and `<end><name> -->`. A begin without its end is a region named
 * `!<name>` holding the rest of the text, so a broken marker is a change like any other.
 */
export function spans(text, { begin, end }) {
  const out = [];
  let at = 0;
  for (;;) {
    const i = text.indexOf(begin, at);
    if (i < 0) return out;
    const close = text.indexOf(' -->', i);
    const name = text.slice(i + begin.length, close < 0 ? undefined : close);
    const j = close < 0 ? -1 : text.indexOf(`${end}${name} -->`, close);
    if (j < 0) { out.push({ name: `!${name}`, start: i, end: text.length }); return out; }
    out.push({ name, start: close + 4, end: j });
    at = j + 1;
  }
}

/** The derived regions of `text`: name -> body. */
export const regions = (text, markers) => new Map(spans(text, markers).map((s) => [s.name, text.slice(s.start, s.end)]));

/** `text` with each region's body replaced by `fill(name)`: the authored part when fill is empty. */
function rewrite(text, markers, fill) {
  let out = '';
  let at = 0;
  for (const s of spans(text, markers)) {
    const body = s.name.startsWith('!') ? null : fill(s.name);
    if (body === null || body === undefined) continue;
    out += text.slice(at, s.start) + body;
    at = s.end;
  }
  return out + text.slice(at);
}

/** The authored part of `text`: every derived region emptied. */
export const authored = (text, markers) => rewrite(text, markers, () => '');

/** The authored part of the file at `path`: the whole text unless the policy derives regions of it. */
export function authoredText(cfg, path, text) {
  const markers = regionFiles(cfg).find((r) => r.file === path);
  return markers ? authored(text, markers) : text;
}

/** The names of the regions that differ between two texts (added, removed or changed). */
export function changedRegions(before, after, markers) {
  const a = regions(before ?? '', markers);
  const b = regions(after ?? '', markers);
  return [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).sort();
}

/**
 * Why a pull request may not carry what it changes. `changed` is the list of paths it changes;
 * `read(side, path)` gives a file's text at 'base' or 'head' (null when absent). A branch under the
 * derive prefix carries trunk-owned outputs and nothing else; any other branch carries none of
 * them, while it may change the authored part of a regions file.
 */
export function carriedRefusals({ cfg, branch, changed, read }) {
  const own = new Set(outputs(cfg));
  const files = new Map(regionFiles(cfg).map((r) => [r.file, r]));
  const derive = branch.startsWith(cfg.branch);
  const refusals = [];
  for (const path of changed) {
    const markers = files.get(path);
    if (markers) {
      const base = read('base', path);
      const head = read('head', path);
      const moved = changedRegions(base, head, markers);
      if (!derive && moved.length) {
        refusals.push(`${path}: derived region(s) ${moved.join(', ')} changed; they are trunk-owned (ADR 0035), restore them with node scripts/trunk-derived.mjs --restore`);
      }
      if (derive && authored(base ?? '', markers) !== authored(head ?? '', markers)) {
        refusals.push(`${path}: a ${cfg.branch} branch changes only the derived regions, not the authored text`);
      }
    } else if (own.has(path) && !derive) {
      refusals.push(`${path}: trunk-owned (ADR 0035); a package pull request does not carry it, restore it with node scripts/trunk-derived.mjs --restore`);
    } else if (!own.has(path) && derive) {
      refusals.push(`${path}: a ${cfg.branch} branch carries only the trunk-owned outputs of ${CONFIG}`);
    }
  }
  return refusals;
}

/** `target` with the derived regions of `source` spliced in, its authored text kept. */
export function spliceRegions(target, source, markers) {
  const want = regions(source, markers);
  return rewrite(target, markers, (name) => want.get(name));
}
