/**
 * The pack spread along its stack: the first end plate, the cells and separators a gap
 * on, the second end plate two, the rods grown to reach, and each washer a gap off its
 * plate and each nut two. Not a printed part. See ../src/pack.ts.
 */
import { asCompound, batteryBox } from '../src/battery-box.js';

const { params: g, pack: d, frame } = batteryBox;
const gap = frame.params.explodeGap;
// The nuts, two gaps off their plates, are the furthest out.
const beyond = Math.max(g.epRibHeight, g.rodProtrusion, 2 * gap + g.rodWasherT + g.rodNutT);

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: -beyond, yMax: d.assemblyLen + 2 * gap + beyond, zMin: 0, zMax: d.epHeight },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.packParts(gap);

export default () => asCompound(batteryBox.packParts(gap));
