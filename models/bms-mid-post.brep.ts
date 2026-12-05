/**
 * The BMS bay's mid-span post (one each long side): the pack bay's again, at the BMS
 * bay's height. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const s = batteryBox.frame.params.postSize;

export const expected = {
  bounds: { xMin: 0, xMax: s, yMin: 0, yMax: s, zMin: 0, zMax: batteryBox.params.bmsBayHeight },
  volume: volumes(batteryBox).bmsMidPost,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'bms-mid-post', kind: 'post' as const, shape: batteryBox.bmsMidPost() }];

export default () => batteryBox.bmsMidPost();
