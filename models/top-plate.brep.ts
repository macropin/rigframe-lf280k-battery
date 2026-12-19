/**
 * The top plate, as it prints, turned over from how it sits: the stock plate, the posts' rebates
 * in its underside, up here, its column heads counterbored in its top face, and the two holes the
 * SB175 hangs from under it, counterbored there too for its bolts' heads, each counterbore's roof
 * stepped in over bridging layers. Print it as modelled, counterbores on the bed. See
 * ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { boxWidth, boxDepth, plateThickness } = batteryBox.frame.params;

export const expected = {
  bounds: { xMin: 0, xMax: boxWidth, yMin: 0, yMax: boxDepth, zMin: 0, zMax: plateThickness },
  volume: volumes(batteryBox).topPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'top-plate', kind: 'plate' as const, shape: batteryBox.topPlate() }];

export default () => batteryBox.topPlate();
