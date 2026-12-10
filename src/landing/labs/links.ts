// How the rest of the site reaches the certified labs (ADR 0027): the build's labs, the link to a
// lab and the labs that certify a plate or a comparison lab. Type imports only, so the page's entry
// bundle carries these few lines and not the checkers (they load with the labs, on demand).
import type { Lab, Evidence } from '../../../scripts/lib/certified-labs.mjs';

/** What the build embeds: the labs resolved against this commit; the evidence loads with the labs. */
export interface LabsData { labs: Lab[]; evidence: Evidence | null }

declare const __ALGOGLYPH_LABS__: LabsData | undefined;

/** The build's labs, or null outside a build. */
export function builtLabs(): LabsData | null {
  return typeof __ALGOGLYPH_LABS__ === 'object' && __ALGOGLYPH_LABS__ !== null ? __ALGOGLYPH_LABS__ : null;
}

/** Link parameters (on the home route: `#/?cert=dijkstra&preset=towns&lie=1&step=3`). */
export const PARAMS = { lab: 'cert', preset: 'preset', seed: 'seed', lie: 'lie', step: 'step', max: 'max' } as const;

/** The link to a lab from anywhere in the site (a landing card, a plate, a comparison lab). */
export const labHref = (id: string, extra: { preset?: string; lie?: boolean } = {}): string => {
  const q = new URLSearchParams({ [PARAMS.lab]: id });
  if (extra.preset) q.set(PARAMS.preset, extra.preset);
  if (extra.lie) q.set(PARAMS.lie, '1');
  return `#/?${q}`;
};

/** The labs that certify what a plate or a comparison lab shows: by plate id, and by the lab holding the plate. */
export const labsOfPlate = (labs: readonly Lab[], plate: string): Lab[] => labs.filter((l) => l.plate === plate);
export const labsOfComparison = (labs: readonly Lab[], entries: readonly string[]): Lab[] => labs.filter((l) => entries.includes(l.plate));

