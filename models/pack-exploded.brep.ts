/**
 * The pack spread along its stack: the first end plate, the cells and separators a gap
 * on, the second end plate two, the rods grown to reach, and each washer a gap off its
 * plate and each nut two; each rail goes along with the stack, and out across the pack a gap
 * off its rod, each busbar a gap up off its terminals and each of its bolts' heads two.
 * Not a printed part. See ../src/pack.ts and ../src/rail.ts.
 */
import { isoScrew } from 'rigframe';

import { asCompound, batteryBox } from '../src/battery-box.js';
import { railLayout } from '../src/rail.js';

const { params: g, pack: d, frame } = batteryBox;
const gap = frame.params.explodeGap;
// The nuts, two gaps off their plates, are the furthest out.
const beyond = Math.max(d.padHeight, g.rodProtrusion, 2 * gap + g.rodWasherT + g.rodNutT);
// The rails, a gap out either side.
const r = railLayout(g, d);
// The busbars' bolt heads, two up, over the end plates.
const heads = g.cellHeightTotal + g.stackBusbarThickness + isoScrew(g.cellTerminalBolt).headHeight + 2 * gap;

export const expected = {
  bounds: {
    xMin: r.out - gap,
    xMax: d.epWidth - r.out + gap,
    yMin: -beyond,
    yMax: d.assemblyLen + 2 * gap + beyond,
    zMin: 0,
    zMax: Math.max(d.epHeight, heads),
  },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts(gap);

export default () => asCompound(batteryBox.packParts(gap));
