/**
 * The top rail (the pack takes two, one each side, the same part turned end for end), as it
 * prints, on its outboard face: a bar the stack's length round a top rod's hole, flat toward the
 * cells, its lip over the cells' shoulder, short of their terminals, and its leg up to the end
 * plates' tops, into a slot in the middle plate, the bar leaving it at 45°. The cells lift it
 * onto the rod and into the middle plate. Print it as modelled. See ../src/rail.ts.
 *
 *   npx brep export models/top-rail.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { railLayout } from '../src/rail.js';
import { volumes } from '../src/volumes.js';

const r = railLayout(batteryBox.params, batteryBox.pack);

export const expected = {
  bounds: { xMin: 0, xMax: r.legTop - r.topFoot, yMin: 0, yMax: r.len, zMin: 0, zMax: r.lipIn - r.out },
  volume: volumes(batteryBox).topRail,
  tolerancePct: 0.01,
};

/** From its end, to see its section. */
export const view = [0.45, -1.3, 0.6];

export const parts = () => [{ name: 'top-rail', kind: 'plate' as const, shape: batteryBox.topRail() }];

export default () => batteryBox.topRail();
