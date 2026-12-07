/**
 * The BMS, in its own frame (src/bms.ts): its case on its two brackets, its mounting holes
 * through the brackets beside the case, its B- and P- cables out of its terminal boots past
 * its connector end, its balance socket and its thin leads on the B- side, and the fins along
 * its top, probed where each should and should not be.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { cylinder, getBounds, getSolids, intersect, unwrap } from 'brepjs';
import { boxBetween } from 'rigframe';

import { batteryBox } from '../src/battery-box.js';
import { bmsCableZ, bmsHoleYs, bmsLeadYs, bmsUnit } from '../src/bms.js';
import { shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
/** Wholly inside the unit: the probe is all BMS. */
const solid = (probe: ReturnType<typeof boxBetween>, what: string) => near(shared(probe, unit), vol(probe), 1e-6);

const s = batteryBox.bmsSpec;
const unit = bmsUnit(s);
const half = s.bodyW / 2;
/** The cables' axes, and the height the socket and the leads are drawn at. */
const z = bmsCableZ(s);

describe('the BMS', () => {
  test('is its case end to end and its boots across, its brackets on z = 0 and its fins at its thickness', () => {
    const box = getBounds(unit);
    near(box.xMin, -s.w / 2);
    near(box.xMax, s.w / 2);
    near(box.yMax, s.len);
    near(box.zMin, 0);
    near(box.zMax, s.h);
    solid(boxBetween(-half + 0.1, 20, 3, half - 0.1, s.len - 10, s.h - 5), 'the case');
    // Beside the case, between the boots and the thin leads, nothing.
    for (const side of [-1, 1]) {
      const x = side * (half + 0.1);
      empty(shared(boxBetween(Math.min(x, side * s.w), 100, 0.1, Math.max(x, side * s.w), 150, s.h), unit), `beside the case at ${side}`);
    }
  });

  test('stands on two brackets across its underside, off the plate between them', () => {
    empty(shared(boxBetween(-half, 40, 0, half, 160, 1), unit), 'under the case between the brackets');
    for (const y of bmsHoleYs(s)) solid(boxBetween(-half, y - 1, 0, half, y + 1, 1), `the bracket at y ${y}`);
  });

  test('its mounting holes go through the brackets beside the case, bmsHoleSpacingW by bmsHoleSpacingL, bmsHoleEndOffset in from its connector end, nothing over them', () => {
    const ys = bmsHoleYs(s);
    near(ys[0], s.holeEndOffset);
    near(ys[1] - ys[0], s.holeSpacingL);
    for (const y of ys) {
      for (const side of [-1, 1]) {
        const x = (side * s.holeSpacingW) / 2;
        assert.ok(Math.abs(x) - s.holeD / 2 > half, `the hole at x ${x} is under the case`);
        // The hole and the room for a bolt's head over it.
        empty(shared(cylinder(s.holeD / 2 - 0.01, s.h + 2, { at: [x, y, -1] }), unit), `the hole at ${x}, ${y}`);
        // The bracket round it, towards the case and away from it.
        for (const dir of [-1, 1]) {
          const x0 = x + dir * (s.holeD / 2 + 0.1);
          solid(boxBetween(Math.min(x0, x0 + dir), y - 0.5, 0.1, Math.max(x0, x0 + dir), y + 0.5, 1.5), `the bracket beside the hole at ${x}, ${y}`);
        }
      }
    }
  });

  test('its B- and P- cables come out of its boots beside the case and run on past its connector end, bmsCableXOff either side', () => {
    assert.ok(getBounds(unit).yMin < 0, 'the cables stop short of the connector end');
    for (const side of [-1, 1]) {
      const x = side * s.cableXOff;
      solid(boxBetween(x - 1, -5, z - 1, x + 1, -1, z + 1), `the cable at x ${x}`);
      // Its boot, between it and the case, at the connector end.
      solid(boxBetween(side * (half + 1) - 0.5, 30, z - 1, side * (half + 1) + 0.5, 40, z + 1), `the boot at ${side}`);
    }
    empty(shared(boxBetween(-s.cableXOff + s.cableD / 2 + 0.1, -5, 0, s.cableXOff - s.cableD / 2 - 0.1, -2, s.h), unit), 'between the cables, past the near bracket');
  });

  test('its balance socket opens in its far end, bmsBalanceSocketXOff to the B- side, at -x', () => {
    const probe = (x: number) => boxBetween(x - 1, s.len - 3, z - 1, x + 1, s.len, z + 1);
    empty(shared(probe(-s.balanceSocketXOff), unit), 'the balance socket');
    solid(probe(s.balanceSocketXOff), 'the far end opposite the socket');
  });

  test("the temperature sensor's and the Bluetooth adapter's leads leave its B- side near its far end, the temperature sensor's nearer it", () => {
    const ys = bmsLeadYs(s);
    assert.ok(ys.temperature > ys.bluetooth && ys.temperature < s.len, "the temperature sensor's lead is not nearer the far end");
    for (const [what, y] of Object.entries(ys)) {
      const probe = (side: number) => boxBetween(side * (half + 3) - 0.5, y - 0.5, z - 0.5, side * (half + 3) + 0.5, y + 0.5, z + 0.5);
      solid(probe(-1), `the ${what} lead`);
      empty(shared(probe(1), unit), `a ${what} lead on the P- side`);
    }
  });

  test('twenty fins run along its top', () => {
    const skin = boxBetween(-half - 1, s.len / 2 - 1, s.h - 1, half + 1, s.len / 2 + 1, s.h);
    assert.equal(getSolids(unwrap(intersect(skin, unit, { unsafe: true }))).length, 20);
  });
});
