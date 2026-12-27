// A p5 that keeps what a plate writes on its canvas and where, with a letter half as wide as the text
// is high (Inter's lower case is about that), so a test can say which text leaves its place.
export interface Written { text: string; left: number; right: number; y: number; size: number }

export function textRecorder(): { p: never; written: Written[] } {
  const written: Written[] = [];
  let size = 12;
  let align = 'LEFT';
  const width = (s: string) => 0.5 * size * s.length;
  const answers: Record<string, (...a: never[]) => unknown> = {
    textSize: (s: number) => { size = s; },
    textAlign: (x: string) => { align = x; },
    textWidth: width,
    text: (s: unknown, x: number, y: number, box?: number) => {
      const w = box ?? width(String(s));
      const left = box !== undefined || align === 'LEFT' ? x : align === 'RIGHT' ? x - w : x - w / 2;
      written.push({ text: String(s), left, right: left + w, y, size });
    },
  };
  const nothing = new Proxy({}, { get: () => () => undefined, set: () => true });
  const p = new Proxy({}, {
    get: (_t, key) => (key === 'drawingContext' ? nothing
      : typeof key === 'string' && /^[A-Z_]+$/.test(key) ? key : answers[String(key)] ?? (() => undefined)),
  });
  return { p: p as never, written };
}
