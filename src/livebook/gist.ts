// GitHub Gists as the way to share a document (ADR 0015). Reading a public gist needs no account:
// the page asks GitHub's API for one revision of it, takes its .livemd file, and pins the link to
// that revision and to the SHA-256 of the text, so the link always opens the same bytes or refuses.
// An imported document opens as a preview and runs nothing until its reader trusts it.
// Publishing is manual: the page copies the text and opens gist.github.com; the reader pastes it,
// saves, and gives the page the gist's address back to make the pinned link. No token is asked for
// or kept.
import { sha256Hex } from '../core/data';

export const API = 'https://api.github.com/gists';
/** The largest document a gist import reads. */
export const MAX_BYTES = 1 << 20;

export interface GistRef { id: string; revision?: string }

export interface GistDoc { id: string; revision: string; file: string; text: string; digest: string; owner?: string; html_url?: string }

const HEX = /^[0-9a-f]{20,40}$/i;

/** A gist's id and revision from an address, an API address or a bare id; null if it is none. */
export function parseGistRef(input: string): GistRef | null {
  const s = input.trim();
  if (HEX.test(s)) return { id: s.toLowerCase() };
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  const parts = u.pathname.split('/').filter(Boolean);
  if (u.hostname === 'gist.github.com') {
    // /<user>/<id>[/<revision>] or /<id>
    const at = parts.findIndex((p) => HEX.test(p));
    if (at < 0) return null;
    const rev = parts[at + 1];
    return { id: parts[at].toLowerCase(), ...(rev && HEX.test(rev) ? { revision: rev.toLowerCase() } : {}) };
  }
  if (u.hostname === 'api.github.com' && parts[0] === 'gists' && parts[1] && HEX.test(parts[1])) {
    return { id: parts[1].toLowerCase(), ...(parts[2] && HEX.test(parts[2]) ? { revision: parts[2].toLowerCase() } : {}) };
  }
  return null;
}

export const digestText = (text: string): string => `sha256:${sha256Hex(text)}`;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** One revision of a gist and its first .livemd file (or its first .md one). With no revision the
 * latest is read and the answer names it, so the caller pins it. */
export async function fetchGist(ref: GistRef, get: Fetch = fetch): Promise<GistDoc> {
  const url = `${API}/${ref.id}${ref.revision ? `/${ref.revision}` : ''}`;
  const res = await get(url, { headers: { accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(res.status === 404 ? 'no such public gist, or no such revision of it' : `GitHub answered ${res.status}`);
  const g = await res.json() as {
    id: string; html_url?: string; owner?: { login?: string };
    history?: { version: string }[];
    files: Record<string, { filename: string; content?: string; truncated?: boolean; raw_url?: string; size?: number }>;
  };
  const files = Object.values(g.files ?? {});
  const f = files.find((x) => x.filename.endsWith('.livemd')) ?? files.find((x) => x.filename.endsWith('.md'));
  if (!f) throw new Error('the gist has no .livemd file');
  if ((f.size ?? 0) > MAX_BYTES) throw new Error(`the document is ${f.size} bytes; at most ${MAX_BYTES} are read`);
  let text = f.content ?? '';
  if (f.truncated || f.content === undefined) {
    if (!f.raw_url) throw new Error('the gist gives no way to read the whole file');
    const raw = await get(f.raw_url);
    if (!raw.ok) throw new Error(`GitHub answered ${raw.status} for the file`);
    text = await raw.text();
  }
  if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error(`the document is over ${MAX_BYTES} bytes`);
  const revision = ref.revision ?? g.history?.[0]?.version;
  if (!revision) throw new Error('the gist names no revision to pin');
  return { id: g.id ?? ref.id, revision, file: f.filename, text, digest: digestText(text), owner: g.owner?.login, html_url: g.html_url };
}

/** The route that opens exactly this revision and these bytes. */
export const gistRoute = (d: { id: string; revision: string; digest: string }): string =>
  `#/book/gist/${d.id}/${d.revision}?digest=${d.digest}`;
