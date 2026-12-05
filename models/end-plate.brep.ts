/**
 * The end plate (the pack takes two), as it prints: a rounded, chamfered slab with a
 * plain hole for each of the six rods, and the stiffening rib grid standing on its outer
 * face, cut back round every nut landing and stopping short of the terminal band. Print it
 * as modelled, ribs up. See ../src/pack.ts.
 *
 *   npx brep export models/end-plate.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { params: g, pack: d } = batteryBox;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: 0, yMax: d.epHeight, zMin: 0, zMax: g.epThickness + g.epRibHeight },
  volume: volumes(batteryBox).endPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'end-plate', kind: 'plate' as const, shape: batteryBox.endPlate() }];

export default () => batteryBox.endPlate();
