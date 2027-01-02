// The view of the `two-rounds-of-zones` trace adapter (adsb-cpr): for latitude and then for longitude the
// whole turn twice, cut into the zones of the even report above and of the odd one below, with the zone found
// in each filled and the place in it marked. The marks of the right zones stand under each other.
// Discovered by src/contract/views.ts. Numbers and fixed words only.
import type { ContractView } from '../views';

export const ADAPTER = 'two-rounds-of-zones';

interface Round { of: string; zones: number; even: number; odd: number; index: number; even_zone: number; odd_zone: number; even_at: number; odd_at: number }
const PARTS = 131072;
// as wide as a phone, so that the words keep their size there
const W = 360;
const BAND = 22;
const ROW = 104;
const ROW_LABELS: Record<string, string> = { latitude: 'Latitude', longitude: 'Longitude' };
const STEP_LABELS: Record<string, string> = { latitude: 'latitude', longitude: 'longitude' };

/** One turn cut into zones, the found one filled, the place marked. */
function band(y: number, zones: number, zone: number, part: number): string {
  const wide = W / zones;
  const at = (zone + part / PARTS) * wide;
  const cuts = Array.from({ length: zones - 1 }, (_, k) => `M${((k + 1) * wide).toFixed(2)} ${y}v${BAND}`).join('');
  return `<rect class="fill-gray-100 dark:fill-gray-800" x="0" y="${y}" width="${W}" height="${BAND}"/>`
    + `<rect class="fill-blue-300 dark:fill-blue-700" data-zone="${Math.round(zone)}" x="${(zone * wide).toFixed(2)}" y="${y}" width="${wide.toFixed(2)}" height="${BAND}"/>`
    + `<path class="fill-none stroke-gray-400 dark:stroke-gray-500" stroke-width="0.6" d="${cuts}"/>`
    + `<path class="fill-none stroke-red-600 dark:stroke-red-400" stroke-width="2" d="M${at.toFixed(2)} ${y - 3}v${BAND + 6}"/>`;
}

const fewer = (u: Round) => Math.max(1, u.zones - 1);
const degrees = (v: number) => Number(v).toFixed(5);

export const view: ContractView = {
  svg(_input, frames, upto) {
    const shown = (frames as Round[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The whole turn cut into the zones of the even report above and of the odd one below, the zone found in each filled and the place marked" viewBox="0 0 ${W} ${Math.max(1, frames.length) * ROW}" class="w-full h-auto max-w-xl mx-auto">`
      + shown.map((u, k) => `<text class="fill-gray-900 dark:fill-white" x="0" y="${k * ROW + 16}" font-size="13">${ROW_LABELS[u.of] ?? ''}: even zone ${Math.round(u.even_zone)} of ${Math.round(u.zones)}, odd zone ${Math.round(u.odd_zone)} of ${Math.round(fewer(u))}</text>`
        + band(k * ROW + 28, u.zones, u.even_zone, u.even) + band(k * ROW + 62, fewer(u), u.odd_zone, u.odd)).join('')
      + '</svg>';
  },
  caption(frames, at, mode) {
    if (mode !== 'step') return `${frames.length} rounds in the trace the script emitted.`;
    const k = Math.max(1, Math.min(at, frames.length));
    const u = (frames as Round[])[k - 1];
    if (!u) return 'No round made yet.';
    return `Round ${k} of ${frames.length}, ${STEP_LABELS[u.of] ?? ''}: index ${Math.round(u.index)}, so the even report is in zone ${Math.round(u.even_zone)} at ${degrees(u.even_at)}° and the odd one in zone ${Math.round(u.odd_zone)} at ${degrees(u.odd_at)}°.`;
  },
};
