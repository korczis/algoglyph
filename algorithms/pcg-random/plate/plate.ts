// The plate: the numeric engine's, with this folder's kernel (ADR 0021 keeps an algorithm's code
// in its folder).
import { engine } from '../../../src/engines/numeric/index';
import { kernel } from './kernel';

export default engine.plate({ id: 'pcg-random', title: 'PCG random number generator', group: 'Random numbers' }, kernel);
