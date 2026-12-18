/**
 * The fuse's cases (../src/fuse.ts):
 *
 *   - the fuse is the size it is set, its holes over the terminal's stud and the far bolt; its near
 *     tab on the spacer on the pole, and under the stud's nut; its far tab with the SB175's + lug on
 *     it, under the bolt's nut: each touches the next, metal on metal, the holder's boss short of
 *     the tab;
 *   - the holder stands on its tape, fuseClearance off the terminal, the cassette's block, the
 *     end plate and its cap, and fuseVentGap off the vent, probed from both sides; turned on the
 *     terminal either way, it stops against the cassette;
 *   - the lid drops into the holder's rebate, its walls round it; lifted, it meets the middle plate
 *     before it is out of it, and the plate never bears on it as the pack rises; its hood clears
 *     the bolt and its nut;
 *   - nothing in it runs into anything in the box, a BMS bolt's nut over it and all, with either
 *     end plates; and it comes apart straight up, each piece off the next;
 *   - the holder and the lid print without supports;
 *   - every check passes as built, and catches the change it is there for, with its own message.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { cylinder, getBounds, rotate, translate, type Shape3D } from 'brepjs';
import { boxBetween, DesignError, isoNut } from 'rigframe';

import { batteryBox, design, type BatteryBoxParams } from '../src/battery-box.js';
import { fuseChecks, type FuseRoom, type FuseSpec } from '../src/fuse.js';
import { isoWasher } from '../src/pack.js';
import { shared } from './metrics.js';
import { overhangs } from './print.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
/** Whether two shapes' bounds overlap: only then can they share any volume. */
const meet = (u: Shape3D, w: Shape3D) => {
  const [a, c] = [getBounds(u), getBounds(w)];
  return a.xMin < c.xMax && c.xMin < a.xMax && a.yMin < c.yMax && c.yMin < a.yMax && a.zMin < c.zMax && c.zMin < a.zMax;
};
const into = (u: Shape3D, w: Shape3D) => (meet(u, w) ? shared(u, w) : 0);

const b = batteryBox;
const g = b.params;
const L = b.fuseLayout;
const r = b.fuseRoom;
const parts = new Map(b.assembly().map((part) => [part.name, part.shape]));
const part = (name: string) => parts.get(name)!;
const up = (shape: Shape3D, z: number) => translate(shape, [0, 0, z]);
/** A point in the terminal's frame, in the box. */
const at = (x: number, y: number, z: number): [number, number, number] => [b.fuseAt[0] + x, b.fuseAt[1] + y, b.fuseAt[2] + z];
/** Two shapes in contact: clear as they are, and into each other a hair closer, `a` down onto `c`. */
const bears = (a: string, c: string) => {
  empty(shared(part(a), part(c)), `${a} into ${c}`);
  assert.ok(shared(up(part(a), -0.05), part(c)) > EMPTY, `${a} is not on ${c}`);
};
const holder = part('fuse-holder');
const lid = part('fuse-lid');
const fuse = part('fuse');

