// What each live plate takes from its reader (korczis/algoglyph#69), read from
// catalogue/inputs.json and held against the entries. The file is derived by running every plate
// (`npm run inputs`, test/support/inputs.ts) and test/inputs.test.ts refuses it when a plate says
// otherwise; this module refuses an entry whose own words (`interaction`) disagree with it:
//   - an input the plate takes on its picture or from a device, and no sentence names it: what it
//     does to the picture is the one part no run can say;
//   - a sentence that clicks, drags, scrolls or types where the plate takes no such input;
//   - a slider, menu or toggle the sentence names and the plate does not have, or has as another kind.
// Nothing here lists a plate.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { saidInputs } from '../../src/core/inputs.ts';

export const INPUTS_FILE = 'catalogue/inputs.json';
export const DERIVE = '`npm run inputs`';

/** The words that name an input in a sentence; `claims` are those that name it and nothing else. */
const NAMED = {
  press: { any: /\b(click|tap|press|cycl)/i, claims: /\b(click|tap|clicking|tapping)\b/i },
  drag: { any: /\bdrag/i, claims: /\bdrag(s|ging|ged)?\b/i },
  orbit: { any: /\b(orbit|turn the view)/i, claims: /\bscroll to zoom\b/i },
  move: { any: /\bpointer\b/i, claims: /\bfollows the pointer\b/i },
  keys: { any: /\b(keys?|arrows?|Tab|Up and Down|Enter)\b/, claims: /\b(movement key|the arrows)\b/i },
  gamepad: { any: /\bgamepad/i, claims: /\bgamepad/i },
  microphone: { any: /\bmicrophone/i, claims: /\bmicrophone/i },
  camera: { any: /\bcamera\b/i, claims: /\bcamera frame\b/i },
  arm: { any: /\byour camera\b/i, claims: /\buse your camera\b/i },
};
/** What proves a word: orbiting is a drag as well. */
const PROOF = { drag: ['drag', 'orbit'] };
/** The other word that says an input: a drag begins with a press, so on a plate that takes both either tells it. */
const TOLD = { press: 'drag', drag: 'press' };
const CONTROL_WORDS = { slider: 'range', menu: 'select', select: 'select', toggle: 'toggle' };

/** The records by id; empty when the file is missing. */
export function readInputs(root) {
  const file = join(root, INPUTS_FILE);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}

/** The file's text: one line per plate, by id, so changes to different plates never meet. */
export function inputsText(records) {
  const lines = Object.keys(records).sort().map((id) => `${JSON.stringify(id)}: ${JSON.stringify(records[id])}`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** The controls a sentence names: "the Match threshold slider", "The Input menu". */
export function namedControls(sentence) {
  return [...sentence.matchAll(/\b[Tt]he ([A-Z][^.,;:]*?) (slider|menu|select|toggle)\b/g)].map((m) => ({ label: m[1], word: m[2], kind: CONTROL_WORDS[m[2]] }));
}

/** Where a sentence and the record of its plate disagree. */
export function sentenceErrors(sentence, inputs) {
  const out = [];
  const does = (k) => (PROOF[k] ?? [k]).some((x) => inputs.takes.includes(x));
  for (const s of saidInputs(inputs)) {
    if (s.kind === 'none' || NAMED[s.kind].any.test(sentence)) continue;
    const other = TOLD[s.kind];
    if (other && inputs.takes.includes(other) && NAMED[other].any.test(sentence)) continue;
    out.push(`its plate takes ${s.kind} (${s.text}), and interaction ${sentence ? 'does not say what that does' : 'is empty: say what that does to the picture'}`);
  }
  for (const [kind, w] of Object.entries(NAMED)) {
    const m = w.claims.exec(sentence);
    if (m && !does(kind)) out.push(`interaction says "${m[0]}", but its plate takes no ${kind}`);
  }
  for (const c of namedControls(sentence)) {
    const same = (inputs.controls ?? []).filter((x) => x.label.toLowerCase().startsWith(c.label.toLowerCase()));
    if (!same.length) out.push(`interaction names the ${c.label} ${c.word}, and its plate has no such control (it has ${(inputs.controls ?? []).map((x) => x.label).join(', ') || 'none'})`);
    else if (!same.some((x) => x.kind === c.kind)) out.push(`interaction calls ${same[0].label} a ${c.word}, and it is a ${same[0].kind}`);
  }
  return out;
}

/** Every refusal, by file: a live plate without a record, a record without a live plate, a sentence that disagrees. */
export function inputErrors(entries, records) {
  const errors = [];
  const live = entries.filter((e) => e.status === 'live');
  for (const e of live) {
    const r = Object.hasOwn(records, e.id) ? records[e.id] : null;
    if (!r) errors.push(`${e.file}: ${INPUTS_FILE} has no record of what its plate takes; run ${DERIVE}`);
    else for (const m of sentenceErrors(e.interaction, r)) errors.push(`${e.file}: ${m}`);
  }
  const ids = new Set(live.map((e) => e.id));
  for (const id of Object.keys(records)) if (!ids.has(id)) errors.push(`${INPUTS_FILE}: ${id} is no live entry; run ${DERIVE}`);
  return errors;
}

/** The live entries that leave to their controls' names what a reader sees change. */
export const silent = (entries) => entries.filter((e) => e.status === 'live' && !e.interaction.trim()).map((e) => e.id);
