/**
 * The pack, assembled: four cells and five separators clamped between the two end plates
 * by six M6 rods, a washer and a nut on each rod at each plate, the rod flush with the
 * nut. Not a printed part. See ../src/pack.ts.
 */
import { asCompound, batteryBox } from '../src/battery-box.js';

const { params: g, pack: d } = batteryBox;
const beyond = Math.max(g.epRibHeight, g.rodProtrusion);

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: -beyond, yMax: d.assemblyLen + beyond, zMin: 0, zMax: d.epHeight },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts();

export default () => asCompound(batteryBox.packParts());
