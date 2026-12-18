// The plate: the geometry engine's, with this folder's kernel (ADR 0021 keeps an algorithm's code in
// its folder). The engine's worker knows only the kernels of src/kernels/geometry, so a looping
// run is built in slices on the page, the engine's own fallback.
import { engine } from '../../../src/engines/geometry/index';
import { kernel } from './kernel';

export default engine.plate({ id: 'geofence-margin', title: 'Signed margin to a geofence', group: 'Geodesy' }, kernel);
