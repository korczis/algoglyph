// The capability manifest a livebook page reads before its lab has started: the published
// capabilities.json. It pins what a cell runs, so the page takes it only when it is the file this
// build was made with; the network may already serve a newer deploy's to a page the offline cache
// answered.
import { BASE } from '../core/base';
import { digestText } from './gist';
import type { Manifest } from './session';

declare const __ALGOGLYPH_MANIFEST__: string;

async function read(): Promise<string> {
  const res = await fetch(`${BASE}capabilities.json`);
  if (!res.ok) throw new Error(`capabilities.json: ${res.status}`);
  return res.text();
}

/** The manifest as it is served now. */
export async function staticManifest(): Promise<Manifest> {
  return JSON.parse(await read()) as Manifest;
}

/** The served manifest when it is this build's, byte for byte; null when it is another build's or
 * cannot be read, and only the lab module can say what it holds. */
export async function buildManifest(): Promise<Manifest | null> {
  const text = await read().catch(() => '');
  return digestText(text) === __ALGOGLYPH_MANIFEST__ ? JSON.parse(text) as Manifest : null;
}
