/**
 * The BMS, in its own frame (src/bms.ts): its case on its two brackets, its mounting holes
 * through the brackets beside the case, its B- and P- cables turned round out of its terminal
 * boots towards its far end, its balance socket and its thin leads on the B- side, and the fins along
 * its top, probed where each should and should not be; the stud each cable is bolted to, and
 * its length either way; and the blocks a routed cable must clear.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { compound, cylinder, getBounds, getSolids, intersect, unwrap } from 'brepjs';
import { boxBetween } from 'rigframe';

import { batteryBox } from '../src/battery-box.js';
import { bmsBlocks, bmsBootEnds, bmsCableEndY, bmsCableLength, bmsCableZ, bmsFootprint, bmsHoleYs, bmsLeadYs, bmsStudY, bmsUnit } from '../src/bms.js';
import { outside, shared, vol } from './metrics.js';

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
    // Beside the case, between the cables' roots and the thin leads, nothing.
    const [from, to] = [bmsCableEndY() + 0.5, bmsLeadYs(s).bluetooth - 3];
    for (const side of [-1, 1]) {
      const x = side * (half + 0.1);
      empty(shared(boxBetween(Math.min(x, side * s.w), from, 0.1, Math.max(x, side * s.w), to, s.h), unit), `beside the case at ${side}`);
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

  test("its B- and P- cables, turned round, come out of its boots' cut-off far corners beside the case and run on towards its far end, bmsCableXOff either side", () => {
    const [near0, far] = bmsBootEnds();
    const end = bmsCableEndY();
    assert.ok(end > far && end < s.len, 'the cables do not run on past the boots towards the far end');
    for (const side of [-1, 1]) {
      const x = side * s.cableXOff;
      solid(boxBetween(x - 1, far + 1, z - 1, x + 1, end - 1, z + 1), `the cable at x ${x}`);
      // Out through the cut-off corner, where the boot is not.
      solid(boxBetween(x + side * (s.cableD / 2 - 1.5), far - 2, z - 1, x + side * (s.cableD / 2 - 0.5), far - 1, z + 1), `the cable through the boot's corner at x ${x}`);
      empty(shared(boxBetween(x - 1, end + 0.5, z - 1, x + 1, end + 5, z + 1), unit), `the cable at x ${x} past its root`);
      // Its boot, between it and the case.
      solid(boxBetween(side * (half + 1) - 0.5, 30, z - 1, side * (half + 1) + 0.5, 40, z + 1), `the boot at ${side}`);
      // Nothing out of the boot's near end, towards the connector end, nor between the cable and the case.
      empty(shared(boxBetween(x - 1, -5, z - 1, x + 1, near0 - 0.5, z + 1), unit), `a cable at x ${x} towards the connector end`);
      const [a, b] = [side * (half + 0.1), side * (s.cableXOff - s.cableD / 2 - 0.1)];
      empty(shared(boxBetween(Math.min(a, b), far + 0.5, 0, Math.max(a, b), end, s.h), unit), `between the cable at x ${x} and the case`);
    }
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

  test('each cable is bolted to a stud in its boot, its two reaches the one lead laid either way', () => {
    const stud = bmsStudY(s);
    const [near0, far] = bmsBootEnds();
    assert.ok(stud > near0 && stud < far, `the stud at ${stud} is outside its boot`);
    // Stud to lug hole, laid forward past the connector end and back past the far end.
    near(stud + s.reach, s.len - stud + s.reachBack);
    const { forward, back } = bmsCableLength(s);
    near(forward, s.reach + near0);
    near(back, s.len + s.reachBack - far);
    near(forward + (stud - near0), back + (far - stud));
  });

  test("without its cables' roots, they stop at its boots' far ends, and nothing stands further past its connector end than its near bracket", () => {
    const bare = bmsUnit(s, false);
    for (const unitOrBare of [unit, bare]) near(getBounds(unitOrBare).yMin, Math.min(...bmsBlocks(s).map((q) => q.from[1])));
    for (const side of [-1, 1]) empty(shared(boxBetween(side * s.cableXOff - 1, bmsBootEnds()[1] + 0.5, z - 1, side * s.cableXOff + 1, bmsCableEndY(), z + 1), bare), `a root at ${side}`);
    near(vol(unit) - vol(bare), 2 * Math.PI * (s.cableD / 2) ** 2 * (bmsCableEndY() - bmsBootEnds()[1]), 1e-3);
  });

  test("its blocks hold all of it but its thin leads, and its footprint is theirs in plan", () => {
    const blocks = bmsBlocks(s);
    const boxes = compound(blocks.map((q) => boxBetween(...q.from, ...q.to)));
    // The temperature sensor's lead and the Bluetooth adapter's, Ø3 and Ø5, 10 mm out of the B- side;
    // and the hair the brackets are fused into the case by, beside it.
    const leads = (Math.PI / 4) * (3 ** 2 + 5 ** 2) * 10;
    const left = outside(bmsUnit(s, false), boxes);
    assert.ok(left > leads - 1e-3 && left < leads + 10, `${left} mm³ of it outside its blocks`);
    assert.deepEqual(bmsFootprint(s), blocks.map((q) => [q.from[0], q.from[1], q.to[0], q.to[1]]));
  });

  test('twenty fins run along its top', () => {
    const skin = boxBetween(-half - 1, s.len / 2 - 1, s.h - 1, half + 1, s.len / 2 + 1, s.h);
    assert.equal(getSolids(unwrap(intersect(skin, unit, { unsafe: true }))).length, 20);
  });
});
