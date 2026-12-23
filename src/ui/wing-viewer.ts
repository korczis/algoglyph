// The wing's full view (ADR 0029): a Flowbite modal, a native <dialog> so that Escape closes it,
// focus stays inside and the page behind is inert. It runs the wing's plate live with the plate's
// own parameter controls, Play/Pause, Step and Reseed, and links the wing, the plate, its code and
// its MCP tools. Its state is the address (#/?wing=<key>): opening and closing are route changes
// made by src/main.ts, so the browser's back button, a reload and a shared link all agree.
//
// Opening is the reader's action, so the plate plays (a reader who asked for reduced motion gets
// its first frame and a Play button). Nothing here asks for a camera: only a plate's own page does, on a press.
import { defaults, type ParamDef, type Params, type Plate, type Stat, type Theme } from '../core/plate';
import type { Stage } from '../core/stage';
import { ideHref, toolHref } from '../ide/links';
import type { WingCard } from '../landing/wings';

export interface WingViewerDeps {
  load(id: string): Promise<Plate | null>;
  seed(id: string): number;
  theme(): Theme;
  reducedMotion: boolean;
  /** Closing the view: the page moves its address back to the home page. */
  onClose(): void;
}

const BTN = 'inline-flex items-center justify-center min-h-[2.5rem] px-3 py-2 text-sm font-medium rounded-lg focus:outline-none focus:ring-4';
const PRIMARY = `${BTN} text-white bg-primary-700 hover:bg-primary-800 focus:ring-primary-300 dark:bg-primary-700 dark:hover:bg-primary-800 dark:focus:ring-primary-800`;
const SECONDARY = `${BTN} text-gray-900 bg-white border border-gray-300 hover:bg-gray-100 focus:ring-gray-100 dark:text-white dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700 dark:focus:ring-gray-700`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', attrs: Record<string, string> = {}, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A parameter's control, labelled; `when` hides it while its select is on another value. */
function control(d: ParamDef, params: Params, change: () => void): HTMLElement {
  const wrap = el('div', 'mb-3', { 'data-wing-param': d.key });
  const id = `wing-param-${d.key}`;
  const label = el('label', 'block mb-1 text-sm font-medium text-gray-900 dark:text-white', { for: id }, d.label);
  const value = el('span', 'ms-2 font-mono text-xs text-gray-600 dark:text-gray-300');
  if (d.kind === 'range') {
    const input = el('input', 'w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700', {
      id, type: 'range', min: String(d.min), max: String(d.max), step: String(d.step), value: String(params[d.key]),
    });
    value.textContent = String(params[d.key]);
    input.addEventListener('input', () => { params[d.key] = Number(input.value); value.textContent = input.value; });
    input.addEventListener('change', change);
    label.append(value);
    wrap.append(label, input);
  } else if (d.kind === 'select') {
    const sel = el('select', 'bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white', { id });
    for (const o of d.options) sel.append(el('option', '', { value: o.value }, o.label));
    sel.value = String(params[d.key]);
    sel.addEventListener('change', () => { params[d.key] = sel.value; change(); });
    wrap.append(label, sel);
  } else {
    const row = el('label', 'inline-flex items-center gap-2 text-sm font-medium text-gray-900 cursor-pointer dark:text-white', { for: id });
    const box = el('input', 'w-4 h-4 border-gray-300 rounded text-primary-600 focus:ring-primary-500 dark:bg-gray-700 dark:border-gray-600', { id, type: 'checkbox' });
    box.checked = Boolean(params[d.key]);
    box.addEventListener('change', () => { params[d.key] = box.checked; change(); });
    row.append(box, d.label);
    wrap.append(row);
  }
  return wrap;
}

export class WingViewer {
  private dialog: HTMLDialogElement | null = null;
  private stage: Stage | null = null;
  private card: WingCard | null = null;
  private plate: Plate | null = null;
  private params: Params = {};
  private seed = 0;
  private paused = false;
  private token = 0;
  private surface: HTMLElement | null = null;
  private playBtn: HTMLButtonElement | null = null;
  private stat: HTMLElement | null = null;

