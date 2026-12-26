// Which panel a chart is drawn in. A chart names its panel by `id`, never by its title: a title may
// carry a measured slope or the chosen modulation, and keyed by it every new wording opened one more
// panel while the old one stayed beside a picture it no longer described. A plate's one chart needs no
// id; a second chart shown at the same time carries one (test/chart-panels.test.ts reads every
// publisher for it).
import type { Chart } from './plate';

/** The panel of a chart that names none. */
export const MAIN = 'main';

export const panelOf = (c: Chart): string => c.id ?? MAIN;

/** Put a chart in its panel, or in a new one at the end; where it stands, and whether it is new. */
export function putPanel(panels: Chart[], c: Chart): { at: number; added: boolean } {
  const i = panels.findIndex((x) => panelOf(x) === panelOf(c));
  if (i < 0) return { at: panels.push(c) - 1, added: true };
  panels[i] = c;
  return { at: i, added: false };
}
