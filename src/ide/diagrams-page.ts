// The diagrams of a static page (a paper or a post of the build, scripts/lib/papers-html.mjs), drawn as the
// IDE draws a document's (./diagrams.ts) and drawn again when the page's theme switch is pressed. Its own
// chunk, which only a page with a diagram asks for.
import { renderDiagrams } from './diagrams';

const draw = () => { void renderDiagrams(document); };
draw();
new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['class'] });