describe('the fuse', () => {
  test('is the size it is set, its holes fuseHoleSpacing apart over the stud and the bolt, run fuseAngle off square to the end plate', () => {
    // Turned back square, its near hole at the origin.
    const square = rotate(translate(fuse, at(0, 0, 0).map((v) => -v) as [number, number, number]), -180 - g.fuseAngle, { axis: [0, 0, 1] });
    const q = getBounds(square);
    const past = (g.fuseLength - g.fuseHoleSpacing) / 2;
    near(q.xMin, -past);
    near(q.xMax, g.fuseHoleSpacing + past);
    near(q.yMax - q.yMin, g.fuseBodyWidth);
    near(q.zMax - q.zMin, g.fuseBodyT);
    for (const x of [0, g.fuseHoleSpacing]) {
      const plug = (d: number) => cylinder(d / 2, g.fuseTabT, { at: [x, 0, L.tabZ] });
      empty(shared(plug(g.fuseHoleD - 0.02), square), 'its hole narrower than fuseHoleD');
      assert.ok(shared(plug(g.fuseHoleD + 0.1), square) > EMPTY, 'its hole wider than fuseHoleD');
      const tab = (w: number) => boxBetween(x - 4, w / 2 - 0.1, L.tabZ, x + 4, w / 2, L.lugZ);
      assert.ok(shared(tab(g.fuseTabWidth), square) > EMPTY, 'its tab narrower than fuseTabWidth');
      empty(shared(tab(g.fuseTabWidth + 0.21), square), 'its tab wider than fuseTabWidth');
    }
    near(Math.hypot(...L.bolt), g.fuseHoleSpacing);
    assert.ok(L.bolt[1] < 0, 'runs towards the end plate');
  });

  test("is in its circuit: the spacer on the pole, the fuse's near tab on it under the stud's nut, and the SB175's + lug on its far tab under the bolt's", () => {
    bears('fuse-spacer', 'cell-0');
    bears('fuse', 'fuse-spacer');
    bears('terminal-nut-1', 'fuse');
    bears('fuse', 'fuse-bolt');
    bears('sb175-plus', 'fuse');
    bears('fuse-nut', 'sb175-plus');
    // The stud and the bolt both through their nuts.
    const tall = isoWasher(g.cellStudD).t + isoNut(g.cellStudD).thickness;
    assert.ok(getBounds(part('cell-0')).zMax >= getBounds(part('terminal-nut-1')).zMin + tall);
    assert.ok(getBounds(part('fuse-bolt')).zMax >= getBounds(part('fuse-nut')).zMin + tall);
  });

  test('no plastic is in either joint: the boss stops short of the far tab, and the holder is open round the terminal', () => {
    empty(shared(up(fuse, -g.fuseClearance + 0.02), holder), 'the fuse, lowered by its clearance, into its holder');
    assert.ok(shared(up(fuse, -g.fuseClearance - 0.05), holder) > EMPTY, 'the boss is lower than fuseClearance under the tab');
    const over = boxBetween(...at(-g.cellTerminalD / 2, -g.cellTerminalLen / 2, -20), ...at(g.cellTerminalD / 2, g.cellTerminalLen / 2, 20));
    empty(into(holder, over), 'the holder over the terminal');
  });
});

describe('the fuse holder', () => {
  test('stands on the cell on its tape', () => {
    const cellTop = b.fuseAt[2] - r.terminalH;
    near(getBounds(holder).zMin, cellTop + g.fuseTapeT);
    empty(shared(up(holder, -g.fuseTapeT + 0.02), part('cell-0')), 'lowered by less than its tape, into the cell');
    assert.ok(shared(up(holder, -g.fuseTapeT - 0.05), part('cell-0')) > EMPTY, 'not over the cell');
  });

  test("is fuseClearance off the terminal's foot, the cassette's block and, with either end plates, what is under its wall there, probed from both sides", () => {
    const c = g.fuseClearance;
    const aluminium = design({ epAluminium: true });
    near(getBounds(aluminium.seatedPack().find((q) => q.name === 'cap-0')!.shape).yMax, b.fuseAt[1] + r.endY);
    // The face of its cap, all the way across: the hand slot is cut through it behind the holder.
    const cap = boxBetween(...at(-100, r.endY - 2, 0), ...at(100, r.endY, 5));
    // Its nearest: the foot, across and over its tips; the cassette's block; an aluminium end plate's cap.
    const foot = (k: number) => boxBetween(...at(-g.cellTerminalD / 2 - k, -g.cellTerminalLen / 2 - k, -2), ...at(g.cellTerminalD / 2, g.cellTerminalLen / 2 + k, -1));
    empty(shared(foot(c - 0.02), holder), 'the holder nearer the terminal than fuseClearance');
    assert.ok(shared(foot(c + 0.05), holder) > EMPTY, 'the holder further from the terminal than fuseClearance');
    for (const [what, shape, dir] of [['the cassette', part('cassette-0'), [1, 0]], ["an aluminium end plate's cap", cap, [0, -1]]] as const) {
      const to = (k: number) => shared(translate(holder, [dir[0] * k, dir[1] * k, 0]), shape);
      empty(to(c - 0.02), `the holder nearer ${what} than fuseClearance`);
      assert.ok(to(c + 0.05) > EMPTY, `the holder further from ${what} than fuseClearance`);
    }
    // The printed end plate's top band has no more in the way than the cap does.
    empty(into(translate(holder, [0, -c, 0]), part('end-plate-0')), 'the holder into the printed end plate');
  });

  test("leaves the cell's vent clear: it and the fuse fuseVentGap off it, the holder no further", () => {
    const { at: v, w, len } = r.vent;
    const run = (len - w) / 2;
    const grown = (k: number) => [-run, run].map((dy) => cylinder(w / 2 + k, 60, { at: at(v[0], v[1] + dy, -20) }));
    for (const name of ['fuse-holder', 'fuse-lid', 'fuse']) for (const end of grown(g.fuseVentGap - 0.02)) empty(into(part(name), end), `${name} over the vent`);
    assert.ok(grown(g.fuseVentGap + 0.1).some((end) => shared(holder, end) > EMPTY), 'the holder is cut back further than fuseVentGap');
  });

  test("stops against its cassette before it can turn far, either way, as the stud's nut is done up or undone", () => {
    const turned = (deg: number) => shared(rotate(holder, deg, { at: at(0, 0, 0), axis: [0, 0, 1] }), part('cassette-0'));
    empty(turned(0), 'the holder into its cassette');
    for (const deg of [-2, 2]) assert.ok(turned(deg) > EMPTY, `it turns ${deg}° free`);
  });

  test("takes the far bolt's head, however it is turned", () => {
    for (const deg of [0, 15, 30]) empty(shared(rotate(part('fuse-bolt'), deg, { at: at(...L.bolt, 0), axis: [0, 0, 1] }), holder), `the bolt's head turned ${deg}°`);
  });

  test('prints without supports', () => {
    near(overhangs(b.fuseHolder()), 0);
  });
});

