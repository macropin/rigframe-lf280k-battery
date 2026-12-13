/**
 * The wall panel across the pack bay's far end, as it prints: laid on its outer face, its lips up,
 * sized from its groove with the fit clearance all round. The one at the SB175's end carries the
 * rating plate (pack-rating-panel). See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(0, true);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).packEndPanel,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'pack-end-panel', kind: 'panel' as const, shape: batteryBox.packEndPanel() }];

export default () => batteryBox.packEndPanel();
