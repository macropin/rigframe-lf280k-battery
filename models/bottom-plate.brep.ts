/**
 * The bottom plate, as it prints: the stock plate, its column heads counterbored in its
 * underside, each counterbore's roof stepped in over bridging layers, the posts' rebates and the pack
 * pocket cut into its top face: a slot for each end plate's foot and the channel between for the
 * cassettes. Print it as modelled. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { boxWidth, boxDepth, plateThickness } = batteryBox.frame.params;

export const expected = {
  bounds: { xMin: 0, xMax: boxWidth, yMin: 0, yMax: boxDepth, zMin: 0, zMax: plateThickness },
  volume: volumes(batteryBox).bottomPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bottom-plate', kind: 'plate' as const, shape: batteryBox.bottomPlate() }];

export default () => batteryBox.bottomPlate();
