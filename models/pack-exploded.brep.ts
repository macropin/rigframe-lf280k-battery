/**
 * The pack spread along its stack: the first end plate, the cells and separators a gap
 * on, the second end plate two, the rods grown to reach, and each washer a gap off its
 * plate and each nut two; each strap goes along with its joint, and up a gap off the cells,
 * each busbar two and each of its bolts' heads three.
 * Not a printed part. See ../src/pack.ts and ../src/strap.ts.
 */
import { isoScrew } from 'rigframe';

import { asCompound, batteryBox } from '../src/battery-box.js';
import { strapLayout } from '../src/strap.js';

const { params: g, pack: d, frame } = batteryBox;
const gap = frame.params.explodeGap;
// The nuts, two gaps off their plates, are the furthest out.
const beyond = Math.max(d.padHeight, g.rodProtrusion, 2 * gap + g.rodWasherT + g.rodNutT);
// The straps, a gap up, stand over the end plates, their legs flush with them as built; the
// busbars' bolt heads, three up, over them.
const heads = g.cellHeightTotal + g.stackBusbarThickness + isoScrew(g.cellTerminalBolt).headHeight + 3 * gap;
const top = Math.max(strapLayout(g, d).legTop + gap, heads);

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: -beyond, yMax: d.assemblyLen + 2 * gap + beyond, zMin: 0, zMax: top },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts(gap);

export default () => asCompound(batteryBox.packParts(gap));
