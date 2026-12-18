/**
 * The SB175's housing, in its own frame (src/sb175.ts): the datasheet's size, its nose at
 * the mating end, its mounting holes right through it, a nut's pocket over each and the web to
 * bear on under it, a
 * contact cavity and a cable entry in each lobe, the ribs along each lobe and the polarity
 * marks, probed where each should and should not be.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { cylinder, getBounds, getSolids, intersect, unwrap } from 'brepjs';
import { boxBetween, hexagonOutline, isoNut, prism } from 'rigframe';

import { batteryBox } from '../src/battery-box.js';
import { isoWasher } from '../src/pack.js';
import { sb175HoleYs, sb175Housing, sb175LobeW, sb175NutSeat } from '../src/sb175.js';
import { shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
/** Wholly inside the housing: the probe is all housing. */
const solid = (probe: ReturnType<typeof boxBetween>, what: string) => near(shared(probe, housing), vol(probe), 1e-6);

const s = batteryBox.sb175Spec;
const housing = sb175Housing(s);
/** Each lobe's centre across, either side of the web. */
const lobeX = (s.w - sb175LobeW(s)) / 2;

describe('the SB175', () => {
  test("is the datasheet's size, its base on z = 0 and its mating face on y = 0", () => {
    const box = getBounds(housing);
    near(box.xMin, -s.w / 2);
    near(box.xMax, s.w / 2);
    near(box.yMin, 0);
    near(box.yMax, s.len);
    near(box.zMin, 0);
    near(box.zMax, s.h);
  });

  test('its nose stands clear of its base, flush with its top', () => {
    empty(shared(boxBetween(-s.w / 2, 0, 0, s.w / 2, s.noseLen - 0.1, s.h - s.noseH - 0.01), housing), 'under the nose');
    solid(boxBetween(-1, 1, s.h - s.noseH + 0.1, 1, 3, s.h - 0.1), 'the nose between its cavities');
    // Behind it, the lobes bear on z = 0.
    for (const x of [-lobeX, lobeX]) solid(boxBetween(x - 1, s.noseLen + 1, 0, x + 1, s.len - 1, 0.5), `the lobe at x ${x}`);
  });

  test('its mounting holes go right through it, sb175RearOffset from its rear and sb175HoleSpacing apart', () => {
    const ys = sb175HoleYs(s);
    near(ys[0], s.len - s.rearOffset);
    near(ys[0] - ys[1], s.holeSpacing);
    for (const y of ys) empty(shared(cylinder(s.holeD / 2 - 0.01, s.h + 2, { at: [0, y, -1] }), housing), `the hole at y ${y}`);
  });

  test("an M6 nut drops into the pocket over each hole, below the lobes' tops, and lifts out again: nothing over it holds it", () => {
    const nut = isoNut(6);
    for (const y of sb175HoleYs(s)) {
      const probe = (z: number, h: number) => prism(hexagonOutline(nut.acrossFlats).translate(0, y).drawing(), z, h);
      empty(shared(probe(s.h - nut.thickness, nut.thickness), housing), `the nut at y ${y}`);
      empty(shared(probe(s.h - nut.thickness, 2 * nut.thickness), housing), `over the nut at y ${y}`);
    }
  });

  test("under each hole the web's underside is sb175WebInset up from the base, room on it between the lobes for an M6 washer", () => {
    const washer = isoWasher(6);
    near(sb175NutSeat(s), s.h - s.webInset);
    for (const y of sb175HoleYs(s)) {
      empty(shared(cylinder(washer.d / 2, s.webInset, { at: [0, y, 0] }), housing), `under the web at y ${y}`);
      const bite = shared(cylinder(washer.d / 2, 0.1, { at: [0, y, s.webInset] }), housing) / 0.1;
      near(bite, (Math.PI * (washer.d ** 2 - s.holeD ** 2)) / 4, 1e-4);
    }
  });

  test('a contact cavity opens in its mating face, and a cable entry in its rear, in each lobe', () => {
    const z = s.h - s.noseH / 2;
    for (const x of [-lobeX, lobeX]) {
      empty(shared(boxBetween(x - 2, -1, z - 2, x + 2, 10, z + 2), housing), `the cavity at x ${x}`);
      empty(shared(boxBetween(x - 2, s.len - 10, s.h / 2 - 2, x + 2, s.len + 1, s.h / 2 + 2), housing), `the cable entry at x ${x}`);
    }
  });

  test('each lobe is ribbed along its outer side: six grooves, seven ribs', () => {
    for (const side of [-1, 1]) {
      const x = (side * s.w) / 2;
      const skin = boxBetween(Math.min(x, x - side), s.noseLen + 0.5, s.h / 2 - 1, Math.max(x, x - side), s.len - 0.5, s.h / 2 + 1);
      assert.equal(getSolids(unwrap(intersect(skin, housing, { unsafe: true }))).length, 7, `the lobe at x ${x}`);
    }
  });

  test('+ is marked on the lobe at -x, - on the one at +x, between the holes', () => {
    const y = s.len - s.rearOffset - s.holeSpacing / 2;
    // The +'s upright stroke, clear of the crossbar both have.
    const upright = (x: number) => boxBetween(x - 0.3, y + 1.5, s.h - 0.3, x + 0.3, y + 2.5, s.h);
    empty(shared(upright(-lobeX), housing), "the +'s upright");
    solid(upright(lobeX), 'the - has no upright');
    for (const x of [-lobeX, lobeX]) empty(shared(boxBetween(x - 2, y - 0.3, s.h - 0.3, x + 2, y + 0.3, s.h), housing), `the crossbar at x ${x}`);
  });
});
