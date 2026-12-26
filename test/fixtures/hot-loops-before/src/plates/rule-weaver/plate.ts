// Frozen for test/hot-loops: algorithms/rule-weaver/plate/plate.ts as it was before fix/hot-loop-imports, verbatim except that
// imports outside the frozen files point at today's modules under src/.
import { paletteParam, ramp } from '../../../../../../src/core/palette';
import { bool, num, str, type PlateCode } from '../../../../../../src/core/plate';
import { Raster } from '../../../../../../src/core/raster';
import { binary, neighbourhoods, next } from '../../../../../../algorithms/rule-weaver/plate/rule';
import { Pacer, paceParam } from '../../../../../../src/core/pace';
import { runsParam, StreamStop } from '../../../../../../src/plates/_shared/settle/settle';

export const ruleWeaver: PlateCode = {
  id: 'rule-weaver',
  mode: '2d',
  aspect: 16 / 10,
  thumbnailFrames: 220,
  params: [
    { kind: 'range', key: 'rule', label: 'Rule', min: 0, max: 255, step: 1, value: 30 },
    { kind: 'range', key: 'cell', label: 'Cell size (px)', min: 2, max: 12, step: 1, value: 4,
      rebuild: true },
    {
      kind: 'select', key: 'start', label: 'First row', value: 'single', rebuild: true,
      options: [
        { value: 'single', label: 'A single live cell' },
        { value: 'random', label: 'Random, 50 %' },
        { value: 'sparse', label: 'Random, 8 %' },
      ],
    },
    paceParam(),
    // a stop costs nothing, so its top is not a budget's: past 100 000 generations a reader lets
    // it run on (0)
    runsParam({ unit: 'generations', max: 100_000,
      note: 'A generation is one new row below the first.' }),
    { kind: 'toggle', key: 'legend', label: 'Show the rule legend', value: true },
    paletteParam('riso'),
  ],
  pace: { kind: 'stream', unit: 'generations' },
  create(p, ctx) {
    const params = ctx.params;
    const pacer = new Pacer('stream', 'generations', 8);
    let raster: Raster;
    let row: Uint8Array;
    let hood: Uint8Array;
    let nextRow: Uint8Array;
    let generation = 0;
    // live cells of generation 0, against which a rule that conserves them (184) is read
    let firstAlive = 0;
    let cell = 4;
    // a run is one generation, a row computed below the first (src/plates/_shared/settle)
    const stop = new StreamStop(params, 1);

    const paint = (y: number) => {
      const pal = ctx.palette();
      for (let x = 0; x < row.length; x++) {
        if (row[x]) {
          const c = ramp(pal, hood[x] / 7);
          raster.set(x, y, c[0], c[1], c[2]);
        } else raster.set(x, y, ctx.bg[0], ctx.bg[1], ctx.bg[2]);
      }
    };

    return {
      pace: () => pacer.report(false, params),
      setup() {
        cell = num(params, 'cell');
        const cols = Math.floor(ctx.width / cell);
        const rows = Math.floor(ctx.height / cell);
        raster = new Raster(cols, rows);
        raster.fill(ctx.bg);
        row = new Uint8Array(cols);
        hood = new Uint8Array(cols);
        nextRow = new Uint8Array(cols);
        const start = str(params, 'start');
        if (start === 'single') row[Math.floor(cols / 2)] = 1;
        else {
          const density = start === 'sparse' ? 0.08 : 0.5;
          for (let i = 0; i < cols; i++) row[i] = ctx.rnd() < density ? 1 : 0;
        }
        firstAlive = 0;
        for (let i = 0; i < cols; i++) firstAlive += row[i];
        hood.fill(7);
        // the first row is generation 0; each step below adds one, so the label is the row shown
        paint(0);
        generation = 0;
        stop.reset();
      },
      draw() {
        const rule = num(params, 'rule');
        // clamped to the stop: the frame that reaches it steps only the generations left
        const steps = stop.allow(ctx.thumbnail ? 2 : pacer.take(params));
        stop.advance(steps);
        for (let k = 0; k < steps; k++) {
          // hood keeps the parents' neighbourhoods, so paint() colours a cell by its birth
          neighbourhoods(row, hood);
          next(rule, hood, nextRow);
          [row, nextRow] = [nextRow, row];
          generation++;
          if (generation >= raster.h) raster.scrollUp(1);
          paint(Math.min(generation, raster.h - 1));
        }
        p.background(...ctx.bg);
        raster.blit(p, false, 0, 0, raster.w * cell, raster.h * cell);

        if (bool(params, 'legend')) {
          const pal = ctx.palette();
          const s = 7;
          const pad = 10;
          const w = 8 * (3 * s + 6) + pad * 2 - 6;
          p.noStroke();
          p.fill(ctx.bg[0], ctx.bg[1], ctx.bg[2], 225);
          p.rect(pad, pad, w, s * 2 + 30, 6);
          for (let k = 7; k >= 0; k--) {
            const x0 = pad * 2 + (7 - k) * (3 * s + 6);
            const y0 = pad * 2;
            for (let b = 0; b < 3; b++) {
              const on = (k >> (2 - b)) & 1;
              if (on) p.fill(...ctx.fg);
              else p.fill(ctx.fg[0], ctx.fg[1], ctx.fg[2], 40);
              p.rect(x0 + b * s, y0, s - 1, s - 1);
            }
            const out = (rule >> k) & 1;
            if (out) p.fill(...ramp(pal, k / 7));
            else p.fill(ctx.fg[0], ctx.fg[1], ctx.fg[2], 40);
            p.rect(x0 + s, y0 + s + 2, s - 1, s - 1);
          }
          p.fill(...ctx.fg);
          p.textFont('monospace');
          p.textSize(11);
          p.text(`RULE ${rule}  ${binary(rule)}`, pad * 2, pad * 2 + s * 2 + 16);
        }

        let alive = 0;
        for (let i = 0; i < row.length; i++) alive += row[i];
        const percent = (n: number) => `${((100 * n) / row.length).toFixed(1)} %`;
        ctx.stats([
          { label: 'rule', value: `${rule} = ${binary(rule)}₂` },
          { label: 'generation', value: generation.toLocaleString('en') },
          { label: 'live cells', value: percent(alive) },
          { label: 'live cells in the first row', value: percent(firstAlive) },
          { label: 'width', value: `${row.length} cells (ring)` },
          pacer.row(params),
          ...stop.rows(),
        ]);
      },
    };
  },
};

export default ruleWeaver;
