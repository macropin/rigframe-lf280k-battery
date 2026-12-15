/**
 * The pack with flat aluminium end plates (`epAluminium`), each under its printed cap: the same
 * cassettes, rods, springs and nuts as the printed pack, in the same box. Not a printed part. See
 * ../src/pack.ts.
 */
import { asCompound, design } from '../src/battery-box.js';

const box = design({ epAluminium: true });
const { params: g, pack: d } = box;

export const expected = {
  // The rods' tips are the furthest out; the caps stand past the plates' faces.
  bounds: { xMin: 0, xMax: d.epWidth, yMin: -d.rodReach, yMax: g.stackLenMax + d.rodReach, zMin: 0, zMax: d.top + d.padT },
  tolerancePct: 0.01,
};

export const parts = () => box.packParts();

export default () => asCompound(box.packParts());
