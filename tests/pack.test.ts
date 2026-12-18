/**
 * The pack's own cases:
 *
 *   - every rod runs exactly `rodBatteryClearance` off the cells, probed from both sides, and
 *     clean through both end plates, printed or aluminium, and every cassette, each hole on its
 *     rod; at each end a washer on its landing `epThickness` out from the end plate's inner face,
 *     `rodDiscCount` disc springs bearing on each other and a nut, the rod flush with the nut and
 *     the same rod whichever end plates; each spring's load DIN 2093's, and the springs pressed to
 *     `stackPreloadKgf`, the bill of materials giving the height to tighten them to;
 *   - the printed end plate: each rod's pocket, open to the side edge; its bands and ribs
 *     `epRibHeight` off the slab, its top band `epCapThickness`; its rounded corners and its hand
 *     slot, probed from both sides; it prints without supports;
 *   - the aluminium end plate, flat or machined back round its edges to `epThickness`, probed
 *     from both sides, and the cap over its top band, which prints without supports;
 *   - the cassette: one to each cell, short of its faces, its cell on its floor,
 *     `cassetteClearance` off its walls and under its lips, probed from both sides, its wall
 *     between the rods and the cell, its foot and its top; it prints without supports;
 *   - the stack fills the space between the end plates, shims making it up to `stackLenMax`, so
 *     thinner cells leave the pack and its rods as they are;
 *   - nothing in the pack runs into anything else, whichever its end plates;
 *   - each cell's terminals, probed from both sides: the pole, the plastic stepped round it, and
 *     the stud on it;
 *   - a looped busbar across each joint, on its two terminals, the sides alternating so the
 *     pack's two ends are left at +x, each terminal's stud up through it and a nut on it, the
 *     stud through the nut;
 *   - a pad on each cassette's blocks and along each end plate's top;
 *   - every part is its closed form, as built and otherwise;
 *   - every pack check passes as built, and catches the change it is there for, with its own
 *     message.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { compound, cylinder, getBounds, translate, type Shape3D } from 'brepjs';
import { boxBetween, DesignError, isoNut } from 'rigframe';

import { batteryBox, design, type BatteryBox, type BatteryBoxParams } from '../src/battery-box.js';
import { clearHole, discLoad, isoWasher, KGF, rodPreload } from '../src/pack.js';
import { volumes } from '../src/volumes.js';
import { shared, vol } from './metrics.js';
import { overhangs } from './print.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
const all = (shapes: readonly Shape3D[]) => compound([...shapes]);
const moved = (shape: Shape3D, by: readonly [number, number, number]) => translate(shape, [...by]);

const g = batteryBox.params;
const d = batteryBox.pack;
/** The same pack with flat aluminium end plates, and with machined ones. */
const aluminium = design({ epAluminium: true });
const machined = design({ epAluminium: true, epAluminiumThickness: 12 });
const variants: [string, BatteryBox][] = [
  ['printed', batteryBox],
  ['flat aluminium', aluminium],
  ['machined aluminium', machined],
];
/** The cells that make the longest stack the pack is sized for. */
const longest = (g.stackLenMax - (g.stackCellCount + 1) * g.stackSeparatorT) / g.stackCellCount;
const pack = batteryBox.packParts();
const partsOf = (box: BatteryBox) => box.packParts();
const named = (prefix: string, parts = pack) => parts.filter((p) => p.name.startsWith(prefix)).map((p) => p.shape);
const one = (name: string, parts = pack) => parts.find((p) => p.name === name)!.shape;
const cells = all(named('cell-'));
/** How far the rods' holes are wider than the rods, all round. */
const play = (d.rodHoleD - g.rodDiameter) / 2;
/** A rod `grow` fatter than nominal, tip to tip, in the pack's frame. */
const rods = (grow: number) =>
  all(d.rodCentres.map(([x, z]) => cylinder(g.rodDiameter / 2 + grow, d.rodLen, { at: [x, -d.rodReach, z], axis: [0, 1, 0] })));
/** A probe 0.1 mm square across, centred on (x, y, z) in the frame it is shared in, `h` tall. */
const probe = (shape: Shape3D, x: number, y: number, z: number, h = 0.1) =>
  shared(boxBetween(x - 0.05, y - 0.05, z - h / 2, x + 0.05, y + 0.05, z + h / 2), shape);

