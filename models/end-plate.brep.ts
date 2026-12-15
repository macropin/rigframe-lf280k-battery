/**
 * The printed end plate (the pack takes two, unless it has aluminium ones), as it prints, inner
 * face down: a slab with rounded corners and a plain hole for each of the six rods; on its outer
 * face, between the bottom plate's pocket and the middle plate, a solid band down each side edge,
 * a pocket in it round each rod's landing, open to the edge, a solid head band across its top
 * round the hand slot, and between them a grid of ribs; above, in the middle plate's pocket, a top
 * band as thick as an aluminium plate's cap. Print it as modelled, ribs up. See ../src/pack.ts.
 *
 *   npx brep export models/end-plate.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { pack: d } = batteryBox;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: 0, yMax: d.top, zMin: 0, zMax: d.epDepth },
  volume: volumes(batteryBox).endPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'end-plate', kind: 'plate' as const, shape: batteryBox.endPlate() }];

export default () => batteryBox.endPlate();
