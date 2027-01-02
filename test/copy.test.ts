// The code block's Copy (src/ui/copy.ts, ADR 0055): one listener on the page copies the block's own
// text and says, in the page's language, what came of it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyOnClick } from '../src/ui/copy';

type Listener = (e: { target: unknown }) => void;

/** A page in `lang` with one block, and a click on its Copy or beside it. */
function page(lang: string) {
  let listener: Listener = () => undefined;
  const said = { textContent: '' };
  const block = { querySelector: (q: string) => (q === 'pre' ? { textContent: 'just build' } : said) };
  const button = { closest: () => ({ closest: () => block }) };
  copyOnClick({ documentElement: { lang }, addEventListener: (_: string, f: Listener) => { listener = f; } } as unknown as Document);
  return { said, click: () => listener({ target: button }), beside: () => listener({ target: { closest: () => null } }) };
}

describe('Copy', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('copies the block and says so for a moment, in the page\'s language', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    for (const [lang, word] of [['en', 'Copied'], ['cs', 'Zkopírováno']]) {
      const p = page(lang);
      p.click();
      await vi.advanceTimersByTimeAsync(10);
      expect(p.said.textContent).toBe(word);
      await vi.advanceTimersByTimeAsync(1500);
      expect(p.said.textContent).toBe('');
    }
    expect(writeText.mock.calls).toEqual([['just build'], ['just build']]);
  });

  it('says a refusal, where the browser has no clipboard too', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
    const p = page('cs');
    p.click();
    await vi.waitFor(() => expect(p.said.textContent).toBe('Kopírování odmítnuto'));
    vi.stubGlobal('navigator', {});
    const q = page('en');
    q.click();
    await vi.waitFor(() => expect(q.said.textContent).toBe('Copy refused'));
  });

  it('leaves every other click alone', () => {
    const p = page('en');
    p.beside();
    expect(p.said.textContent).toBe('');
  });
});
