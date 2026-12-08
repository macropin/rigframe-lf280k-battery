/**
 * The pack, assembled: four cells and five separators clamped between the two end plates
 * by six M6 rods, a washer and a nut on each rod at each plate, the rod flush with the
 * nut; a strap across each joint between two cells holds them down, the top rods through
 * its legs, and a busbar bolted across each joint, terminal to terminal. Not a printed part. See ../src/pack.ts and ../src/strap.ts.
 */
import { asCompound, batteryBox } from '../src/battery-box.js';

const { params: g, pack: d } = batteryBox;
const beyond = Math.max(d.padHeight, g.rodProtrusion);

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: -beyond, yMax: d.assemblyLen + beyond, zMin: 0, zMax: d.epHeight },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts();

export default () => asCompound(batteryBox.packParts());
