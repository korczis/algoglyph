// The install channel on the page (the home page's card and the workflow screen): the line to paste
// and a copy button. The line names the site the page was served from, so a copy of the site
// installs from itself; on the published site it is the README's line (test/install-card.test.ts).
import { installLine, NODE_MAJOR, uninstallLine } from './manifest';

/** The site's base URL as the page sees it: the directory of index.html, with a slash. */
export function siteBase(doc: Pick<Document, 'baseURI'> = document): string {
  return new URL('.', doc.baseURI).href;
}

export interface InstallCard {
  line: string;
  uninstall: string;
  /** The oldest Node.js major the host runs on. */
  node: number;
  /** Which line was copied last ('line' or 'uninstall'), '' when none or after a while. */
  copied: '' | 'line' | 'uninstall';
}

export function installCard(base: string = siteBase()): InstallCard {
  return { line: installLine(base), uninstall: uninstallLine(base), node: NODE_MAJOR, copied: '' };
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