describe('its lid', () => {
  test('lies in the rebate round the holder’s walls, flush with their tops, clear of the fuse, the nuts and the cable', () => {
    bears('fuse-lid', 'fuse-holder');
    near(getBounds(holder).zMax, b.fuseAt[2] + L.lidTop);
    for (const name of ['fuse', 'terminal-nut-1', 'fuse-nut', 'fuse-bolt', 'cell-0', 'sb175-plus']) empty(into(lid, part(name)), `the lid into ${name}`);
    // Pushed any way, it meets the walls before it has gone far.
    for (const [x, y] of [[1, 0], [0, 1], [0, -1], [-1, 0]] as const) assert.ok(shared(translate(lid, [0.8 * x, 0.8 * y, 0]), holder) > EMPTY, `it slides ${[x, y]}`);
  });

  test('is kept on by the middle plate: lifted, it meets it before it is out of the rebate; and the plate, the pack risen in its pocket, never bears on it', () => {
    const plate = part('middle-plate');
    empty(shared(up(lid, g.packPocketClearance), plate), 'the middle plate on the lid');
    empty(shared(up(lid, g.fuseLidGap - 0.02), plate), 'the lid nearer the middle plate than fuseLidGap');
    const lifted = up(lid, g.fuseLidGap);
    assert.ok(shared(up(lid, g.fuseLidGap + 0.05), plate) > EMPTY, 'the lid is clear of the middle plate');
    assert.ok(shared(translate(lifted, [0, 0.8, 0]), holder) > EMPTY, 'lifted to the middle plate, it is out of its rebate');
    // At both ends, so it cannot tip out: its hood over the bolt, its peg past the terminal.
    for (const [x, y] of [L.bolt, [(L.peg[0] + L.peg[2]) / 2, (L.peg[1] + L.peg[3]) / 2]] as const) {
      near(shared(cylinder(0.5, 0.5, { at: at(x, y, L.top - 0.5) }), lid), Math.PI * 0.5 ** 3);
    }
  });

  test('prints without supports', () => {
    near(overhangs(b.fuseLid()), 0);
  });
});

describe('in the box', () => {
  const own = /^(fuse|terminal-nut)/;
  test('it runs into nothing, with either end plates: the pack, the plates, the cables, and the BMS’s bolts’ nuts over it', () => {
    for (const box of [b, design({ epAluminium: true })]) {
      const all = box.assembly();
      const nuts = box.bmsBoltHoles.map((h) => ({ name: `the nut at ${h.at}`, shape: cylinder(r.nutR, r.nutDrop, { at: [h.at[0], h.at[1], b.fuseAt[2] + r.ceiling - r.nutDrop] }) }));
      for (const one of all.filter((q) => own.test(q.name))) {
        for (const other of [...all, ...nuts]) if (other.name !== one.name) empty(into(one.shape, other.shape), `${one.name} into ${other.name}`);
      }
    }
    // One of them is over the lid: why it is flat there.
    assert.ok(r.nuts.some(([x, y]) => shared(cylinder(r.nutR, 2 * r.nutDrop, { at: at(x, y, r.ceiling - 2 * r.nutDrop) }), lid) > EMPTY), 'no nut is over the lid');
  });

  test('it comes apart straight up off its terminal, each piece off the next', () => {
    for (const gap of [3, 9, 20]) {
      const spread = b.fuseExploded(gap, 30);
      spread.forEach((one, i) => spread.slice(i + 1).forEach((other) => empty(into(one.shape, other.shape), `${gap} mm apart, ${one.name} into ${other.name}`)));
    }
  });
});

