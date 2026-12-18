/**
 * The holder of the pack's main fuse, as it prints, on its base: a floor, open round the + terminal,
 * with a boss at its other end, a round pocket in it for the head of the bolt up through the fuse's
 * far tab; walls round the terminal and the fuse, open where the SB175's + cable comes in; and a
 * rebate round their tops for the lid (./fuse-lid.brep.ts). Nothing in it overhangs. See
 * ../src/fuse.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const L = batteryBox.fuseLayout;

export const expected = {
  bounds: { xMin: 0, xMax: L.bounds[2] - L.bounds[0], yMin: 0, yMax: L.bounds[3] - L.bounds[1], zMin: 0, zMax: L.lidTop - L.z0 },
  volume: volumes(batteryBox).fuseHolder,
  tolerancePct: 0.01,
};

/** From above the end the cable comes in at. */
export const view = [-0.9, -0.9, 1.5];

export const parts = () => [{ name: 'fuse-holder', kind: 'panel' as const, shape: batteryBox.fuseHolder() }];

export default () => batteryBox.fuseHolder();