describe('the rods', () => {
  test('run exactly rodBatteryClearance off the cells, probed from both sides', () => {
    empty(shared(rods(g.rodBatteryClearance - 0.05), cells), 'a rod grown short of the clearance into the cells');
    assert.ok(shared(rods(g.rodBatteryClearance + 0.05), cells) > EMPTY, 'a rod grown past the clearance misses the cells');
  });

  test('pass clean through both end plates, printed or aluminium, and every cassette, each hole on its rod', () => {
    for (const [what, box] of variants) {
      const parts = partsOf(box);
      for (const { name, shape } of parts.filter((p) => /^(end-plate|cassette)-/.test(p.name))) {
        empty(shared(rods(0), shape), `${what}: the rods into ${name}`);
        // A rod as fat as the hole plus a hair touches every hole's wall: the holes are on the rods.
        assert.ok(shared(rods(play + 0.05), shape) > EMPTY, `${what}: a rod past its hole misses ${name}`);
      }
    }
  });

  test('carry at each end a washer on the landing epThickness out from the end plate’s inner face, rodDiscCount disc springs and a nut, the rod flush with the nut', () => {
    const rows = batteryBox.bom();
    const qty = (part: string) => rows.find((row) => row.part === part)!.qty;
    assert.equal(named('washer-').length, qty('rod-nut'));
    assert.equal(named('nut-').length, qty('rod-nut'));
    assert.equal(named('disc-').length, qty('disc-spring'));
    assert.equal(qty('disc-spring'), 2 * d.rodCentres.length * g.rodDiscCount);
    d.rodCentres.forEach(([x, z], i) => {
      for (const end of [0, 1]) {
        /** A part's span out from the end plate's inner face. */
        const span = (name: string) => {
          const b = getBounds(one(name));
          return end === 0 ? [-b.yMax, -b.yMin] : [b.yMin - g.stackLenMax, b.yMax - g.stackLenMax];
        };
        let at = g.epThickness;
        const along: [string, number, number][] = [
          [`washer-${end}-${i}`, g.rodWasherT, g.rodWasherD],
          ...Array.from({ length: g.rodDiscCount }, (_, k): [string, number, number] => [`disc-${end}-${i}-${k}`, g.rodDiscHeight, g.rodDiscD]),
          [`nut-${end}-${i}`, g.rodNutT, 0],
        ];
        for (const [name, t, across] of along) {
          const [a, b] = span(name);
          near(a!, at);
          near(b!, at + t);
          at += t;
          const q = getBounds(one(name));
          near((q.xMin + q.xMax) / 2, x);
          near((q.zMin + q.zMax) / 2, z);
          if (across > 0) near(q.xMax - q.xMin, across);
        }
        // The rod's end flush with the nut's outer face.
        near(at, d.rodReach);
      }
    });
  });

  test('each disc spring bears on the next: moved a hair toward it, it runs into it', () => {
    for (const end of [0, 1]) {
      const out = end === 0 ? -1 : 1;
      for (let k = 1; k < g.rodDiscCount; k++) {
        const [a, b] = [one(`disc-${end}-0-${k - 1}`), one(`disc-${end}-0-${k}`)];
        empty(shared(a, b), `disc ${k} into the one under it`);
        assert.ok(shared(a, moved(b, [0, -out * 0.05, 0])) > EMPTY, `disc ${k} is not on the one under it`);
      }
    }
  });

  test("each disc spring's load follows DIN 2093's table for it, a quarter of its cone height at a time", () => {
    // DIN 2093, series A, 12.5 × 6.2 × 0.7: its load at a quarter, a half, three quarters and all of h0.
    const din = { ...g, rodDiscD: 12.5, rodDiscBoreD: 6.2, rodDiscT: 0.7, rodDiscHeight: 1 };
    [239, 457, 660, 855].forEach((load, k) => near(discLoad(din, ((k + 1) / 4) * 0.3), load, 1 / load));
  });

  test('are pressed to stackPreloadKgf, each rod its share, and give the height to tighten them to', () => {
    const pre = rodPreload(g, d);
    const nRod = d.rodCentres.length;
    near(pre.perRod * nRod, g.stackPreloadKgf * KGF);
    // Every spring on a rod takes the rod's whole share.
    near(discLoad(g, pre.press), pre.perRod, 1e-9);
    assert.ok(pre.perRod <= pre.max);
    near(pre.unloaded, g.rodDiscCount * g.rodDiscHeight);
    near(pre.height, pre.unloaded - g.rodDiscCount * pre.press);
    // Both ends' springs give as the stack grows, until they are flat, the clamp then theirs.
    const h0 = g.rodDiscHeight - g.rodDiscT;
    near(pre.travel, 2 * g.rodDiscCount * (h0 - pre.press));
    near(pre.flatKgf * KGF, nRod * discLoad(g, h0));
    assert.ok(pre.flatKgf > g.stackPreloadKgf);
    const mm = (v: number) => `${Number(v.toFixed(2))} mm`;
    const note = batteryBox.bom().find((row) => row.part === 'disc-spring')!.note;
    for (const v of [pre.height, pre.unloaded, pre.travel]) assert.ok(note.includes(mm(v)), `${mm(v)} in: ${note}`);
    assert.ok(note.includes(`${g.stackPreloadKgf} kgf on the stack`), note);
    // A heavier preload presses them further.
    assert.ok(rodPreload({ ...g, stackPreloadKgf: 350 }, d).height < pre.height);
  });

  test('stand rodReach past each end plate’s inner face: the same rods whichever end plates', () => {
    for (const [what, box] of variants) {
      near(box.pack.rodLen, d.rodLen);
      near(box.bom().find((row) => row.part === 'rod')!.length!, d.rodLen);
      for (const r of named('rod-', partsOf(box))) {
        const b = getBounds(r);
        near(b.yMin, -d.rodReach);
        near(b.yMax, g.stackLenMax + d.rodReach);
        assert.ok(b.yMax - b.yMin > 0, what);
      }
    }
  });
});

