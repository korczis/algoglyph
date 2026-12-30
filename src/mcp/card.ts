// The install channel on the page (the home page's card and the workflow screen): the line to paste
// and a copy button. The line names the site the page was served from, so a copy of the site
// installs from itself; on the published site it is the README's line (test/install-card.test.ts).
import { INSTALL_SCRIPT, installLine, NODE_MAJOR, uninstallLine } from './manifest';

/** The site's base URL as the page sees it: the directory of index.html, with a slash. */
export function siteBase(doc: Pick<Document, 'baseURI'> = document): string {
  const up = (doc as Partial<Document>).documentElement?.dataset?.root ?? '';
  return new URL(`./${up}`, doc.baseURI).href;
}

export interface InstallCard {
  line: string;
  uninstall: string;
  /** The script the line runs, for a reader who reads it first. */
  script: string;
  /** The oldest Node.js major the host runs on. */
  node: number;
  /** Which line was copied last ('line' or 'uninstall', or 'hero' for the landing's call to
   * action, which copies the install line), '' when none or after a while. */
  copied: '' | 'line' | 'uninstall' | 'hero';
}

export function installCard(base: string = siteBase()): InstallCard {
  return { line: installLine(base), uninstall: uninstallLine(base), script: `${base}${INSTALL_SCRIPT}`, node: NODE_MAJOR,
    copied: '' };
}

/** How long the copy button shows its check mark. */
export const COPIED_MS = 2000;

/** Put `text` on the clipboard; false when the browser refuses (no permission, no secure context). */
export async function copyText(text: string, clipboard: Pick<Clipboard, 'writeText'> | undefined = globalThis.navigator?.clipboard): Promise<boolean> {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
