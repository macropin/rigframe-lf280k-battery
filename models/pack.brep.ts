/**
 * The pack, assembled: four cells, each in its cassette, five separators and a shim at each end,
 * clamped between the two printed end plates by six M6 rods, a washer, disc springs and a nut on
 * each rod at each end, the rod flush with the nut; a looped busbar bolted across each joint,
 * terminal to terminal; and the rubber pads on its top that the middle plate bears on. Not a
 * printed part. See ../src/pack.ts.
 */
import { asCompound, batteryBox } from '../src/battery-box.js';

const { params: g, pack: d } = batteryBox;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: -d.reach, yMax: g.stackLenMax + d.reach, zMin: 0, zMax: d.top + d.padT },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts();

export default () => asCompound(batteryBox.packParts());
