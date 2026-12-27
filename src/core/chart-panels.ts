// Which panel a chart is drawn in. A chart names its panel by `id`, never by its title: a title may
// carry a measured slope or the chosen modulation, and keyed by it every new wording opened one more
// panel while the old one stayed beside a picture it no longer described. A plate's one chart needs no
// id; a second chart shown at the same time carries one (test/chart-panels.test.ts reads every
// publisher for it). The charts of one frame are the charts of the run: a panel none of them is drawn in
// belongs to a run before, and goes.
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

/** Take away, in place, the panels of the charts not named; the names of those that went. */
export function dropPanels(panels: Chart[], keep: ReadonlySet<string>): string[] {
  const gone = panels.map(panelOf).filter((name) => !keep.has(name));
  for (let i = panels.length - 1; i >= 0; i--) if (!keep.has(panelOf(panels[i]))) panels.splice(i, 1);
  return gone;
}

/** What a frame's charts are handed to: a chart to draw, and the panels the run has. */
export interface ChartSink {
  /** Whether a panel's chart is drawn now (the stage's throttle). */
  ready(panel: string): boolean;
  draw(c: Chart): void;
  keep(panels: ReadonlySet<string>): void;
}

/**
 * Gathers the charts a run publishes in a frame. A chart held back by the throttle still says that its
 * panel is the run's. A frame without a chart says nothing (a plate may publish now and then), and so
 * does one whose charts hold no point yet: a lab knows only once it measured which charts it has.
 */
export function chartFrames(sink: ChartSink) {
  let panels = new Set<string>();
  let known = false;
  return {
    chart(c: Chart): void {
      const panel = panelOf(c);
      panels.add(panel);
      known ||= c.series.some((s) => s.points.length > 0);
      if (sink.ready(panel)) sink.draw(c);
    },
    /** The run has no chart at all. */
    none(): void { known = true; },
    /** The frame is over. */
    end(): void {
      if (known) sink.keep(panels);
      panels = new Set();
      known = false;
    },
  };
}
