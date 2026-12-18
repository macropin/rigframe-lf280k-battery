/**
 * The pack spread along its stack: the first end plate, the cassettes, cells, separators and
 * shims a gap on, the second end plate two, the rods grown to reach; each washer a gap off its
 * plate, its disc springs two and its nut three; each busbar and pad a gap up, each of the
 * busbars' nuts two. Not a printed part. See ../src/pack.ts.
 */
import { isoNut } from 'rigframe';

import { asCompound, batteryBox } from '../src/battery-box.js';
import { isoWasher } from '../src/pack.js';

const { params: g, pack: d, frame } = batteryBox;
const gap = frame.params.explodeGap;
// The nuts, three gaps off their plates, and the rods out to them.
const beyond = Math.max(d.reach, d.rodReach + 3 * gap);
// The pads a gap up off the tops, and the busbars' nuts on their washers two off the terminals.
const above = Math.max(d.top + d.padT + gap, d.cellTop + g.stackBusbarThickness + isoWasher(g.cellStudD).t + isoNut(g.cellStudD).thickness + 2 * gap);

export const expected = {
  bounds: {
    xMin: 0,
    xMax: d.epWidth,
    yMin: -beyond,
    yMax: g.stackLenMax + 2 * gap + beyond,
    zMin: 0,
    zMax: above,
  },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts(gap);

export default () => asCompound(batteryBox.packParts(gap));