describe('the printed end plate', () => {
  const plate = batteryBox.endPlate();
  const [w, T, D] = [d.epWidth, g.epThickness, d.epDepth];
  const r = g.epPocketD / 2;

  test('lands each rod epThickness out from its inner face, in a pocket epPocketD across, open to the side edge, probed from both sides', () => {
    for (const [x, y] of d.rodCentres) {
      empty(shared(cylinder(r - 0.05, D - T, { at: [x, y, T + 1e-3] }), plate), `the pocket at ${x}, ${y}`);
      assert.ok(shared(cylinder(r + 0.05, D - T - 0.1, { at: [x, y, T + 0.05] }), plate) > EMPTY, `the pocket at ${x}, ${y} is wider than epPocketD`);
      // Its landing: the slab under the pocket, whole round the rod's hole out to the plate's edge.
      const under = cylinder(r, T - 0.05, { at: [x, y, 0] });
      near(shared(under, plate), shared(under, boxBetween(0, 0, 0, w, d.top, T)) - Math.PI * (d.rodHoleD / 2) ** 2 * (T - 0.05), 1e-6);
      // Open to the edge.
      const toEdge = x < w / 2 ? boxBetween(-1, y - r + 0.05, T + 1e-3, x, y + r - 0.05, D + 1) : boxBetween(x, y - r + 0.05, T + 1e-3, w + 1, y + r - 0.05, D + 1);
      empty(shared(toEdge, plate), `the pocket at ${x}, ${y} closed toward the edge`);
    }
  });

  test('stands its side bands, head band and ribs epRibHeight off the slab, from packPocketClearance over the bottom pocket to as far under the middle plate, its top band epCapThickness', () => {
    // A side band, between its bottom two pockets.
    const [x, y] = [d.sideBand - 1, (d.rodCentres[0]![1] + d.rodCentres[1]![1]) / 2];
    assert.ok(probe(plate, x, y, D - 0.1) > EMPTY, 'the side band short of epRibHeight');
    near(getBounds(plate).zMax, D);
    // Its foot and its top band: over the pockets they seat in, no thicker than they are.
    assert.ok(probe(plate, x, d.footZ + 0.1, T + 1) > EMPTY, 'the side band stops short of the bottom pocket');
    empty(probe(plate, x, d.footZ - 0.1, T + 0.1), 'the side band down in the bottom pocket');
    assert.ok(probe(plate, x, d.bodyZ - 0.1, D - 0.1) > EMPTY, 'the side band stops short of the middle plate');
    empty(probe(plate, x, d.bodyZ + 0.1, T + g.epCapThickness + 0.1), 'the top band thicker than the cap');
    assert.ok(probe(plate, x, d.bodyZ + 0.1, T + g.epCapThickness - 0.1) > EMPTY, 'the top band thinner than the cap');
    // A horizontal rib on the foot, a vertical rib crossing the grid, and the head band.
    const mid = w / 2 + (w / 2 - d.sideBand) / (g.epRibCountV + 1);
    assert.ok(probe(plate, mid, d.footZ + g.epRibThickness / 2, D - 0.1) > EMPTY, 'no rib on the foot');
    assert.ok(probe(plate, w / 2, (d.footZ + d.headZ) / 2, D - 0.1) > EMPTY || g.epRibCountV % 2 === 0, 'no vertical rib in the middle');
    assert.ok(probe(plate, w / 2, d.headZ + 1, D - 0.1) > EMPTY, 'no head band');
  });

  test('rounds each corner to epCornerRadius, probed from both sides', () => {
    const k = g.epCornerRadius * (1 - Math.SQRT1_2);
    for (const [x, sx] of [
      [0, 1],
      [w, -1],
    ] as const) {
      for (const [y, sy] of [
        [0, 1],
        [d.top, -1],
      ] as const) {
        const at = (u: number) => probe(plate, x + sx * u, y + sy * u, 1);
        empty(at(k - 0.05), `the plate outside its round at ${x}, ${y}`);
        assert.ok(at(k + 0.05) > EMPTY, `the round at ${x}, ${y} cuts past epCornerRadius`);
      }
    }
  });

  test('has the hand slot through it, epSlotWidth by epSlotHeight, halfway between the cells’ tops and the middle plate, probed from both sides', () => {
    near(d.slotZ, (d.cellTop + d.midUnder) / 2);
    const through = (x: number, y: number) => probe(plate, x, y, D / 2, D - 0.2);
    for (const side of [-1, 1]) {
      empty(through(w / 2 + side * (g.epSlotWidth / 2 - 0.1), d.slotZ), 'the slot short of epSlotWidth');
      assert.ok(through(w / 2 + side * (g.epSlotWidth / 2 + 0.1), d.slotZ) > EMPTY, 'the slot past epSlotWidth');
      empty(through(w / 2, d.slotZ + side * (g.epSlotHeight / 2 - 0.1)), 'the slot short of epSlotHeight');
      assert.ok(through(w / 2, d.slotZ + side * (g.epSlotHeight / 2 + 0.1)) > EMPTY, 'the slot past epSlotHeight');
    }
  });

  test('prints as modelled, ribs up, without supports', () => {
    near(overhangs(plate), 0);
  });

  test('stands in the pack with its inner face on the stack’s end, its pockets and ribs beyond', () => {
    const [first, second] = named('end-plate-').map((p) => getBounds(p));
    near(first!.yMin, -D);
    near(first!.yMax, 0);
    near(second!.yMin, g.stackLenMax);
    near(second!.yMax, g.stackLenMax + D);
    for (const b of [first!, second!]) {
      near(b.zMin, 0);
      near(b.zMax, d.top);
    }
  });

  test('is its closed form, as built and otherwise', () => {
    near(vol(plate), volumes(batteryBox).endPlate, 1e-9);
    for (const overrides of [
      { epRibCountV: 0, epRibCountH: 1 },
      { epRibCountV: 2, epRibCountH: 5, epRibThickness: 3 },
      { epPocketD: 15, epCornerRadius: 6 },
      { epSlotWidth: 70, epSlotHeight: 12 },
      { epThickness: 7, epRibHeight: 11 },
      // A longer stack, and its longer box.
      { stackLenMax: 295.5 },
    ] satisfies Partial<BatteryBoxParams>[]) {
      const b = design(overrides);
      near(vol(b.endPlate()), volumes(b).endPlate, 1e-9);
    }
  });
});

