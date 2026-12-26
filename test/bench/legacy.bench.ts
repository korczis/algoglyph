// The live algorithms whose folder has no bench file of its own yet, or that have no folder yet
// (config/algorithm-folders-baseline.txt): timed from here, so `just algo bench --all` leaves none
// out. The list is what is missing, never typed. BENCH_IDS narrows it to the ids it names.
import { existsSync, readdirSync } from 'node:fs';
import { ENTRIES } from '../../src/core/catalogue';
import { bench } from '../support/bench';

const own = (id: string) => existsSync(`algorithms/${id}/benches`)
  && readdirSync(`algorithms/${id}/benches`).some((f) => f.endsWith('.bench.ts'));
const only = process.env.BENCH_IDS?.split(',');
for (const e of ENTRIES) if (e.status === 'live' && !own(e.id) && (!only || only.includes(e.id))) bench(e.id);
