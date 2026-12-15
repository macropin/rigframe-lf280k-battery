/**
 * The wall panel across the BMS bay's far end, as it prints: laid on its outer face, its lips up,
 * sized from its groove with the fit clearance all round. The BMS's Bluetooth adapter sits in a
 * cup standing up off its inner face, threaded inside for the cap that holds it
 * (./bt-cap.brep.ts), over a window through the panel to press its button through; a slot through
 * the cup's wall, between two walls, takes the adapter's plug, open at its end for the lead
 * (../src/bluetooth.ts). The other end's is notched for the SB175 (./bms-sb175-panel.brep.ts).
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
