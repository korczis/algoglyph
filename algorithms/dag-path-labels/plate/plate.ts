// The plate: the graph engine's, with this folder's kernel (ADR 0021 keeps an algorithm's code in
// its folder). The engine's worker knows only the kernels of src/kernels/graph, so a looping run is
// built in slices on the page, the engine's own fallback.
import { engine } from '../../../src/engines/graph/index';
import { kernel } from './kernel';

export default engine.plate({ id: 'dag-path-labels', title: 'Paths of a DAG, counted by the labels they pass', group: 'Digraphs' }, kernel);
