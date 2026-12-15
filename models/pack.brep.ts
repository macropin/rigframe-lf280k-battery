/**
 * The pack, assembled: four cells and five separators clamped between the two end plates
 * by six M6 rods, a washer and a nut on each rod at each plate, the rod flush with the
 * nut; a rail along the stack on each rod keeps the rods off the cells, the top ones over the
 * cells' shoulders holding them down, their legs flush with the end plates' tops; and a busbar
 * bolted across each joint, terminal to terminal. Not a printed part. See ../src/pack.ts and
 * ../src/rail.ts.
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
