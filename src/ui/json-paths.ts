// Paths in a JSON document held by CodeMirror (src/ui/json-view.ts): the path of the value under the
// cursor, and the document range of the value at a path, both read from the Lezer JSON tree. No DOM,
// so Node tests them (test/ui-json-model.test.ts).
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { SyntaxNode } from '@lezer/common';
import { EMBED, type Seg } from './json-model';

const VALUES = new Set(['Object', 'Array', 'String', 'Number', 'True', 'False', 'Null']);
const tree = (state: EditorState) => ensureSyntaxTree(state, state.doc.length, 200) ?? syntaxTree(state);
const keyOf = (state: EditorState, k: SyntaxNode): string => {
  const raw = state.sliceDoc(k.from, k.to);
  try { return String(JSON.parse(raw)); } catch { return raw.replace(/^"|"$/g, ''); }
};

/** The path of the JSON value under `pos`. */
export function pathAt(state: EditorState, pos: number): Seg[] {
  const segs: Seg[] = [];
  for (let n: SyntaxNode | null = tree(state).resolveInner(pos, 1); n?.parent; n = n.parent) {
    const k = n.name === 'Property' ? n.getChild('PropertyName') : null;
    if (k) segs.unshift(keyOf(state, k));
    else if (n.parent.name === 'Array' && VALUES.has(n.name)) {
      let i = 0;
      for (let c = n.parent.firstChild; c && c.from < n.from; c = c.nextSibling) if (VALUES.has(c.name)) i++;
      segs.unshift(i);
    }
  }
  return segs;
}

/** The document range of the value at `segs`; ⟨JSON⟩ stops at its string, a missing step at its parent. */
export function rangeOfPath(state: EditorState, segs: readonly Seg[]): { from: number; to: number } | null {
  let node: SyntaxNode | null = tree(state).topNode.firstChild;
  while (node && !VALUES.has(node.name)) node = node.nextSibling;
  for (const s of segs) {
    if (!node || s === EMBED) break;
    let next: SyntaxNode | null = null;
    if (typeof s === 'number' && node.name === 'Array') {
      let i = 0;
      for (let c = node.firstChild; c && !next; c = c.nextSibling) if (VALUES.has(c.name) && i++ === s) next = c;
    } else if (node.name === 'Object') {
      for (let p = node.firstChild; p && !next; p = p.nextSibling) {
        const k = p.name === 'Property' ? p.getChild('PropertyName') : null;
        if (k && keyOf(state, k) === String(s)) for (let c = p.lastChild; c && !next; c = c.prevSibling) if (VALUES.has(c.name)) next = c;
      }
    }
    if (!next) break;
    node = next;
  }
  return node ? { from: node.from, to: node.to } : null;
}
