/**
 * The cover over a joiner narrower than its column's hex channel (the box takes one a column with
 * `joinerCover`), as it prints: on its cap, its open foot up. A hex sleeve pushed over the joiner,
 * filling the channel round it so the joiner cannot turn, its cap over the joiner's top end to keep it
 * from sliding down, bored for the top plate's bolt. It goes in the column cap up, turned over from how
 * it prints. Its wall is one line wide: slice it with Arachne walls. See ../src/column.ts.
 *
 *   npx brep export models/joiner-cover.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { coverLayout } from '../src/column.js';
import { volumes } from '../src/volumes.js';

const spec = batteryBox.coverSpec;
const { outerAf } = coverLayout(spec);

export const expected = {
  // Across its corners along x, across its flats along y.
  bounds: { xMin: 0, xMax: (2 * outerAf) / Math.sqrt(3), yMin: 0, yMax: outerAf, zMin: 0, zMax: spec.len + spec.cap },
  volume: volumes(batteryBox).joinerCover,
  tolerancePct: 0.01,
};

/** From below, so its cap and the bolt's hole show. */
export const view = [0.78, -1.3, -1.1];

export const parts = () => [{ name: 'joiner-cover', kind: 'panel' as const, shape: batteryBox.joinerCover() }];

export default () => batteryBox.joinerCover();
