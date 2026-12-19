/**
 * The pack bay's mid-span post (one each long side): a square block, the joiner's hex
 * cut end to end, a groove each side for the two side panels it parts. It prints standing
 * on an end. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const s = batteryBox.frame.params.postSize;

export const expected = {
  bounds: { xMin: 0, xMax: s, yMin: 0, yMax: s, zMin: 0, zMax: batteryBox.postLength('edge', 0) },
  volume: volumes(batteryBox).midPost,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'mid-post', kind: 'post' as const, shape: batteryBox.midPost() }];

export default () => batteryBox.midPost();
