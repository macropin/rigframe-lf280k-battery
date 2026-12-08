/**
 * The wall panel across the BMS bay's far end, as it prints: laid on its outer face, its lips up,
 * sized from its groove with the fit clearance all round. The BMS's Bluetooth adapter sits in a
 * pocket in its outer face, a cup standing up behind it, its seat at 45°; its plug's arm runs off
 * the pocket to the exit its lead turns in through, and a pilot hole in two opposite corners takes
 * the cover's screws (./bt-cover.brep.ts, ../src/bluetooth.ts).
 * The other end's is notched for the SB175 (./bms-sb175-panel.brep.ts).
 * Shown from below, where its pocket is. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(1, true);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).bmsEndPanel,
  tolerancePct: 0.01,
};

/** Seen from below, where its pocket is. */
export const view = [0.78, -1.3, -0.95];

export const parts = () => [{ name: 'bms-end-panel', kind: 'panel' as const, shape: batteryBox.bmsEndPanel() }];

export default () => batteryBox.bmsEndPanel();
