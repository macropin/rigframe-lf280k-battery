/**
 * The end plate (the pack takes two), as it prints: a slab chamfered across its corners and
 * along its edges, with a plain hole for each of the six rods, the stiffening rib grid
 * standing on its outer face, cut back round every nut landing and stopping short of the
 * terminal band, and a pad along its bottom and top edges, as tall as its stack needs.
 * Print it as modelled, ribs up. See ../src/pack.ts.
 *
 *   npx brep export models/end-plate.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { params: g, pack: d } = batteryBox;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: 0, yMax: d.epHeight, zMin: 0, zMax: g.epThickness + d.padHeight },
  volume: volumes(batteryBox).endPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'end-plate', kind: 'plate' as const, shape: batteryBox.endPlate() }];

export default () => batteryBox.endPlate();
