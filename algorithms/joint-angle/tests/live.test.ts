// joint-angle on the reader's own arm (korczis/algoglyph#72, ADR 0037): the angle of a reading, the
// strip and what the plate says when there is no angle. References: arms built from a known angle
// in a picture that is not square, and the threshold of the model's card.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUNDS, palette as lookupPalette } from '../../../src/core/palette';
import type { PlateContext, Stat, Theme } from '../../../src/core/plate';
import { ARM_OFF, MIN_SCORE, type ArmReading, type ArmView } from '../../../src/core/pose/arm';
import { mulberry32 } from '../../../src/core/random';
import { angleOf, CAMERA, Strip, STRIP_MS, why } from '../plate/live';
import plate from '../plate/plate';
import { installBrowserStubs, p5Stub } from '../../../test/support/p5-stub';

installBrowserStubs();
afterEach(() => { vi.restoreAllMocks(); });

/** An arm bent by `angle` degrees in a 640 × 480 picture, its upper arm pointing `dir` degrees. */
function arm(angle: number, t = 0, score = 0.9, dir = 200): ArmReading {
  const at = (deg: number, r: number) => ({ x: (320 + r * Math.cos((deg * Math.PI) / 180)) / 640, y: (240 + r * Math.sin((deg * Math.PI) / 180)) / 480, score });
  return { t, side: 'left', shoulder: at(dir, 120), elbow: { x: 0.5, y: 0.5, score }, wrist: at(dir + angle, 90), score, aspect: 640 / 480 };
}
const view = (reading: ArmReading | null, frames: number): ArmView => ({ on: true, reading, frames });

describe('joint-angle live: the angle and the strip', () => {
  it('reads the angle of the picture in pixels, whichever way the arm points, and none under the score', () => {
    for (const a of [5, 45, 90, 135, 180]) for (const dir of [0, 77, 200]) expect(angleOf(arm(a, 0, 0.9, dir))).toBeCloseTo(a, 5);
    expect(angleOf(arm(90, 0, MIN_SCORE))).toBeCloseTo(90, 9);
    expect(angleOf(arm(90, 0, MIN_SCORE - 0.001))).toBeNaN();
  });

  it('takes each frame once, dates a frame without a person, and keeps the last seconds', () => {
    const s = new Strip();
    expect(s.rate()).toBeNaN();
    s.take(ARM_OFF, 0);
    expect(s.marks).toEqual([]);
    s.take(view(arm(90, 100), 1), 150); s.take(view(arm(90, 100), 1), 160);
    s.take(view(null, 2), 200);
    expect(s.marks.map((m) => m.t)).toEqual([100, 200]);
    expect(s.marks[1].angle).toBeNaN();
    expect(s.rate()).toBe(10);
    s.take(view(arm(60, STRIP_MS + 150), 3), 0);
    expect(s.marks.map((m) => m.t)).toEqual([200, STRIP_MS + 150]);
  });

  it('says why there is no angle', () => {
    expect(why(ARM_OFF)).toMatch(/Use your camera/);
    expect(why(view(null, 0))).toMatch(/first frame/);
    expect(why(view(null, 3))).toMatch(/Nobody/);
    expect(why(view(arm(90, 0, 0.21), 3))).toMatch(/0\.21, under 0\.3/);
  });
});

describe('joint-angle live: the plate', () => {
  function mount(o: { width?: number; theme?: Theme; arm?: () => ArmView; thumbnail?: boolean; interactive?: boolean } = {}) {
    let rows: Stat[] = []; const texts: string[] = [];
    const width = o.width ?? 800;
    const base = p5Stub() as unknown as Record<string | symbol, unknown>;
    const p = new Proxy(base, { get: (t, k) => (k === 'text' ? (s: string) => { texts.push(s); } : t[k]) });
    const ctx: PlateContext = {
      width, height: Math.round(width / plate.aspectAt!(width)), params: { ...Object.fromEntries(plate.params.map((d) => [d.key, d.value])), [CAMERA.param]: CAMERA.value },
      seed: 1, rnd: mulberry32(1), theme: o.theme ?? 'dark', ...GROUNDS[o.theme ?? 'dark'], thumbnail: o.thumbnail ?? false,
      ...(o.interactive === false ? { interactive: false } : {}), ...(o.arm ? { arm: o.arm } : {}),
      palette: () => lookupPalette('abyss'), stats: (r) => { rows = r; }, chart() {},
    };
    const sim = plate.create(p as never, ctx);
    sim.setup();
    return { sim, texts, draw: () => { texts.length = 0; sim.draw(); }, read: (l: string) => rows.find((r) => r.label === l)?.value };
  }

  it('waits for the camera, then shows the angle, the score and the arm, and no angle it is not sure of', () => {
    for (const [width, theme] of [[800, 'dark'], [360, 'light']] as const) {
      let v: ArmView = ARM_OFF;
      const h = mount({ width, theme, arm: () => v });
      h.draw();
      expect([h.read('Input'), h.read('Angle in the picture'), h.read('Arm')]).toEqual(['waiting for the camera', '—', '—']);
      expect(h.texts.join()).toMatch(/Use your camera/);
      v = view(arm(70, 100), 1); h.draw();
      v = view(arm(72.5, 200), 2); h.draw();
      expect([h.read('Input'), h.read('Angle in the picture'), h.read('Arm'), h.read('Frames read')]).toEqual(['your arm, live', '72.5 °', 'your left', '2']);
      expect(h.read('Lowest score')).toBe('0.90 (no angle under 0.3)');
      expect(h.read('Frames a second')).toBe('10.0');
      expect(h.texts).toContain('72.5°');
      v = view(arm(72.5, 300, 0.2), 3); h.draw();
      expect(h.read('Angle in the picture')).toBe('—');
      expect(h.texts.join()).toMatch(/Not sure of the arm/);
      v = ARM_OFF; h.draw();
      expect([h.read('Input'), h.read('Angle in the picture')]).toEqual(['waiting for the camera', '—']);
    }
  });

  it('keeps the drawn arm by default, and in a thumbnail, a card and a page without a camera', () => {
    expect(plate.params.find((d) => d.key === CAMERA.param)!.value).toBe('drawn');
    for (const o of [{ thumbnail: true }, { interactive: false }]) expect(mount(o).sim.pace!().kind).toBe('replay');
    const none = mount();
    none.draw();
    expect(none.read('Input')).toBe('waiting for the camera');
  });
});