  constructor(private readonly deps: WingViewerDeps) {}

  /** The wing whose view is open, or ''. */
  get openKey(): string {
    return this.dialog?.open ? this.card?.key ?? '' : '';
  }

  /** Open the full view on a wing's plate (a wing with no live plate has none). */
  async open(card: WingCard): Promise<void> {
    if (!card.featured) return;
    if (this.openKey === card.key) return;
    const token = ++this.token;
    const id = card.featured.id;
    const [plate, { Stage }] = await Promise.all([this.deps.load(id), import('../core/stage')]);
    if (token !== this.token || !plate) return;
    this.teardown();
    this.card = card;
    this.plate = plate;
    this.params = defaults(plate);
    this.seed = this.deps.seed(id);
    this.paused = this.deps.reducedMotion;
    const d = this.build(card, plate);
    this.dialog = d;
    document.body.append(d);
    d.showModal();
    this.stage = new Stage(this.surface as HTMLElement, () => { if (this.dialog?.open) this.mount(); });
    this.mount();
  }

  /** Close the view (the route left it): no event goes back to the page. */
  close(): void {
    this.token++;
    this.teardown();
  }

  /** The theme changed: the plate mounts again in it. */
  restart(): void {
    if (this.dialog?.open) this.mount();
  }

  private teardown(): void {
    this.stage?.destroy();
    this.stage = null;
    const d = this.dialog;
    this.dialog = null;
    if (d) {
      d.removeEventListener('close', this.onClosed);
      if (d.open) d.close();
      d.remove();
    }
  }

  private readonly onClosed = () => {
    // Escape or the close button: the dialog is closed already; the address follows
    this.token++;
    this.stage?.destroy();
    this.stage = null;
    this.dialog?.remove();
    this.dialog = null;
    this.deps.onClose();
  };

  private mount(): void {
    if (!this.stage || !this.plate) return;
    this.stage.mount(this.plate, {
      params: this.params, seed: this.seed, theme: this.deps.theme(), paused: this.paused,
      onStats: (rows: Stat[]) => { if (this.stat) this.stat.textContent = rows.map((r) => `${r.label}: ${r.value}`).join('   '); },
      onLoopChange: (running) => {
        if (!this.playBtn) return;
        this.playBtn.textContent = running ? 'Pause' : 'Play';
        this.playBtn.setAttribute('aria-pressed', String(running));
        if (this.surface) this.surface.dataset.running = String(running);
      },
    });
  }

