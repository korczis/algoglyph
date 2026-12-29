// Every proof a change adds or edits was read by another vendor's model (rule project.lean-proofs-are-reviewed).
// The compiler says that a theorem is proved. It cannot say that the theorem is about the algorithm,
// or that the header claims no more than the theorems do; the review answers that. Its record,
// algorithms/<id>/proof-review.yaml, names the exact text it read by SHA-256, so an edited proof
// needs a new reading.
import { createHash } from 'node:crypto';
import { parse } from 'yaml';

export const VERDICTS = ['STRONG', 'WEAK', 'HOLLOW'];
export const recordOf = (id) => `algorithms/${id}/proof-review.yaml`;
export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** The algorithm whose proof a path is, else null. */
export function proofOf(path) {
  return /^algorithms\/([^/]+)\/algorithm\.lean$/.exec(path)?.[1] ?? null;
}

const vendor = (model) => /^([a-z0-9-]+)\/\S+$/.exec(model ?? '')?.[1] ?? null;

/** Why one record does not cover one proof, as lines; `record` is the file's text or null. */
export function reviewErrors(id, proof, record) {
  const at = recordOf(id);
  if (record === null) return [`${at} is missing: the proof was changed and no other model has read it`];
  let r;
  try {
    r = parse(record) ?? {};
  } catch (e) {
    return [`${at} is not YAML: ${e.message.split('\n')[0]}`];
  }
  const out = [];
  if (r.proof !== sha256(proof)) out.push(`${at} is about another text of the proof; have the proof read again as it is now`);
  const [author, reviewer] = [vendor(r.author), vendor(r.reviewer)];
  if (!author || !reviewer) out.push(`${at}: author and reviewer are each written vendor/model`);
  else if (author === reviewer) out.push(`${at}: the author and the reviewer are both from ${author}; ask another vendor's model`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.reviewed ?? '')) out.push(`${at}: reviewed is a date, YYYY-MM-DD`);
  if (!VERDICTS.includes(r.verdict)) out.push(`${at}: verdict is one of ${VERDICTS.join(', ')}`);
  else if (r.verdict !== 'STRONG') out.push(`${at}: the verdict is ${r.verdict}; strengthen the proof and have it read again`);
  if (!r.says) out.push(`${at}: says is empty; it is what the reviewer found the main theorem to state`);
  for (const o of r.open ?? []) if (!o?.point || !o?.why) out.push(`${at}: each open point has a point and a why`);
  return out;
}

/** What a change is refused for. `read(path)` gives a file's text after the change, or null. */
export function judgeReviews(paths, read) {
  const ids = [...new Set(paths.map(proofOf).filter(Boolean))].sort();
  const present = ids.filter((id) => read(`algorithms/${id}/algorithm.lean`) !== null);
  return { judged: present, errors: present.flatMap((id) => reviewErrors(id, read(`algorithms/${id}/algorithm.lean`), read(recordOf(id)))) };
}
