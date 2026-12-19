/**
 * The BMS bay's corner post (the box takes four): the pack bay's again, at the BMS bay's
 * height, and what of its top seats in the top plate's rebate. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const s = batteryBox.frame.params.postSize;

export const expected = {
  bounds: { xMin: 0, xMax: s, yMin: 0, yMax: s, zMin: 0, zMax: batteryBox.postLength('corner', 1) },
  volume: volumes(batteryBox).bmsPost,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bms-post', kind: 'post' as const, shape: batteryBox.bmsPost() }];

export default () => batteryBox.bmsPost();
