/**
 * The BMS on its own: its finned case on the two brackets across its underside, a mounting
 * hole near each bracket's tip beside the case; the B- and P- terminal boots standing out from
 * its sides at its connector end, a cable out of each towards the SB175; the balance socket in
 * its far end and the temperature sensor's and the Bluetooth adapter's leads out of its B- side.
 * Bought in, not a printed part: this is how the box places it. See ../src/bms.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { bmsCableEndY, bmsUnit } from '../src/bms.js';

const s = batteryBox.bmsSpec;

export const expected = {
  bounds: { xMin: -s.w / 2, xMax: s.w / 2, yMin: bmsCableEndY(), yMax: s.len, zMin: 0, zMax: s.h },
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bms', kind: 'device' as const, shape: bmsUnit(s) }];

export default () => bmsUnit(s);