// ---------------------------------------------------------------------------
// Placement checks
// ---------------------------------------------------------------------------

/** [what is caught, the overrides, its message]. */
const caught: [string, Partial<BatteryBoxParams>, RegExp][] = [
  ['a holder wall thinner than its rebate', { fuseWall: 1 }, /sizes must be positive, and fuseWall more than the lid's rebate takes/],
  ['no tape', { fuseTapeT: 0 }, /the fuse's and its holder's sizes must be positive/],
  ['holes off the ends of the fuse', { fuseLength: 55 }, /the fuse's holes run off its tabs or under its body/],
  ['holes under its body', { fuseHoleSpacing: 40 }, /the fuse's holes run off its tabs or under its body/],
  ['holes narrower than the stud', { fuseHoleD: 5 }, /the fuse's holes do not go over the terminal's stud/],
  ['a fuse square across the box', { fuseAngle: 0 }, /fuseAngle must be between 0 and 45 degrees/],
  ['a lug wider than its tab has room for', { sb175LugWidth: 23 }, /the SB175's \+ cable's lug is too wide/],
  ['a stud short of its nut', { cellStudHeight: 12 }, /the terminal's stud stops short of its nut over the fuse/],
  ['a bolt short of its nut', { fuseBoltLength: 11 }, /the fuse's bolt stops short of its nut over the lug/],
  ['a spacer too thin to lift the fuse off the plastic', { fuseSpacerT: 4 }, /the fuse's body comes down onto the terminal's plastic or the holder's floor/],
  ['a floor up into the fuse', { fuseFloor: 4 }, /the fuse's body comes down onto the terminal's plastic or the holder's floor/],
  ["no floor under the bolt's head", { fuseBodyT: 2, fuseSpacerT: 2 }, /the fuse holder has less than its floor under the bolt's head/],
  ['walls too thick for the room', { fuseWall: 3 }, /the fuse holder has no room for its walls/],
  ['a fuse turned into the end plate', { fuseAngle: 28 }, /the fuse's far tab or the lug on it runs into the holder's wall beside the end plate/],
  ['a fuse turned over the vent', { fuseAngle: 22 }, /the fuse's far tab comes within fuseVentGap of the cell's vent/],
  ["a lid up into a BMS bolt's nut", { fuseLidT: 5 }, /the fuse holder's lid runs into the nut of a BMS bolt over it/],
  ['a bolt up through the hood', { fuseBoltLength: 18 }, /the fuse's bolt has no room for the lid's hood over it/],
  ['a middle plate bearing on the lid', { fuseLidGap: 0.5 }, /fuseLidGap must be more than packPocketClearance/],
  ['a lid free to lift out', { fuseLidGap: 1.6 }, /less than fuseLidT, so it cannot lift out of its rebate/],
  ['a fuse carrying more than it is marked', { fuseCurrent: 260 }, /the fuse to carry no more than it is marked/],
];

describe('the fuse checks', () => {
  const catches = (run: () => unknown, message: RegExp) =>
    assert.throws(run, (error: unknown) => error instanceof DesignError && message.test(error.message), `expected a DesignError matching ${message}`);

  test('pass as built, with a thicker lug, and with the thickest cells the pack takes and the thinnest EVE makes, the end plate nearer the terminal and further', () => {
    assert.doesNotThrow(() => fuseChecks(b.fuseSpec, r));
    assert.doesNotThrow(() => design({ sb175LugThickness: 4.5 }));
    const thickest = design({ cellThickness: (g.stackLenMax - (g.stackCellCount + 1) * g.stackSeparatorT) / g.stackCellCount });
    const thinnest = design({ cellThickness: 71 });
    assert.ok(thickest.fuseRoom.endY > r.endY && thinnest.fuseRoom.endY < r.endY);
  });

  for (const [what, overrides, message] of caught) test(`catch ${what}`, () => catches(() => design(overrides), message));

  test("catch a BMS bolt's nut over the hood, or over the peg", () => {
    const room = (nut: readonly [number, number]): FuseRoom => ({ ...r, nuts: [nut] });
    const spec: FuseSpec = b.fuseSpec;
    for (const nut of [L.bolt, [L.peg[0], L.peg[1]] as const]) catches(() => fuseChecks(spec, room(nut)), /the fuse holder's lid's hood or peg runs into the nut of a BMS bolt/);
  });
});
