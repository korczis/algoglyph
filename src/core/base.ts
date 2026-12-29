// Where the site's root is, seen from the page that runs the app. The app is served twice, at the
// root and at cs/ (scripts/lib/vite-locales.mjs), from one bundle built with a relative base: the
// page says on <html data-root> how far up its root lies, and every address of a file goes through here.
/** The base for a file of the build, given the bundle's own base and the page's `data-root`. */
export function rootBase(base: string, up: string | undefined): string {
  return base.startsWith('.') && up ? `${base}${up}` : base;
}
const doc = typeof document === 'undefined' ? undefined : document.documentElement;
export const BASE = rootBase(import.meta.env?.BASE_URL ?? './', doc?.dataset?.root);
/** The language the page is written in. */
export const LANG: 'en' | 'cs' = doc?.lang === 'cs' ? 'cs' : 'en';
/** The same route in the other language: the address of its page, the fragment kept. */
export function localeHref(to: 'en' | 'cs', hash: string, from: 'en' | 'cs' = LANG): string {
  const dir = to === from ? './' : to === 'en' ? '../' : 'cs/';
  return `${dir}${hash}`;
}
/**
 * The address to share for the app's address `href`: a plate's, node's or lab's static page
 * (scripts/lib/site-pages.mjs), which a link preview can read, with the seed and parameters kept.
 * A route `has` does not know, a figure's for one, has no such page and stays a fragment.
 */
export function shareHref(href: string, has: (head: string, key: string) => boolean): string {
  const m = /^([^#]*)#\/(p|c|lab)\/([^?]+)(\?.*)?$/.exec(href);
  if (!m || !has(m[2], decodeURIComponent(m[3]))) return href;
  return `${m[1].split('?')[0]}${m[2]}/${m[3].replace(/\/$/, '')}/${m[4] ?? ''}`;
}