describe('the aluminium end plate', () => {
  test('flat: epThickness thick all over, its outline, rod holes and hand slot cut from sheet', () => {
    const plate = aluminium.aluminiumEndPlate();
    const b = getBounds(plate);
    near(b.zMax - b.zMin, g.epThickness);
    near(b.yMax, d.epHeight);
    near(vol(plate), volumes(aluminium).aluminiumEndPlate, 1e-9);
  });

  test('machined: epAluminiumThickness in its middle, milled back to epThickness round its edges, under the bottom pocket and its cap, probed from both sides', () => {
    const plate = machined.aluminiumEndPlate();
    const [A, T] = [machined.params.epAluminiumThickness, g.epThickness];
    near(getBounds(plate).zMax, A);
    const z = (T + A) / 2;
    const y = (d.footZ + d.cellTop) / 2;
    // Along each side, as far in as the printed plate's pockets.
    for (const [edge, inward] of [
      [0, 1],
      [d.epWidth, -1],
    ] as const) {
      empty(probe(plate, edge + inward * (d.aluminiumSide - 0.1), y, z), 'thick past its side');
      assert.ok(probe(plate, edge + inward * (d.aluminiumSide + 0.1), y, z) > EMPTY, 'milled back past its side');
    }
    empty(probe(plate, d.epWidth / 2, d.footZ - 0.1, z), 'thick down into the bottom pocket');
    assert.ok(probe(plate, d.epWidth / 2, d.footZ + 0.1, z) > EMPTY, 'milled back over the bottom pocket');
    empty(probe(plate, d.epWidth / 4, d.cellTop + 0.1, z), 'thick under its cap');
    assert.ok(probe(plate, d.epWidth / 4, d.cellTop - 0.1, z) > EMPTY, 'milled back below the cells’ tops');
  });

  test('is its closed form, as built and otherwise', () => {
    for (const b of [batteryBox, aluminium, machined, design({ epAluminiumThickness: 10, epPocketD: 15 })]) {
      near(vol(b.aluminiumEndPlate()), volumes(b).aluminiumEndPlate, 1e-9);
    }
  });

  test('stands in the pack where the printed one does, its cap over its top band', () => {
    for (const box of [aluminium, machined]) {
      const parts = partsOf(box);
      const A = box.params.epAluminiumThickness;
      assert.ok(parts.filter((p) => p.name.startsWith('end-plate-')).every((p) => p.kind === 'aluminium'));
      const [first, second] = named('end-plate-', parts).map((p) => getBounds(p));
      near(first!.yMin, -A);
      near(first!.yMax, 0);
      near(second!.yMin, g.stackLenMax);
      near(second!.yMax, g.stackLenMax + A);
      near(first!.zMax, d.epHeight);
    }
  });
});

describe('the cap', () => {
  const parts = partsOf(aluminium);
  const [plate, cap] = [one('end-plate-0', parts), one('cap-0', parts)];
  const c = g.epCapThickness;

  test('fits over the aluminium end plate’s top band, epCapThickness over both its faces and its top edge, down to the cells’ tops', () => {
    const b = getBounds(cap);
    near(b.yMin, -g.epThickness - c);
    near(b.yMax, c);
    near(b.zMin, d.cellTop);
    near(b.zMax, d.top);
    empty(shared(cap, plate), 'the cap into its plate');
    // Moved a hair, it runs into the plate: down onto its top edge, and toward either face.
    for (const by of [
      [0, 0, -0.05],
      [0, 0.05, 0],
      [0, -0.05, 0],
    ] as const) {
      assert.ok(shared(moved(cap, by), plate) > EMPTY, `the cap moved ${by.join(', ')} misses its plate`);
    }
  });

  test('leaves the plate’s hand slot clear', () => {
    const slot = boxBetween(d.epWidth / 2 - g.epSlotWidth / 2 + g.epSlotHeight / 2, -20, d.slotZ - g.epSlotHeight / 2 + 0.1, d.epWidth / 2 + g.epSlotWidth / 2 - g.epSlotHeight / 2, 20, d.slotZ + g.epSlotHeight / 2 - 0.1);
    empty(shared(slot, cap), 'the cap over the hand slot');
    empty(shared(slot, plate), 'the plate over the hand slot');
  });

  test('prints on its top, its walls up, without supports', () => {
    near(overhangs(batteryBox.endPlateCap()), 0);
  });

  test('is its closed form, as built and otherwise', () => {
    near(vol(batteryBox.endPlateCap()), volumes(batteryBox).endPlateCap, 1e-9);
    const b = design({ epCapThickness: 1.2, epSlotWidth: 80, epSlotHeight: 12 });
    near(vol(b.endPlateCap()), volumes(b).endPlateCap, 1e-9);
  });
});

