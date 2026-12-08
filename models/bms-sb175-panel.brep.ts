/**
 * The wall panel across the BMS bay's end at the BMS's connector end, as it prints: the BMS bay's
 * end panel, notched in its top edge for the SB175's nose to pass out through. Laid on its outer
 * face, its lips up. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(1, true, true);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).bmsSb175Panel,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bms-sb175-panel', kind: 'panel' as const, shape: batteryBox.bmsSb175Panel() }];

export default () => batteryBox.bmsSb175Panel();
