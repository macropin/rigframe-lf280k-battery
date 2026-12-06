/**
 * A wall panel across an end of the BMS bay (the box takes two), as it prints: laid on its outer face, its lips up, sized from its groove with the fit clearance all round.
 * See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(1, true);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).bmsEndPanel,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bms-end-panel', kind: 'panel' as const, shape: batteryBox.bmsEndPanel() }];

export default () => batteryBox.bmsEndPanel();
