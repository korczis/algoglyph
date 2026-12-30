// The DOM helpers every hand-built view shares (the flow editor, the livebook): elements made
// from data with text set as text, never parsed as markup, and the roles the views use for
// buttons, inputs, links, labels and cards. A button's, field's and chip's look is a class of
// src/styles/app.css and only there (rule project.one-control-one-code-block).
import type { RGB } from './palette';

export type Attrs = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;

/** Create an element; strings become text nodes, never markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export const SVG = 'http://www.w3.org/2000/svg';
export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** A number for reading: grouped, at most six significant digits, exponents at the extremes. */
export const fmt = (v: number) => (!Number.isFinite(v) ? String(v) : Math.abs(v) >= 1e5 || (v !== 0 && Math.abs(v) < 1e-3)
  ? v.toExponential(3) : Number(v.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 }));

export const rgb = (c: RGB) => `rgb(${c[0]} ${c[1]} ${c[2]})`;
export const BTN = 'btn-secondary';
export const BTN_PRIMARY = 'btn-primary';
export const INPUT = 'field';
export const CHIP = 'chip';
export const LINK = 'link';
export const LABEL = 'block mb-1 text-sm font-medium text-gray-900 dark:text-white';
export const CARD = 'bg-white border border-gray-200 rounded-lg shadow-sm dark:bg-gray-800 dark:border-gray-700';
