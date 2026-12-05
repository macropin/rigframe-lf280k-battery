/**
 * A wall panel along a side of the BMS bay, either side of the mid-span post (the box takes four), as it prints: laid flat, sized from its groove with the fit clearance all round.
 * See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [x, y, z] = batteryBox.bayPanels(1).find((b) => b.alongX === false)!.size;
const [run, thick] = false ? [x, y] : [y, x];

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: z, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).bmsSidePanel,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bms-side-panel', kind: 'panel' as const, shape: batteryBox.bmsSidePanel() }];

export default () => batteryBox.bmsSidePanel();
