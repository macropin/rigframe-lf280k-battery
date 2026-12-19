/**
 * The pack bay's corner post (the box takes four), as the library builds it: rounded
 * outside, its inner corner chamfered away, the joiner's hex cut end to end, and the two
 * wall panels' grooves in its inner faces. It prints standing on an end. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const s = batteryBox.frame.params.postSize;

export const expected = {
  bounds: { xMin: 0, xMax: s, yMin: 0, yMax: s, zMin: 0, zMax: batteryBox.postLength('corner', 0) },
  volume: volumes(batteryBox).post,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'post', kind: 'post' as const, shape: batteryBox.post() }];

export default () => batteryBox.post();
