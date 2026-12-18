/**
 * The fuse holder's lid, as it prints, on its underside, as it is fitted: a plate that drops into
 * the rebate round the holder's walls (./fuse-holder.brep.ts), with a hood over the bolt through
 * the fuse's far tab, its bore closed by a cone steeper than 45°, and a peg at its other end: the
 * two reach up to just under the middle plate, which keeps the lid on. See ../src/fuse.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const L = batteryBox.fuseLayout;
const span = (k: 0 | 1) => Math.max(...L.plans.lid.map((q) => q[k])) - Math.min(...L.plans.lid.map((q) => q[k]));

export const expected = {
  bounds: { xMin: 0, xMax: span(0), yMin: 0, yMax: span(1), zMin: 0, zMax: L.top - L.lidZ },
  volume: volumes(batteryBox).fuseLid,
  tolerancePct: 0.01,
};

export const view = [-0.9, -0.9, 1.2];

export const parts = () => [{ name: 'fuse-lid', kind: 'panel' as const, shape: batteryBox.fuseLid() }];

export default () => batteryBox.fuseLid();
