// config/catalogue.yaml, read and checked once (ADR 0020): the bounds every wing's size keeps and
// the size of a batch of the derived plan. The catalogue loader refuses a wing outside the
// bounds; the plan cuts its work by the batch size. Pure apart from reading the file.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const SHAPE_FILE = 'config/catalogue.yaml';

const whole = (x) => Number.isInteger(x) && x > 0;

/** Every error of a parsed shape file, each naming its field; empty when the file is sound. */
export function checkShape(m) {
  if (!m || typeof m !== 'object') return [`${SHAPE_FILE}: not a mapping`];
  const errors = [];
  const need = (ok, field, what) => { if (!ok) errors.push(`${SHAPE_FILE}: ${field} ${what}`); };
  need(m.version === 1, 'version', 'must be 1');
  for (const k of ['wing', 'batch']) {
    const b = m[k] ?? {};
    need(whole(b.min) && whole(b.max), k, 'needs whole positive min and max');
    need(!(b.min > b.max), k, 'min must not exceed max');
  }
  return errors;
}

/**
 * The checked shape of the repository at `root`, or the errors that refuse it. A tree without the
 * file (a test fixture's catalogue) has no shape and no bounds; this repository's own file is
 * required by test/catalogue-shape.test.ts.
 */
export function loadShape(root) {
  const file = join(root, SHAPE_FILE);
  if (!existsSync(file)) return { errors: [], shape: undefined };
  let doc;
  try {
    doc = parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return { errors: [`${SHAPE_FILE}: ${e.message.split('\n')[0]}`], shape: undefined };
  }
  const errors = checkShape(doc);
  return { errors, shape: errors.length ? undefined : { wing: doc.wing, batch: doc.batch } };
}

/** The wings whose size (live and planned) lies outside the bounds, as messages. */
export function wingSizeErrors(nodes, bounds) {
  return nodes.filter((n) => n.depth === 1)
    .filter((n) => n.live + n.planned < bounds.min || n.live + n.planned > bounds.max)
    .map((n) => `${SHAPE_FILE}: the wing ${n.key} holds ${n.live + n.planned} entries; `
      + `every wing holds ${bounds.min} to ${bounds.max} (add planned entries, or move some to another wing)`);
}

/**
 * `items` cut into the fewest batches of at most `max`, their sizes differing by at most one:
 * any batch of a list longer than `max` then holds at least half of `max`.
 */
export function balancedBatches(items, max) {
  if (!items.length) return [];
  const k = Math.ceil(items.length / max);
  const out = [];
  let at = 0;
  for (let i = 0; i < k; i++) {
    const size = Math.floor(items.length / k) + (i < items.length % k ? 1 : 0);
    out.push(items.slice(at, at + size));
    at += size;
  }
  return out;
}
