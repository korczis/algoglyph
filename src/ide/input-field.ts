// How the contract panel types one field of a request (src/ide/contract-panel.ts): the field's
// kind follows the package's example value. A list of numbers is typed comma separated; any other
// list or a record is typed as JSON, so a graph's edges reach the validators as edges, not as NaN. A
// text is taken as it is typed: a stream of bits is made of digits and is no number. Pure; test/contract-input.test.ts.

/** True when the example value is a list typed comma separated: every item a number. */
export const typedAsNumbers = (example: unknown): boolean =>
  Array.isArray(example) && example.every((x) => typeof x === 'number');

/** The text a field shows for a value of the example's kind. */
export function fieldText(example: unknown, value: unknown): string {
  if (typedAsNumbers(example) && Array.isArray(value)) return value.join(', ');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** The value a field's text stands for, read as the example's kind. */
export function fieldValue(example: unknown, text: string): unknown {
  if (typeof example === 'number') return text === '' ? Number.NaN : Number(text);
  if (typedAsNumbers(example)) return text.trim() === '' ? [] : text.split(',').map((s) => (s.trim() === '' ? Number.NaN : Number(s)));
  if (typeof example === 'string') return text;
  try { return JSON.parse(text); } catch { return text; }
}
