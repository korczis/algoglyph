// The Academy's lessons (docs/ARCHITECTURE.md "Livebooks"): one per algorithm package with a
// contract, joined here with its plate's title and wing and with the shipped livebooks that call it.
// The list, its texts and its links are derived; nothing names an algorithm.
import LESSONS from 'virtual:lessons';
import { entry, node } from '../core/catalogue';
import { BOOKS, type Book } from './books';
import { cells } from './format';

export interface LessonFacts {
  id: string;
  objectives: string[];
  misconceptions: string[];
  exercises: { id: string; prompt: string; breaks: string[] }[];
}

export interface Lesson extends LessonFacts {
  title: string;
  wing: string;
  /** The shipped livebooks with a cell that calls this package. */
  books: { id: string; title: string }[];
}

/** The livebooks that call a package, by the capability their cells name. */
export function booksOf(id: string, books: readonly Book[] = BOOKS): { id: string; title: string }[] {
  return books.filter((b) => cells(b.doc).some(({ cell }) => cell.capability === `algoglyph.${id}`))
    .map((b) => ({ id: b.id, title: b.doc.title }));
}

export function lessons(facts: readonly LessonFacts[] = LESSONS): Lesson[] {
  return facts.map((f) => {
    const e = entry(f.id);
    return { ...f, title: e?.title ?? f.id, wing: node(e?.taxonomy.split('/')[0] ?? '')?.title ?? '', books: booksOf(f.id) };
  }).sort((a, b) => Number(b.books.length > 0) - Number(a.books.length > 0) || a.title.localeCompare(b.title));
}

/** The lessons whose title, wing or text holds every word of the query; an empty query keeps all. */
export function find(all: readonly Lesson[], query: string): Lesson[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter((l) => {
    const text = [l.title, l.id, l.wing, ...l.objectives, ...l.misconceptions, ...l.exercises.map((x) => x.prompt)].join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Where a lesson is worked: the package in the editor, or one exercise of it already set up. */
export const lessonHref = (id: string, exercise?: string): string =>
  `#/ide/${encodeURIComponent(id)}${exercise ? `?ex=${encodeURIComponent(exercise)}` : ''}`;
