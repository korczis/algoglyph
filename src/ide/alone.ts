// A link that is all its cell, item or paragraph of a rendered document says is pressed on its own, so
// on a phone it takes a finger; a link among words is a word (rule project.one-control-one-code-block).
// Pure, on the HTML the two Markdown renderers write (src/ide/markdown.ts, scripts/lib/papers-html.mjs).
const BLOCK = /(<(td|li|p)(?: [^>]*)?>)([\s\S]*?)(?=<\/\2>|<ul|<ol|<li|<p[ >]|<figure)/g;

/** `html` with the class `link-alone` on every link no word stands beside. */
export function markAlone(html: string): string {
  return html.replace(BLOCK, (all, open: string, _tag: string, inner: string) => {
    if (!inner.includes('<a ')) return all;
    const words = inner.replace(/<a [\s\S]*?<\/a>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&[#\w]+;/g, ' ');
    return /\p{L}{2,}/u.test(words) ? all : open + inner.replace(/<a (?![^>]*class=)/g, '<a class="link-alone" ');
  });
}
