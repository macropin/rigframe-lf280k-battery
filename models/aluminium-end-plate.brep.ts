/**
 * The aluminium end plate, flat, as it is cut: the pack's two in place of the printed ones with
 * `epAluminium`, each under a printed cap. A plate epThickness thick, cut from sheet, its corners
 * rounded, a plain hole for each of the six rods and the hand slot: nothing to machine across its
 * faces, so the better buy. Not a printed part. See ../src/pack.ts, and machined-end-plate for the
 * stiffer one.
 *
 *   npx brep export models/aluminium-end-plate.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { params: g, pack: d } = batteryBox;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: 0, yMax: d.epHeight, zMin: 0, zMax: g.epAluminiumThickness },
  volume: volumes(batteryBox).aluminiumEndPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'aluminium-end-plate', kind: 'aluminium' as const, shape: batteryBox.aluminiumEndPlate() }];

export default () => batteryBox.aluminiumEndPlate();
