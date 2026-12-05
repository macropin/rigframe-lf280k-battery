/**
 * A wall panel across an end of the pack bay (the box takes two), as it prints: laid flat, sized from its groove with the fit clearance all round.
 * See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [x, y, z] = batteryBox.bayPanels(0).find((b) => b.alongX === true)!.size;
const [run, thick] = true ? [x, y] : [y, x];

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: z, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).packEndPanel,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'pack-end-panel', kind: 'panel' as const, shape: batteryBox.packEndPanel() }];

export default () => batteryBox.packEndPanel();
