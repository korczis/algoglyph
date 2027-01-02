// The plate in full screen: the browser's own where it has one, and where it has none (an iPhone) or
// refuses, the same view laid over the page. Either way the view carries its way out, since the
// page's toolbar is not in it; Escape leaves both.

const OVER = 'plate-full';
let restore: (() => void) | null = null;

/** Whether `el` is shown in full screen, the browser's or the page's. */
export const inFullScreen = (el: Element): boolean => !!document.fullscreenElement || !!el.closest(`.${OVER}`);

/** Everything beside the way to `el`, which neither a key nor a reader's software may reach behind it. */
function others(el: Element): Element[] {
  const out: Element[] = [];
  for (let at: Element = el; at !== document.body && at.parentElement; at = at.parentElement) {
    out.push(...[...at.parentElement.children].filter((c) => c !== at && !c.hasAttribute('inert')));
  }
  return out;
}

const said = () => document.dispatchEvent(new Event('fullscreenchange')); // the stage measures itself anew

function cover(el: HTMLElement): void {
  const behind = others(el);
  const from = document.activeElement as HTMLElement | null;
  const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.preventDefault(); restore?.(); } };
  const away = () => restore?.();
  restore = () => {
    restore = null;
    el.classList.remove(OVER);
    document.documentElement.style.overflow = '';
    for (const b of behind) b.removeAttribute('inert');
    window.removeEventListener('keydown', key);
    window.removeEventListener('hashchange', away);
    from?.focus?.();
    said();
  };
  el.classList.add(OVER);
  document.documentElement.style.overflow = 'hidden';
  for (const b of behind) b.setAttribute('inert', '');
  window.addEventListener('keydown', key);
  window.addEventListener('hashchange', away);
  el.querySelector<HTMLElement>('[data-full-exit]')?.focus();
  said();
}

/** Into full screen, or out of it. */
export function fullScreen(el: HTMLElement | null): void {
  if (!el) return;
  if (restore) restore();
  else if (document.fullscreenElement) void document.exitFullscreen();
  else if (el.requestFullscreen) void el.requestFullscreen().catch(() => cover(el));
  else cover(el);
}
