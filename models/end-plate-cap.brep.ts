/**
 * The cap over an aluminium end plate's top band (the pack takes two with aluminium end plates),
 * as it prints, on its top, its two walls standing up: a channel over the plate's top edge and
 * down both its faces to the cells' tops, the hand slot's notch through both walls, open to their
 * edges so it prints without supports. It seats the plate in the middle plate's pocket as the
 * printed end plate's top band does. Print it as modelled. See ../src/pack.ts.
 *
 *   npx brep export models/end-plate-cap.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { params: g, pack: d } = batteryBox;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth, yMin: 0, yMax: g.epThickness + 2 * g.epCapThickness, zMin: 0, zMax: d.top - d.cellTop },
  volume: volumes(batteryBox).endPlateCap,
  tolerancePct: 0.01,
};

/** From below its open edge, into the channel. */
export const view = [0.78, -1.3, 0.6];

export const parts = () => [{ name: 'end-plate-cap', kind: 'plate' as const, shape: batteryBox.endPlateCap() }];

export default () => batteryBox.endPlateCap();
