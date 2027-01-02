// The Copy of a code block (src/ui/shell-model.ts codeBlockHtml, ADR 0055): one listener for every
// block of a page, whenever the block arrives. The app installs it (src/main.ts), and the papers, the
// blog and the tools' index carry its text in a <script> (scripts/lib/highlight.mjs), so it uses
// nothing from outside its own body.
export function copyOnClick(doc: Document): void {
  const words = { en: ['Copied', 'Copy refused'], cs: ['Zkopírováno', 'Kopírování odmítnuto'] };
  // capture: a card that stops its clicks (the flow studio's) still copies
  doc.addEventListener('click', (e) => {
    const block = (e.target as Element).closest('[data-shell-copy]')?.closest('[data-shell-block]');
    if (!block) return;
    const said = block.querySelector('[data-shell-said]') as HTMLElement;
    const text = (block.querySelector('pre') as HTMLElement).textContent ?? '';
    const [done, refused] = words[doc.documentElement.lang === 'cs' ? 'cs' : 'en'];
    const say = (t: string) => {
      said.textContent = t;
      setTimeout(() => { said.textContent = ''; }, 1500);
    };
    Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => say(done), () => say(refused));
  }, true);
}