describe('the cassette', () => {
  const cassettes = pack.filter((p) => p.name.startsWith('cassette-'));
  const c = d.cassette;
  const cellOf = (i: number) => one(`cell-${i}`);

  test('one to each cell, short of its faces by cassetteEnd at each end', () => {
    assert.equal(cassettes.length, g.stackCellCount);
    assert.equal(batteryBox.bom().find((row) => row.part === 'cassette')!.qty, g.stackCellCount);
    cassettes.forEach(({ shape }, i) => {
      const [q, cell] = [getBounds(shape), getBounds(cellOf(i))];
      near(q.yMin, cell.yMin + g.cassetteEnd);
      near(q.yMax, cell.yMax - g.cassetteEnd);
    });
  });

  test('stands its cell on its floor, cassetteFloor thick, on the pack’s underside: lowered, the cell runs into it', () => {
    cassettes.forEach(({ shape }, i) => {
      near(getBounds(shape).zMin, 0);
      near(getBounds(cellOf(i)).zMin, g.cassetteFloor);
      assert.ok(shared(moved(cellOf(i), [0, 0, -0.05]), shape) > EMPTY, `cell-${i} is not on its floor`);
    });
  });

  test('holds its cell cassetteClearance off its walls and under its lips, probed from both sides', () => {
    const [shape, cell] = [cassettes[0]!.shape, cellOf(0)];
    for (const by of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, -1],
    ] as const) {
      const at = (k: number) => shared(moved(shape, [by[0] * k, by[1] * k, by[2] * k]), cell);
      empty(at(g.cassetteClearance - 0.05), `moved ${by.join(', ')} short of its clearance`);
      assert.ok(at(g.cassetteClearance + 0.05) > EMPTY, `moved ${by.join(', ')} past its clearance, it misses its cell`);
    }
  });

  test('reaches cassetteLip in over each of the cell’s shoulders, short of its terminals, probed from both sides', () => {
    const shape = cassettes[0]!.shape;
    const y = (getBounds(shape).yMin + getBounds(shape).yMax) / 2;
    for (const [edge, inward] of [
      [d.epMargin, 1],
      [d.epMargin + g.cellWidth, -1],
    ] as const) {
      assert.ok(probe(shape, edge + inward * (g.cassetteLip - 0.1), y, c.lipZ + 1) > EMPTY, 'its lip short of cassetteLip');
      empty(probe(shape, edge + inward * (g.cassetteLip + 0.1), y, c.lipZ + 1), 'its lip past cassetteLip');
    }
    assert.ok(g.cassetteLip < (g.cellWidth - g.cellTabDistance - g.cellTerminalD) / 2, 'its lips reach the terminals');
  });

  test('keeps the rods off the cell: a wall rodBatteryClearance less the play and cassetteClearance thick between each rod’s hole and the cell, all along', () => {
    near(c.inner - c.outer, g.rodBatteryClearance - play - g.cassetteClearance);
    const shape = cassettes[0]!.shape;
    const q = getBounds(shape);
    for (const [x, z] of d.rodCentres) {
      const [x0, x1] = x < d.epWidth / 2 ? [c.outer, c.inner] : [d.epWidth - c.inner, d.epWidth - c.outer];
      const wall = boxBetween(x0 + 1e-3, q.yMin, z - 1, x1 - 1e-3, q.yMax, z + 1);
      near(shared(shape, wall), vol(wall), 1e-6);
    }
  });

  test('stands its foot packPocketDepth into the bottom pocket, and its top flush with the end plates’', () => {
    const shape = cassettes[0]!.shape;
    const y = (getBounds(shape).yMin + getBounds(shape).yMax) / 2;
    assert.ok(probe(shape, c.flange + 0.1, y, c.footZ - 0.1) > EMPTY, 'its foot short of packPocketDepth');
    empty(probe(shape, c.flange + 0.1, y, c.footZ + 0.1), 'its foot past packPocketDepth');
    near(getBounds(shape).zMax, d.top);
    near(getBounds(shape).xMin, c.flange);
  });

  test('prints on its end, as modelled, without supports', () => {
    const printed = batteryBox.cassette();
    near(overhangs(printed), 0);
    near(getBounds(printed).zMax, c.len, 1e-5);
  });

  test('is its closed form, as built and otherwise', () => {
    near(vol(batteryBox.cassette()), volumes(batteryBox).cassette, 1e-9);
    for (const overrides of [
      { cassetteLip: 5, cassetteFloor: 3 },
      { cassetteClearance: 0.3, cassetteEnd: 3 },
      { rodSpacing: 70 },
    ] satisfies Partial<BatteryBoxParams>[]) {
      const b = design(overrides);
      near(vol(b.cassette()), volumes(b).cassette, 1e-9);
    }
  });
});

describe('the stack', () => {
  test('fills the space between the end plates, a shim at each end making it up to stackLenMax', () => {
    assert.equal(named('shim-').length, d.takeUp > 0 ? 2 : 0);
    const b = getBounds(all([...named('cell-'), ...named('separator-'), ...named('shim-')]));
    near(b.yMin, 0);
    near(b.yMax, g.stackLenMax);
    near(b.xMin, d.epMargin);
    near(b.xMax, d.epMargin + g.cellWidth);
    near(b.zMin, d.cellZ);
    near(b.zMax, d.cellTop + g.cellStudHeight);
    for (const shim of named('shim-')) near(getBounds(shim).yMax - getBounds(shim).yMin, d.takeUp);
  });

  test('of thinner cells takes thicker shims, the pack and its rods as they are; of the longest, none', () => {
    for (const c of [longest, g.cellThickness, 71.3, 71]) {
      const b = design({ cellThickness: c });
      near(b.pack.takeUp, (g.stackLenMax - b.pack.stackLen) / 2);
      near(b.pack.packLen, d.packLen);
      near(b.pack.rodLen, d.rodLen);
      assert.equal(named('shim-', b.packParts()).length, b.pack.takeUp > 1e-9 ? 2 : 0);
      assert.equal(b.bom().some((row) => row.part === 'shim'), b.pack.takeUp > 1e-9);
    }
  });

  test('nothing in the pack runs into anything else, whichever its end plates', () => {
    for (const [what, box] of variants) {
      const parts = partsOf(box);
      parts.forEach((a, i) =>
        parts.slice(i + 1).forEach((b) => {
          const p = getBounds(a.shape);
          const q = getBounds(b.shape);
          const apart = p.xMax <= q.xMin || q.xMax <= p.xMin || p.yMax <= q.yMin || q.yMax <= p.yMin || p.zMax <= q.zMin || q.zMax <= p.zMin;
          if (!apart) empty(shared(a.shape, b.shape), `${what}: ${a.name} into ${b.name}`);
        }),
      );
    }
  });
});

