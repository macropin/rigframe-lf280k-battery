/**
 * The strap (the pack takes one at each joint between two cells), as it prints, on its side:
 * a band across the cells' tops, thin over each row of terminals to pass under the busbars,
 * and a leg down each side of the cells, widening at 45° into a boss round the top rod's hole,
 * and up past the band into a rebate in the middle plate. Print it as modelled. See ../src/strap.ts.
 *
 *   npx brep export models/strap.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { strapLayout } from '../src/strap.js';
import { volumes } from '../src/volumes.js';

const { params: g, pack: d } = batteryBox;
const s = strapLayout(g, d);

export const expected = {
  bounds: { xMin: s.bossOut, xMax: d.epWidth - s.bossOut, yMin: s.bossFoot, yMax: s.legTop, zMin: 0, zMax: g.strapWidth },
  volume: volumes(batteryBox).strap,
  tolerancePct: 0.01,
};

/** From above, to see its section: the band across the top, its legs down. */
export const view = [0, -0.5, 1.4];

export const parts = () => [{ name: 'strap', kind: 'plate' as const, shape: batteryBox.strap() }];

export default () => batteryBox.strap();
