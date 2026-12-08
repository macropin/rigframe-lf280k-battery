/**
 * A wall panel along a side of the pack bay, either side of the mid-span post (the box takes four), as it prints: laid on its outer face, its lips and the cup and ribs behind its hand grab up, sized from its groove with the fit clearance all round.
 * See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(0, false);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).packSidePanel,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'pack-side-panel', kind: 'panel' as const, shape: batteryBox.packSidePanel() }];

export default () => batteryBox.packSidePanel();