describe('the terminals', () => {
  const cell = one('cell-0');
  const q = getBounds(cell);
  const [mx, my] = [(q.xMin + q.xMax) / 2, (q.yMin + q.yMax) / 2];
  const top = d.cellTop - (g.cellHeightTotal - g.cellHeightBody);
  /** Whether the cell is solid at a point over a terminal, `x` and `y` from its middle, `z` over the cell's body. */
  const solid = (side: number, x: number, y: number, z: number) =>
    shared(cylinder(0.05, 0.05, { at: [mx + (side * g.cellTabDistance) / 2 + x, my + y, top + z] }), cell) > 1e-5;

  test('each a pole cellPoleD across, up to cellHeightTotal, and a stud cellStudD across standing cellStudHeight over it, probed from both sides', () => {
    const boss = g.cellHeightTotal - g.cellHeightBody;
    near(q.zMax, d.cellTop + g.cellStudHeight);
    for (const side of [-1, 1]) {
      for (const [r, z] of [[g.cellPoleD / 2, boss], [g.cellStudD / 2, boss + g.cellStudHeight]] as const) {
        assert.ok(solid(side, r - 0.2, 0, z - 0.2) && !solid(side, r - 0.2, 0, z + 0.1), `${2 * r} mm across, up to ${z}`);
        assert.ok(!solid(side, r + 0.2, 0, z - 0.2), `no wider than ${2 * r} mm`);
      }
    }
  });

  test('the plastic round it stepped under the pole’s top, its foot cellTerminalD across and cellTerminalLen over its tips along the cell', () => {
    for (const side of [-1, 1]) {
      const [r, tip] = [g.cellTerminalD / 2, g.cellTerminalLen / 2];
      for (const [x, y, what] of [[r, 0, 'across'], [0, tip, 'over its tips']] as const) {
        const [u, v] = [Math.sign(x), Math.sign(y)];
        assert.ok(solid(side, x - 0.4 * u, y - 0.4 * v, 0.5), `the foot narrower ${what}`);
        assert.ok(!solid(side, x + 0.2 * u, y + 0.2 * v, 0.5), `the foot wider ${what}`);
        // Round it nothing stands as tall as the pole, for a busbar or the fuse's spacer to bear on it alone.
        assert.ok(!solid(side, (g.cellPoleD / 2 + 0.2) * u, (g.cellPoleD / 2 + 0.2) * v, d.cellTop - top - 0.2), `plastic up to the pole's top ${what}`);
      }
    }
  });

  test('the vent cellVentW across the cell and cellVentLen along it, in the middle of its top', () => {
    const sunk = (x: number, y: number) => shared(cylinder(0.05, 0.05, { at: [mx + x, my + y, top - 0.1] }), cell) < 1e-5;
    for (const [x, y] of [[g.cellVentW / 2, 0], [0, g.cellVentLen / 2]] as const) {
      for (const k of [-1, 1]) {
        const [u, v] = [Math.sign(x), Math.sign(y)];
        assert.ok(sunk(k * (x - 0.2 * u), k * (y - 0.2 * v)) && !sunk(k * (x + 0.2 * u), k * (y + 0.2 * v)), `${x}, ${y}`);
      }
    }
  });
});

describe('the busbars', () => {
  const bars = pack.filter((p) => p.name.startsWith('busbar-') && p.kind === 'busbar');
  const r = g.cellTerminalD / 2;
  const mid = d.epMargin + g.cellWidth / 2;
  /** A cell's middle along the stack, where its terminals are. */
  const cellY = (i: number) => {
    const q = getBounds(one(`cell-${i}`));
    return (q.yMin + q.yMax) / 2;
  };
  const [nut, washer] = [isoNut(g.cellStudD), isoWasher(g.cellStudD)];

  test('one across each joint, a cell’s terminal to the next’s, the sides alternating: the first cell’s +x terminal and the last’s left free, the pack’s two ends', () => {
    assert.equal(bars.length, g.stackCellCount - 1);
    const sides = bars.map((bar, i) => {
      const q = getBounds(bar.shape);
      const x = (q.xMin + q.xMax) / 2;
      near(q.xMax - q.xMin, g.cellTerminalD);
      near(q.yMin, cellY(i) - r);
      near(q.yMax, cellY(i + 1) + r);
      near(Math.abs(x - mid), g.cellTabDistance / 2);
      return Math.sign(x - mid);
    });
    sides.forEach((side, i) => i > 0 && assert.equal(side, -sides[i - 1]!, `busbar-${i} on the same side as the one before`));
    const ends = [0, g.stackCellCount - 1].map((i) => cylinder(r - 0.1, 1, { at: [mid + g.cellTabDistance / 2, cellY(i), d.cellTop + 0.05] }));
    for (const end of ends) for (const bar of bars) empty(shared(end, bar.shape), `${bar.name} over one of the pack's ends`);
  });

  test('each lies on its two terminals: lowered, it runs into both', () => {
    for (const [i, bar] of bars.entries()) {
      near(getBounds(bar.shape).zMin, d.cellTop);
      for (const j of [i, i + 1]) {
        empty(shared(bar.shape, one(`cell-${j}`)), `${bar.name} into cell-${j}`);
        assert.ok(shared(moved(bar.shape, [0, 0, -0.05]), one(`cell-${j}`)) > EMPTY, `${bar.name} lowered misses cell-${j}'s terminal`);
      }
    }
  });

  test('each is stackBusbarThickness thick, standing up over its joint in a loop stackBusbarLoopR inside, probed from both sides', () => {
    const [t, ri] = [g.stackBusbarThickness, g.stackBusbarLoopR];
    for (const [i, bar] of bars.entries()) {
      const q = getBounds(bar.shape);
      const x = (q.xMin + q.xMax) / 2;
      near(q.zMax, d.cellTop + ri + t);
      // On a terminal, flat, beside its stud.
      const on = x + g.cellStudD;
      assert.ok(probe(bar.shape, on, cellY(i), d.cellTop + t - 0.1) > EMPTY, `${bar.name} thinner than stackBusbarThickness`);
      empty(probe(bar.shape, on, cellY(i), d.cellTop + t + 0.1), `${bar.name} thicker than stackBusbarThickness`);
      // Over the joint, the loop's crown.
      const yj = (cellY(i) + cellY(i + 1)) / 2;
      empty(probe(bar.shape, x, yj, d.cellTop + ri - 0.1), `${bar.name}'s loop tighter than stackBusbarLoopR`);
      assert.ok(probe(bar.shape, x, yj, d.cellTop + ri + 0.1) > EMPTY, `${bar.name}'s loop looser than stackBusbarLoopR`);
      assert.ok(probe(bar.shape, x, yj, d.cellTop + ri + t - 0.1) > EMPTY, `${bar.name}'s loop thinner than stackBusbarThickness`);
    }
  });

  test('each of its terminals’ studs up through a hole in it, a nut on its washer on each, centred on it, on the busbar: lowered, it runs into it, and the stud passes it', () => {
    for (const [i, bar] of bars.entries()) {
      const x = (getBounds(bar.shape).xMin + getBounds(bar.shape).xMax) / 2;
      for (const j of [0, 1]) {
        const hole = cylinder(clearHole(g.cellStudD) / 2 - 0.02, g.stackBusbarThickness, { at: [x, cellY(i + j), d.cellTop] });
        empty(shared(hole, bar.shape), `${bar.name}'s hole narrower than clearHole`);
        const held = pack.find((p) => p.name === `busbar-nut-${i}-${j}`)!;
        assert.equal(held.kind, 'fastener');
        const q = getBounds(held.shape);
        near((q.xMin + q.xMax) / 2, x);
        near((q.yMin + q.yMax) / 2, cellY(i + j));
        near(q.xMax - q.xMin, Math.max(washer.d, (2 / Math.sqrt(3)) * nut.acrossFlats));
        near(q.zMax - q.zMin, washer.t + nut.thickness);
        empty(shared(held.shape, bar.shape), `${held.name} into ${bar.name}`);
        assert.ok(shared(moved(held.shape, [0, 0, -0.05]), bar.shape) > EMPTY, `${held.name} is not on ${bar.name}`);
        assert.ok(getBounds(one(`cell-${i + j}`)).zMax >= q.zMax, `${held.name} past the end of its stud`);
      }
    }
  });
});

