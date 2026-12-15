/**
 * The plain rail (the pack takes four, on its middle and bottom rods, one each side, the same
 * part turned end for end), as it prints, on its outboard face: a bar the stack's length round
 * a rod's hole, flat toward the cells, that keeps the rod off them. Print it as modelled.
 * See ../src/rail.ts.
 *
 *   npx brep export models/plain-rail.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { railLayout } from '../src/rail.js';
import { volumes } from '../src/volumes.js';

const r = railLayout(batteryBox.params, batteryBox.pack);

export const expected = {
  bounds: { xMin: 0, xMax: 2 * r.plain, yMin: 0, yMax: r.len, zMin: 0, zMax: r.cellIn - r.out },
  volume: volumes(batteryBox).plainRail,
  tolerancePct: 0.01,
};

/** From its end, to see its section. */
export const view = [0.45, -1.3, 0.6];

export const parts = () => [{ name: 'plain-rail', kind: 'plate' as const, shape: batteryBox.plainRail() }];

export default () => batteryBox.plainRail();
