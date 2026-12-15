/**
 * The aluminium end plate, machined, as it is cut: the flat plate's outline from thicker plate,
 * `epAluminiumThickness` 12, milled back to epThickness round its edges — down each side for the
 * rods' landings, along its bottom out of the bottom plate's pocket and along its top under its
 * cap — so it fits the same rods and box. It bends less than the flat plate, for the cost of the
 * machining. Not a printed part. See ../src/pack.ts.
 *
 *   npx brep export models/machined-end-plate.brep.ts --stl --step
 */
import { design } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const box = design({ epAluminium: true, epAluminiumThickness: 12 });
const { params: g, pack: d } = box;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: 0, yMax: d.epHeight, zMin: 0, zMax: g.epAluminiumThickness },
  volume: volumes(box).aluminiumEndPlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'machined-end-plate', kind: 'aluminium' as const, shape: box.aluminiumEndPlate() }];

export default () => box.aluminiumEndPlate();
