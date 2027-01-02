// What a page shows once it stands still (scripts/site-i18n-browser.mjs).
/** What `look` finds once two looks in a row, `pause` ms apart, find as much; an empty first look is only a first look. */
export async function settled(look, pause, times = 12) {
  let seen = null;
  for (let last, i = 0; i < times && (seen === null || last !== seen.length); i++) {
    last = seen?.length;
    await pause();
    seen = await look();
  }
  return seen;
}
