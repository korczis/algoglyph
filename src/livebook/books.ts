// The livebooks and runbooks this site ships: every livebooks/<id>.livemd, found by its path
// (nothing lists them). Each is read by the one parser at build time, so a document that does not
// parse fails the build, and its id is its file name.
import { parse, type Doc } from './format';

const RAW = import.meta.glob('../../livebooks/*.livemd', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export interface Book { id: string; file: string; text: string; doc: Doc }

export const BOOKS: Book[] = Object.entries(RAW).map(([path, text]) => {
  const file = path.replace(/^.*\//, '');
  const id = file.replace(/\.livemd$/, '');
  const doc = parse(text);
  if (doc.id !== id) throw new Error(`livebooks/${file}: its header says id '${doc.id}'; the file name says '${id}'`);
  return { id, file, text, doc };
}).sort((a, b) => (a.doc.kind === b.doc.kind ? a.doc.title.localeCompare(b.doc.title) : a.doc.kind === 'livebook' ? -1 : 1));

export const book = (id: string): Book | undefined => BOOKS.find((b) => b.id === id);
