/**
 * The cassette (the pack takes one for each cell), as it prints, on its end: a tray the cell
 * stands in on the rods, its floor under the cell, a wall up each side beside it with a sleeve
 * round each rod outside it and a foot into the bottom plate's pocket, and over each of the
 * cell's shoulders a lip, up to the pack's top as a block the middle plate bears on through a pad.
 * Short of its cell's faces at each end, it carries none of the preload. Nothing in it overhangs:
 * print it as modelled. See ../src/pack.ts.
 *
 *   npx brep export models/cassette.brep.ts --stl --step
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { pack: d } = batteryBox;
const c = d.cassette;

export const expected = {
  bounds: { xMin: 0, xMax: d.epWidth - 2 * c.flange, yMin: 0, yMax: d.top, zMin: 0, zMax: c.len },
  volume: volumes(batteryBox).cassette,
  tolerancePct: 0.01,
};

/** From above its top end, to see its section. */
export const view = [0.45, -1.3, 1.6];

export const parts = () => [{ name: 'cassette', kind: 'plate' as const, shape: batteryBox.cassette() }];

export default () => batteryBox.cassette();
