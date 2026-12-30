// Runs the arithmetic functions of a Rhai script over numbers of another kind, from the script's own
// text. With `counting` each number is the largest count of roundings behind it, so a package's bound
// is counted from the script that is served and not from a copy of it. With `exact` each number is a
// fraction, so the script's step is known without any rounding. It reads the subset that the
// simulation scripts use for a step: `let`, assignment, `for i in a..b`, `return`, blocks, arrays,
// maps, indexing, calls, `push`, `to_float`, `abs`, `len` and + − * /. Anything else throws.

/** The numbers a script is run over: how a literal, a sum, a product and a quotient are made. */
export interface Numbers<T> {
  literal(value: number): T;
  plus(a: T, b: T): T;
  minus(a: T, b: T): T;
  times(a: T, b: T): T;
  over(a: T, b: T): T;
  negated(a: T): T;
  size(a: T): T;
}

type Node = { op: string; text?: string; at?: Node[]; keys?: string[] };
type Fn = { params: string[]; body: Node };

const TOKEN = /\s*(?:\/\/[^\n]*\n\s*)*(#\{|\.\.=?|[+\-*/]=|&&|\|\||==|!=|<=|>=|\d+(?:\.\d+)?|[A-Za-z_]\w*|"(?:[^"\\]|\\.)*"|`[^`]*`|[{}()[\],;:=+\-*/.<>!])/y;

function tokens(source: string): string[] {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  for (let at = 0; ; at = TOKEN.lastIndex) {
    const m = TOKEN.exec(source);
    if (m) out.push(m[1]);
    else if (/^\s*(\/\/[^\n]*\s*)*$/.test(source.slice(at))) return out;
    else throw new Error(`cannot read the script at: ${source.slice(at, at + 40)}`);
  }
}

/** The body of `fn name(…)` as a tree. */
function parse(source: string, name: string): Fn {
  const head = new RegExp(`^fn ${name}\\(([^)]*)\\) \\{$`, 'm').exec(source);
  if (!head) throw new Error(`the script has no fn ${name}`);
  const end = source.indexOf('\n}', head.index);
  const t = tokens(source.slice(head.index + head[0].length - 1, end + 2));
  let i = 0;
  const take = (want?: string) => {
    if (want !== undefined && t[i] !== want) throw new Error(`fn ${name}: expected ${want}, found ${t[i]}`);
    return t[i++];
  };
  const list = (close: string) => {
    const at: Node[] = [];
    while (t[i] !== close) { at.push(expr()); if (t[i] !== close) take(','); }
    take(close);
    return at;
  };
  const primary = (): Node => {
    const x = take();
    if (x === '(') { const e = expr(); take(')'); return e; }
    if (x === '[') return { op: 'array', at: list(']') };
    if (x === '#{') {
      const keys: string[] = [], at: Node[] = [];
      while (t[i] !== '}') { keys.push(take()); take(':'); at.push(expr()); if (t[i] !== '}') take(','); }
      take('}');
      return { op: 'map', keys, at };
    }
    if (/^\d/.test(x)) return { op: x.includes('.') ? 'float' : 'int', text: x };
    if (!/^[A-Za-z_]/.test(x) || ['if', 'while', 'loop', 'switch', 'fn'].includes(x)) throw new Error(`fn ${name}: ${x} is outside the subset read here`);
    if (t[i] === '(') { take(); return { op: 'call', text: x, at: list(')') }; }
    return { op: 'name', text: x };
  };
  const postfix = (): Node => {
    let e = primary();
    for (;;) {
      if (t[i] === '[') { take(); e = { op: 'index', at: [e, expr()] }; take(']'); }
      else if (t[i] === '.') {
        take();
        const f = take();
        if (t[i] === '(') { take(); e = { op: 'method', text: f, at: [e, ...list(')')] }; } else e = { op: 'field', text: f, at: [e] };
      } else return e;
    }
  };
  // Rhai binds a leading minus closer than a product
  const unary = (): Node => (t[i] === '-' ? (take(), { op: 'neg', at: [unary()] }) : postfix());
  const chain = (ops: string[], next: () => Node) => (): Node => {
    let e = next();
    while (ops.includes(t[i])) e = { op: take(), at: [e, next()] };
    return e;
  };
  const expr = chain(['+', '-'], chain(['*', '/'], unary));
  const block = (): Node => {
    take('{');
    const at: Node[] = [];
    while (t[i] !== '}') at.push(statement());
    take('}');
    return { op: 'block', at };
  };
  const statement = (): Node => {
    if (t[i] === 'let') { take(); const x = take(); take('='); const e = expr(); take(';'); return { op: 'let', text: x, at: [e] }; }
    if (t[i] === 'return') { take(); const e = expr(); take(';'); return { op: 'return', at: [e] }; }
    if (t[i] === 'for') {
      take();
      const x = take();
      take('in');
      const from = expr();
      if (t[i] === '{') return { op: 'each', text: x, at: [from, block()] };
      const upTo = take() === '..=' ? 1 : 0;
      return { op: 'for', text: x, keys: [String(upTo)], at: [from, expr(), block()] };
    }
    const e = expr();
    if (t[i] === '=') { take(); const v = expr(); take(';'); return { op: 'set', at: [e, v] }; }
    if (t[i] === ';') { take(); return { op: 'drop', at: [e] }; }
    return { op: 'value', at: [e] };
  };
  const body = block();
  if (i !== t.length) throw new Error(`fn ${name}: ${t[i]} after its end`);
  return { params: head[1].split(',').map((p) => p.trim()).filter(Boolean), body };
}

/** An integer of the script stays a JavaScript number inside this box, apart from the numbers under study. */
class Int { constructor(readonly value: number) {} }
class Return { constructor(readonly value: unknown) {} }

/** The script's functions, callable by name, over the numbers given. */
export function stepsOf<T>(source: string, N: Numbers<T>): (name: string, ...args: unknown[]) => any {
  const fns = new Map<string, Fn>();
  const num = (v: unknown): T => (v instanceof Int ? N.literal(v.value) : v as T);
  const int = (v: unknown): number => { if (!(v instanceof Int)) throw new Error('an integer is needed here'); return v.value; };
  const call = (name: string, args: unknown[]): unknown => {
    if (!fns.has(name)) fns.set(name, parse(source, name));
    const fn = fns.get(name)!;
    if (args.length !== fn.params.length) throw new Error(`fn ${name} takes ${fn.params.length} arguments, not ${args.length}`);
    // Rhai passes copies, so a function cannot change its caller's lists
    const scope = new Map<string, unknown>(fn.params.map((p, i) => [p, structuredCopy(args[i])]));
    const end = run(fn.body, scope);
    return end instanceof Return ? end.value : end;
  };
  const arith = (op: string, a: unknown, b: unknown): unknown => {
    if (a instanceof Int && b instanceof Int && op !== '/') return new Int(op === '+' ? a.value + b.value : op === '-' ? a.value - b.value : a.value * b.value);
    if (a instanceof Int && b instanceof Int) throw new Error('a quotient of two integers is not read here');
    return { '+': N.plus, '-': N.minus, '*': N.times, '/': N.over }[op]!(num(a), num(b));
  };
  const run = (n: Node, scope: Map<string, unknown>): unknown => {
    const at = n.at ?? [], val = (i: number) => run(at[i], scope);
    switch (n.op) {
      case 'float': return N.literal(Number(n.text));
      case 'int': return new Int(Number(n.text));
      case 'name': if (!scope.has(n.text!)) throw new Error(`${n.text} has no value`); return scope.get(n.text!);
      case 'neg': { const v = val(0); return v instanceof Int ? new Int(-v.value) : N.negated(v as T); }
      case '+': case '-': case '*': case '/': return arith(n.op, val(0), val(1));
      case 'array': return at.map((_, i) => structuredCopy(val(i)));
      case 'map': return Object.fromEntries(n.keys!.map((k, i) => [k, structuredCopy(val(i))]));
      case 'index': { const a = val(0) as unknown[], i = int(val(1)); if (!(i in a)) throw new Error(`no item ${i}`); return a[i]; }
      case 'field': { const o = val(0) as Record<string, unknown>; if (!(n.text! in o)) throw new Error(`no field ${n.text}`); return o[n.text!]; }
      case 'call': return call(n.text!, at.map((_, i) => val(i)));
      case 'method': {
        const v = val(0);
        if (n.text === 'push') { (v as unknown[]).push(structuredCopy(val(1))); return undefined; }
        if (n.text === 'len') return new Int((v as unknown[]).length);
        if (n.text === 'to_float') return num(v);
        if (n.text === 'abs') return N.size(num(v));
        throw new Error(`the method ${n.text} is not read here`);
      }
      case 'let': scope.set(n.text!, structuredCopy(val(0))); return undefined;
      case 'set': {
        const [to] = at, v = structuredCopy(val(1));
        if (to.op === 'name') scope.set(to.text!, v);
        else if (to.op === 'index') (run(to.at![0], scope) as unknown[])[int(run(to.at![1], scope))] = v;
        else throw new Error(`cannot assign to ${to.op}`);
        return undefined;
      }
      case 'drop': val(0); return undefined;
      case 'value': return val(0);
      case 'return': return new Return(val(0));
      case 'for': case 'each': {
        const items = n.op === 'each' ? [...(val(0) as unknown[])] : Array.from({ length: int(val(1)) + Number(n.keys![0]) - int(val(0)) }, (_, i) => new Int(int(val(0)) + i));
        for (const v of items) {
          const inner = new Map(scope);
          inner.set(n.text!, v);
          const end = run(at.at(-1)!, inner);
          for (const k of scope.keys()) if (k !== n.text) scope.set(k, inner.get(k));
          if (end instanceof Return) return end;
        }
        return undefined;
      }
      case 'block': {
        let last: unknown;
        for (const s of at) { last = run(s, scope); if (last instanceof Return) return last; }
        return last;
      }
      default: throw new Error(`${n.op} is outside the subset read here`);
    }
  };
  return (name, ...args) => call(name, args);
}

const structuredCopy = (v: unknown): unknown => (Array.isArray(v) ? v.map(structuredCopy) : v);

/** A number known only by the most roundings behind it; `exactly` is its value when it is a literal. */
export interface Rounded { roundings: number; exactly?: number }

/**
 * The most roundings behind any monomial of a computed number: a sum adds one to the larger, a product
 * and a quotient one to both together. A sign, and a product with a power of two, round nothing (a
 * number too small to have all its digits is for a separate term of the bound).
 */
export const counting: Numbers<Rounded> = {
  literal: (value) => ({ roundings: 0, exactly: value }),
  plus: (a, b) => ({ roundings: Math.max(a.roundings, b.roundings) + 1 }),
  minus: (a, b) => counting.plus(a, b),
  times: (a, b) => ({ roundings: a.roundings + b.roundings + (isPower(a) || isPower(b) ? 0 : 1) }),
  over: (a, b) => ({ roundings: a.roundings + b.roundings + (isPower(b) ? 0 : 1) }),
  negated: (a) => a,
  size: (a) => a,
};
const isPower = (a: Rounded) => a.exactly !== undefined && a.exactly !== 0 && Number.isInteger(Math.log2(Math.abs(a.exactly)));

/** A fraction in whole numbers, the bottom above 0. */
export interface Fraction { top: bigint; bottom: bigint }

/** The fraction a finite double is. */
export function fraction(x: number): Fraction {
  let bottom = 1n;
  while (!Number.isInteger(x)) { x *= 2; bottom *= 2n; }
  return { top: BigInt(x), bottom };
}

/** Exact arithmetic: what the script would compute if nothing were rounded. */
export const exact: Numbers<Fraction> = {
  literal: fraction,
  plus: (a, b) => ({ top: a.top * b.bottom + b.top * a.bottom, bottom: a.bottom * b.bottom }),
  minus: (a, b) => exact.plus(a, exact.negated(b)),
  times: (a, b) => ({ top: a.top * b.top, bottom: a.bottom * b.bottom }),
  over: (a, b) => {
    if (b.top === 0n) throw new Error('a quotient by zero');
    const sign = b.top < 0n ? -1n : 1n;
    return { top: sign * a.top * b.bottom, bottom: sign * a.bottom * b.top };
  },
  negated: (a) => ({ top: -a.top, bottom: a.bottom }),
  size: (a) => ({ top: a.top < 0n ? -a.top : a.top, bottom: a.bottom }),
};