describe('the pads', () => {
  test('one on each cassette’s block over each shoulder and one along each end plate’s top, packPocketPadT thick: lowered, each runs into what it lies on', () => {
    for (const [what, box] of variants) {
      const parts = partsOf(box);
      const pads = parts.filter((p) => p.kind === 'pad');
      assert.equal(pads.length, 2 * g.stackCellCount + 2, what);
      const under = all(parts.filter((p) => /^(cassette|end-plate|cap)-/.test(p.name)).map((p) => p.shape));
      for (const pad of pads) {
        const q = getBounds(pad.shape);
        near(q.zMin, d.top);
        near(q.zMax - q.zMin, box.params.packPocketPadT);
        assert.ok(shared(moved(pad.shape, [0, 0, -0.05]), under) > EMPTY, `${what}: ${pad.name} lies on nothing`);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Placement checks
// ---------------------------------------------------------------------------

/** [what is caught, the overrides, its message]. */
const caught: [string, Partial<BatteryBoxParams>, RegExp][] = [
  ['no cells', { stackCellCount: 0 }, /stackCellCount must be a whole number/],
  ['half a cell', { stackCellCount: 2.5 }, /stackCellCount must be a whole number/],
  ['a separator of negative thickness', { stackSeparatorT: -0.5 }, /stackSeparatorT must be non-negative/],
  ['a busbar of no thickness', { stackBusbarThickness: 0 }, /stackBusbarThickness and stackBusbarLoopR must be positive/],
  ['a busbar with no loop', { stackBusbarLoopR: 0 }, /stackBusbarThickness and stackBusbarLoopR must be positive/],
  ["a busbar's loop into the terminals", { stackBusbarLoopR: 21 }, /a busbar's loop runs into the terminals/],
  ['a terminal stud the ISO tables lack', { cellStudD: 7 }, /cellStudD must be a metric size the ISO tables carry/],
  ['a pole as wide as the plastic round it', { cellPoleD: 25 }, /the terminal's stud, its pole, the plastic round it and its foot's tips must each be wider than the last/],
  ['a terminal shorter over its tips than across', { cellTerminalLen: 27 }, /the terminal's stud, its pole, the plastic round it and its foot's tips must each be wider than the last/],
  ['studs short of their nuts', { cellStudHeight: 8 }, /the terminals' studs stop short of their nuts over the busbars/],
  ['no torque for the terminals', { cellTerminalTorque: 0 }, /cellTerminalTorque must be positive/],
  ['a vent into the terminals', { cellVentW: 110, cellVentLen: 112 }, /the cell's vent does not fit between its terminals/],
  ['a stack longer than the pack is sized for', { cellThickness: 72.5 }, /the stack is longer than the pack is sized for/],
  ['terminals below the cell body', { cellHeightTotal: 200 }, /cellHeightTotal must be at least cellHeightBody/],
  ['terminals off the cell', { cellTabDistance: 160 }, /the cell terminals must fit across its width/],
  ['a rod touching the cells', { rodBatteryClearance: 0 }, /rodBatteryClearance must be positive/],
  ['no rod spacing', { rodSpacing: 0 }, /rodSpacing must be positive/],
  ['a nut smaller than its rod hole', { rodNutAf: 6 }, /the rod hole must be smaller than the nut/],
  ['a negative nut wall', { rodNutWall: -1 }, /rodNutWall must be non-negative/],
  ['a nut of no thickness', { rodNutT: 0 }, /the nut and washer must have a thickness/],
  ['a washer through its own hole', { rodWasherD: 6 }, /the washer must be wider than the rod hole/],
  ['half a disc spring', { rodDiscCount: 1.5 }, /rodDiscCount must be a whole number/],
  ['a disc spring of no thickness', { rodDiscT: 0 }, /each disc spring taller than it is thick/],
  ['a flat disc spring', { rodDiscHeight: 0.7 }, /each disc spring taller than it is thick/],
  ['a disc spring bored to the rod', { rodDiscBoreD: 6 }, /its bore over the rod/],
  ['a washer off its landing', { rodWasherD: 16 }, /a washer or a disc spring runs off its landing/],
  ['a disc spring off its landing', { rodDiscD: 15 }, /a washer or a disc spring runs off its landing/],
  ['no preload', { stackPreloadKgf: 0 }, /stackPreloadKgf must be positive/],
  ['a preload past three quarters of the springs', { stackPreloadKgf: 450 }, /the preload presses the disc springs past three quarters flat/],
  ['a rod short of its nut', { rodProtrusion: 9 }, /the rods stop short of their nuts/],
  ['a cassette with no floor', { cassetteFloor: 0 }, /cassetteFloor must be positive and cassetteClearance non-negative/],
  ['a cassette into its cell', { cassetteClearance: -0.1 }, /cassetteFloor must be positive and cassetteClearance non-negative/],
  ["rods too near the cells for a cassette's wall", { rodBatteryClearance: 0.6 }, /the cassettes have no wall between the rods and the cells/],
  ["a cassette's sleeves out past the end plates' edges", { rodBatteryClearance: 5 }, /the cassettes' sleeves stand out past the end plates' side edges/],
  ['a cassette with no lips', { cassetteLip: 0 }, /the cassettes' lips must reach over the cells and stop short of their terminals/],
  ["a cassette's lips over the terminals", { cassetteLip: 12 }, /the cassettes' lips must reach over the cells and stop short of their terminals/],
  ['a cassette as long as its cell', { cassetteEnd: 0 }, /cassetteEnd must be positive/],
  ["the bottom rods' sleeves into the cassettes' feet", { rodSpacing: 95 }, /the bottom rods' sleeves run into the cassettes' feet/],
  ['sleeves into each other', { rodSpacing: 10 }, /the cassettes' sleeves run into each other/],
  ["the top rods' sleeves into the cassettes' lips", { cellHeightBody: 185 }, /the top rods' sleeves run into the cassettes' lips/],
  ['an end plate with no slab', { epThickness: 0 }, /epThickness must be positive/],
  ['an end plate cut into the cells', { epTerminalClearance: -1 }, /epTerminalClearance non-negative/],
  ['no cap', { epCapThickness: 0 }, /epCapThickness must be positive/],
  ['a square end plate', { epCornerRadius: 0 }, /the end plate's rounded corners run past its bottom and top bands/],
  ['corners rounded past the foot', { epCornerRadius: 9 }, /the end plate's rounded corners run past its bottom and top bands/],
  ['half a rib', { epRibCountV: 1.5 }, /epRibCountH a whole number, at least 1, and epRibCountV a whole number/],
  ['no horizontal rib', { epRibCountH: 0 }, /epRibCountH a whole number, at least 1/],
  ['a rib of no thickness', { epRibThickness: 0 }, /epRibThickness and epRibHeight must be positive/],
  ['a pocket narrower than its nut', { epPocketD: 12 }, /a rod's pocket in the printed end plate is narrower than its nut/],
  ['pockets run together', { epPocketD: 81 }, /the rods' pockets in the printed end plate run into each other/],
  ['a pocket into the foot', { rodSpacing: 92 }, /a rod's pocket runs out of the printed end plate's side band/],
  ['a round hand slot', { epSlotWidth: 14 }, /the hand slot must be longer than it is tall/],
  ["a hand slot down past the cells' tops", { epSlotHeight: 22 }, /the hand slot runs down past the cells' tops/],
  ['a hand slot into the side bands', { epSlotWidth: 165 }, /the printed end plate's side bands run into its hand slot/],
  ['vertical ribs run together', { epRibCountV: 60 }, /the vertical ribs would run into each other/],
  ['horizontal ribs run together', { epRibCountH: 60 }, /the horizontal ribs would run into each other/],
  ['an aluminium end plate thinner than its landing', { epAluminiumThickness: 6 }, /the aluminium end plate must be at least epThickness thick/],
  ["the end cassettes into the caps", { stackLenMax: 290.5, cassetteEnd: 0.5 }, /the end cassettes run into the aluminium end plates' caps/],
];

describe('the pack checks', () => {
  test('pass as built, printed or aluminium, flat or machined', () => {
    assert.doesNotThrow(() => design());
    assert.doesNotThrow(() => design({ epAluminium: true }));
    assert.doesNotThrow(() => design({ epAluminium: true, epAluminiumThickness: 12 }));
  });

  test('take the longest stack the pack is sized for', () => {
    assert.doesNotThrow(() => design({ cellThickness: longest }));
  });

  for (const [what, overrides, message] of caught) {
    test(`catch ${what}`, () => {
      assert.throws(
        () => design(overrides),
        (error: unknown) => error instanceof DesignError && message.test(error.message),
        `expected a DesignError matching ${message}`,
      );
    });
  }
});
