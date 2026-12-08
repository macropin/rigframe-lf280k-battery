/**
 * The cover over the BMS's Bluetooth adapter, as it prints: on its inner face, its countersinks
 * up. A plate the shape of the cup behind the pocket in the BMS bay's far end panel, a window over
 * the adapter's face to press its button through, and a countersunk hole in two opposite corners
 * for the screws that hold it on (./bms-end-panel.brep.ts). See ../src/bluetooth.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [x0, y0, x1, y1] = batteryBox.btLayout.outline;

export const expected = {
  bounds: { xMin: 0, xMax: x1 - x0, yMin: 0, yMax: y1 - y0, zMin: 0, zMax: batteryBox.params.btCoverThickness },
  volume: volumes(batteryBox).btCover,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bt-cover', kind: 'panel' as const, shape: batteryBox.btCover() }];

export default () => batteryBox.btCover();
