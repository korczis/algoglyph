// The commit this build was made from (vite.config.ts defines it; `unknown` outside a build or a
// git checkout). GitHub Pages serves one build at a time, so this is the code a link runs on.
declare const __ALGOGLYPH_REVISION__: string | undefined;

export const BUILD: string = typeof __ALGOGLYPH_REVISION__ === 'string' && /^[0-9a-f]{7,40}$/.test(__ALGOGLYPH_REVISION__)
  ? __ALGOGLYPH_REVISION__ : 'unknown';