  private build(card: WingCard, plate: Plate): HTMLDialogElement {
    const f = card.featured as NonNullable<WingCard['featured']>;
    const d = el('dialog', 'w-[calc(100%-1rem)] max-w-5xl max-h-[calc(100dvh-1rem)] p-0 m-auto overflow-y-auto text-gray-900 bg-white border-0 rounded-lg shadow-xl backdrop:bg-gray-900/60 dark:bg-gray-800 dark:text-white', {
      'data-wing-dialog': card.key, 'aria-labelledby': 'wing-dialog-title',
    });
    d.addEventListener('close', this.onClosed);
    const head = el('div', 'flex items-start justify-between gap-3 p-4 border-b border-gray-200 sm:p-5 dark:border-gray-700');
    const titles = el('div', 'min-w-0');
    const wing = el('a', 'text-sm font-semibold text-primary-700 hover:underline dark:text-primary-400', { href: `#/c/${card.key}`, 'data-wing-link': 'wing' }, `${card.title} wing`);
    const title = el('h2', 'text-xl font-bold text-gray-900 sm:text-2xl dark:text-white', { id: 'wing-dialog-title' }, plate.title);
    titles.append(wing, title);
    const x = el('button', 'inline-flex items-center justify-center w-10 h-10 text-gray-600 rounded-lg shrink-0 hover:bg-gray-100 focus:outline-none focus:ring-4 focus:ring-gray-200 dark:text-gray-300 dark:hover:bg-gray-700 dark:focus:ring-gray-600', { type: 'button', 'aria-label': 'Close (Escape)', 'data-wing-close': '' });
    x.innerHTML = '<svg class="w-5 h-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 6l12 12M18 6L6 18"></path></svg>';
    x.addEventListener('click', () => d.close());
    head.append(titles, x);

    const body = el('div', 'grid gap-4 p-4 sm:p-5 lg:grid-cols-3');
    const stageCol = el('div', 'min-w-0 lg:col-span-2');
    const surface = el('div', 'relative w-full overflow-hidden bg-gray-100 rounded-lg dark:bg-gray-900', { 'data-wing-stage': plate.title });
    this.surface = surface;
    this.stat = el('p', 'mt-2 font-mono text-xs text-gray-600 break-words min-h-4 dark:text-gray-300', { 'data-wing-stat': '', 'aria-live': 'off' });
    stageCol.append(surface, this.stat);

    const side = el('div', 'min-w-0');
    side.append(el('p', 'mb-4 text-sm text-gray-600 dark:text-gray-300', {}, plate.summary));
    const bar = el('div', 'flex flex-wrap gap-2 mb-4');
    this.playBtn = el('button', PRIMARY, { type: 'button', 'data-wing-play': '', 'aria-pressed': 'false' }, 'Play');
    this.playBtn.addEventListener('click', () => { this.paused = !this.paused; this.stage?.setPaused(this.paused); });
    const step = el('button', SECONDARY, { type: 'button', 'data-wing-step': '' }, 'Step');
    step.addEventListener('click', () => { this.paused = true; this.stage?.step(); });
    const reseed = el('button', SECONDARY, { type: 'button', 'data-wing-reseed': '' }, 'Reseed');
    reseed.addEventListener('click', () => { this.seed = (this.seed * 1103515245 + 12345) >>> 0; this.mount(); });
    const reset = el('button', SECONDARY, { type: 'button', 'data-wing-defaults': '' }, 'Defaults');
    reset.addEventListener('click', () => { this.params = defaults(plate); this.rebuildParams(side, plate); this.mount(); });
    bar.append(this.playBtn, step, reseed, reset);
    side.append(bar);
    const params = el('div', '', { 'data-wing-params': '' });
    side.append(params);
    this.rebuildParams(side, plate);

    const links = el('div', 'flex flex-wrap gap-2 mt-4', { 'data-wing-links': '' });
    const open = el('a', PRIMARY, { href: `#/p/${f.id}`, 'data-wing-link': 'plate' }, 'Open the plate');
    const code = el('a', SECONDARY, { href: ideHref(f.id), 'data-wing-link': 'ide' }, 'Code and docs');
    links.append(open, code);
    if (f.tools.length) {
      for (const t of f.tools) {
        links.append(el('a', SECONDARY, { href: toolHref(t), 'data-wing-link': 'mcp', title: `Call the MCP tool ${t}` }, f.tools.length > 1 ? `MCP: ${t}` : 'Call it as an MCP tool'));
      }
    } else {
      links.append(el('a', SECONDARY, { href: '#/mcp', 'data-wing-link': 'mcp-all' }, 'Browse the MCP tools'));
    }
    links.append(el('a', SECONDARY, { href: `#/c/${card.key}`, 'data-wing-link': 'wing-all' }, `All ${card.total} in ${card.title}`));
    side.append(links);
    body.append(stageCol, side);
    d.append(head, body);
    return d;
  }

  /** (Re)draw the parameter controls from the current values. */
  private rebuildParams(side: HTMLElement, plate: Plate): void {
    const box = side.querySelector<HTMLElement>('[data-wing-params]');
    if (!box) return;
    box.replaceChildren();
    const shown = () => plate.params.filter((p) => !p.cosmetic && (!p.when || p.when.values.includes(String(this.params[p.when.key]))));
    const draw = () => {
      box.replaceChildren(...shown().map((p) => control(p, this.params, () => { this.mount(); draw(); })));
    };
    draw();
  }
}
