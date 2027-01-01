// Two values that lean on each other, drawn in turn, each from what the other leaves open. The path climbs along
// the ridge in right angles. How far a round still remembers the one before is measured, and it is the square
// of what binds the two.
import { num } from '../../../src/core/plate';
import { fmt } from '../../../src/engines/stochastic/sample';
import type { StochasticKernel } from '../../../src/engines/stochastic/trace';

/** A value from the bell curve by two even numbers (Box and Muller). */
export const bell = (u: number, v: number): number => Math.sqrt(-2 * Math.log(1 - u)) * Math.cos(2 * Math.PI * v);

/** One value given the other, when both have the spread 1 and the bond `rho` between them. */
export const given = (other: number, rho: number, z: number): number => rho * other + Math.sqrt(1 - rho * rho) * z;

/** Running sums of pairs, and the correlation they give. */
export class Pairs {
  private n = 0;
  private s = [0, 0, 0, 0, 0];
  add(x: number, y: number): void {
    this.n++;
    [x, y, x * x, y * y, x * y].forEach((v, i) => { this.s[i] += v; });
  }

  get correlation(): number {
    const [x, y, xx, yy, xy] = this.s.map((v) => v / this.n);
    return this.n < 2 ? 0 : (xy - x * y) / Math.sqrt((xx - x * x) * (yy - y * y));
  }
}

const FRAMES = 60;
const PATH = 60;
const SHOWN = 1500;
const EDGE = 4;

export interface GibbsResult { rounds: number; bond: number; memory: number }

export const kernel: StochasticKernel<GibbsResult> = {
  params: [
    { kind: 'range', key: 'rho', label: 'Bond between the two values', min: -0.95, max: 0.95, step: 0.05, value: 0.9, rebuild: true },
    { kind: 'range', key: 'start', label: 'Where both begin', min: -4, max: 4, step: 0.5, value: -4, rebuild: true },
    { kind: 'range', key: 'rounds', label: 'Rounds of two draws', min: 2000, max: 50000, step: 1000, value: 20000, rebuild: true },
  ],
  chart: { title: 'The bond measured in the walk', x: { label: 'rounds', log: true }, y: { label: 'correlation' } },
  *run(ops, cfg) {
    const rho = num(cfg, 'rho');
    const rounds = num(cfg, 'rounds');
    const pairs = new Pairs();
    const next = new Pairs();
    const cloud: [number, number][] = [];
    let x = num(cfg, 'start');
    let y = x;
    let path: [number, number][] = [[x, y]];
    let done = 0;
    for (let k = 1; k <= FRAMES; k++) {
      const end = Math.max(2 * k, Math.round(rounds * (k / FRAMES) ** 3));
      for (; done < end; done++) {
        const before = x;
        x = ops.evaluate(given, y, rho, bell(ops.rnd(), ops.rnd()));
        path.push([x, y]);
        y = ops.evaluate(given, x, rho, bell(ops.rnd(), ops.rnd()));
        path.push([x, y]);
        pairs.add(x, y);
        next.add(before, x);
        if (cloud.length < SHOWN) cloud.push([x, y]);
      }
      path = path.slice(-PATH);
      ops.point('measured', done, pairs.correlation);
      ops.point('set', done, rho);
      ops.frame([
        { kind: 'plot', title: 'the pairs drawn, and the last turns of the walk', x: [-EDGE, EDGE], y: [-EDGE, EDGE], lines: [{ pts: [...path], tone: 0.75, weight: 1.5 }], dots: [{ pts: [...cloud], tone: 0.4, size: 2, alpha: 0.5 }] },
      ], [
        { label: 'Rounds', value: fmt(done) },
        { label: 'Bond (measured)', value: fmt(pairs.correlation, 3) },
        { label: 'Bond as set', value: fmt(rho, 3) },
        { label: 'Kept from round to round (measured)', value: fmt(next.correlation, 3) },
        { label: 'Square of the bond', value: fmt(rho * rho, 3) },
        { label: 'Rounds worth one fresh pair, for the mean', value: fmt((1 + rho * rho) / (1 - rho * rho), 1) },
      ]);
      yield;
    }
    return { rounds: done, bond: pairs.correlation, memory: next.correlation };
  },
};
