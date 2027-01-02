// The literals that reach a reader through a name: `const label = open ? 'Close' : 'Open'` given to
// h(...), or a word handed to a local helper that puts it on the page, tb('Cancel', …). The walk of
// scripts/lib/say.mjs reads what stands at the place itself; this follows the names that lead there.
const NAMES = new Set(['title', 'placeholder', 'aria-label', 'ariaLabel', 'aria-description', 'aria-roledescription', 'alt']);
const strip = (n) => (n && /^(TSAs|TSNonNull|Parenthesized|TSSatisfies)Expression$/.test(n.type) ? strip(n.expression) : n);
const isFunction = (n) => /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n?.type ?? '');

function each(node, visit, up = []) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const x of node) each(x, visit, up); return; }
  if (node.type) visit(node, up);
  for (const k in node) if (k !== 'type') each(node[k], visit, node.type ? [...up, node] : up);
}

/** The nodes (literals and templates) of a file's syntax tree that a name leads to a place a reader sees or hears. */
export function reached(body) {
  const given = new Map(); // a variable -> what it is given
  const named = new Map(); // a function -> its name
  const give = (name, node) => given.set(name, [...(given.get(name) ?? []), node]);
  each(body, (n) => {
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init) {
      if (isFunction(strip(n.init))) named.set(strip(n.init), n.id.name); else give(n.id.name, n.init);
    }
    if (n.type === 'FunctionDeclaration' && n.id) named.set(n, n.id.name);
    if (n.type === 'AssignmentExpression' && n.operator === '=' && n.left.type === 'Identifier') give(n.left.name, n.right);
  });
  const out = new Set();
  const flows = new Map(); // a local helper -> the places of its arguments that are shown
  const take = (node, within, seen) => {
    const n = strip(node);
    if (!n) return;
    if ((n.type === 'Literal' && typeof n.value === 'string') || n.type === 'TemplateLiteral') out.add(n);
    else if (n.type === 'ConditionalExpression') { take(n.consequent, within, seen); take(n.alternate, within, seen); }
    else if (n.type === 'LogicalExpression') { take(n.left, within, seen); take(n.right, within, seen); }
    else if (n.type === 'ArrayExpression') for (const x of n.elements) take(x, within, seen);
    else if (n.type === 'SpreadElement') take(n.argument, within, seen);
    else if (n.type === 'Identifier' && !seen.has(n.name)) {
      const next = new Set(seen).add(n.name);
      for (const f of within) {
        const i = f.params.findIndex((p) => (p.left ?? p).name === n.name);
        if (i < 0) continue;
        if (named.has(f)) flows.set(named.get(f), new Set(flows.get(named.get(f))).add(i));
        return; // a parameter, not the variable of that name elsewhere
      }
      for (const x of given.get(n.name) ?? []) take(x, within, next);
    }
  };
  const visit = (n, up) => {
    const within = up.filter(isFunction).reverse();
    const go = (x) => take(x, within, new Set());
    if (n.type === 'AssignmentExpression' && /^(textContent|innerText|title|placeholder|ariaLabel|alt)$/.test(n.left.property?.name ?? '')) go(n.right);
    if (n.type !== 'CallExpression') return;
    const c = strip(n.callee);
    const name = c.name ?? c.property?.name;
    if (name === 'h') {
      n.arguments.slice(2).forEach(go);
      for (const p of strip(n.arguments[1])?.properties ?? []) if (NAMES.has(p.key?.name ?? p.key?.value)) go(p.value);
    } else if (name === 'setAttribute' && NAMES.has(n.arguments[0]?.value)) go(n.arguments[1]);
    else if (c.type === 'Identifier') for (const i of flows.get(name) ?? []) go(n.arguments[i]);
  };
  // a helper that calls a helper needs another round
  for (let was = -1; was !== out.size + [...flows.values()].reduce((a, s) => a + s.size, 0);) {
    was = out.size + [...flows.values()].reduce((a, s) => a + s.size, 0);
    each(body, visit);
  }
  return out;
}
