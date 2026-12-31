// The "More" menu of a plate's toolbar on a phone (ADR 0055): one row of controls stays above the
// picture and the rest opens here. Keys as WAI-ARIA describes a menu button: Down, Up, Home and End
// walk the items, Escape closes and gives the focus back to the button, Tab leaves.

/** Which item a key leads to, from item `at` of `n` (-1: none has the focus); null for any other key. */
export function itemAfter(key: string, at: number, n: number): number | null {
  if (!n) return null;
  if (key === 'ArrowDown') return (at + 1) % n;
  if (key === 'ArrowUp') return at <= 0 ? n - 1 : at - 1;
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  return null;
}

interface Menu {
  $root: HTMLElement;
  $nextTick(f: () => void): void;
}

/** The Alpine component of [data-more]: its button carries [data-more-button], its items role="menuitem". */
export const moreMenu = () => ({
  open: false,
  items(this: Menu): HTMLElement[] {
    return [...this.$root.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter((e) => e.offsetParent);
  },
  show(this: Menu & { open: boolean; items(): HTMLElement[] }, key = 'Home') {
    this.open = true;
    // the menu appears a frame after it opens, and a plate that draws slowly has few of them: an item
    // takes no focus before it is seen
    const enter = () => {
      if (!this.open) return;
      const all = this.items();
      if (all.length) all[itemAfter(key, -1, all.length) ?? 0]!.focus(); else requestAnimationFrame(enter);
    };
    this.$nextTick(enter);
  },
  /** `back`: the focus returns to the button, unless what closed the menu took it elsewhere. */
  close(this: Menu & { open: boolean }, back = true) {
    if (!this.open) return;
    this.open = false;
    if (back) this.$root.querySelector<HTMLElement>('[data-more-button]')?.focus();
  },
  key(this: Menu & { open: boolean; items(): HTMLElement[]; show(k?: string): void; close(back?: boolean): void }, e: KeyboardEvent) {
    // Tab moves on, and the menu does not stay open behind it
    if (e.key === 'Tab') { this.close(false); return; }
    // the page's own keys (arrows change the plate, Space pauses) are not meant here
    e.stopPropagation();
    if (e.key === 'Escape') { this.close(); return; }
    const all = this.items();
    // Space activates every item of a menu; a browser does it for a button and scrolls the page for a link
    const link = e.key === ' ' && all.find((i) => i === document.activeElement && i.tagName === 'A');
    if (link) { e.preventDefault(); link.click(); return; }
    const to = this.open ? itemAfter(e.key, all.indexOf(document.activeElement as HTMLElement), all.length) : null;
    if (to !== null) { e.preventDefault(); all[to]!.focus(); } else if (!this.open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      this.show(e.key);
    }
  },
});
