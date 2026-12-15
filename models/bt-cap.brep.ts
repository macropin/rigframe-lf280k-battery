/**
 * The cap over the BMS's Bluetooth adapter, as it prints: on its bottom face, its grip up. Its
 * thread, its flanks at 45°, screws into the adapter's cup behind the BMS bay's far end panel,
 * down onto the adapter's back (./bms-end-panel.brep.ts); the edge round its bottom is chamfered
 * at 45°, so its thread starts from nothing. See ../src/bluetooth.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const L = batteryBox.btLayout;

export const expected = {
  bounds: { xMin: 0, xMax: 2 * L.capCrest, yMin: 0, yMax: 2 * L.capCrest, zMin: 0, zMax: batteryBox.params.btCapHeight + L.grip.h },
  volume: volumes(batteryBox).btCap,
  // Its thread's spline may stand past its crest by its fit, either side: that, of its width.
  tolerancePct: (100 * L.threadFit) / L.capCrest,
};

/** Seen from low down, so its thread shows. */
export const view = [0.78, -1.3, 0.3];

export const parts = () => [{ name: 'bt-cap', kind: 'panel' as const, shape: batteryBox.btCap() }];

export default () => batteryBox.btCap();
