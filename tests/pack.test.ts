/**
 * The pack's own cases:
 *
 *   - every rod runs exactly `rodBatteryClearance` off the cells, probed from both sides,
 *     and clean through both end plates, a washer and a nut on each end, the rod reaching
 *     through the nut;
 *   - the ribs stop short of every nut landing, and every landing is on the plate;
 *   - each corner of the slab chamfered across in plan, probed from both sides;
 *   - each rib's top edges are chamfered and its ends rounded, probed from both sides;
 *   - a pad along the plate's bottom and top edges, `padHeight` off its face and
 *     `padSpan` deep, the edge chamfer filled under it, probed from both sides;
 *   - beside the cells, in the same bands, the inner face stepped back by `takeUp`,
 *     probed from both sides;
 *   - the end plates stand where the pack puts them, the stack between them;
 *   - a shorter stack raises the pads by half what it leaves each, the pack as long pad
 *     to pad;
 *   - nothing in the pack runs into anything else;
 *   - a rail on each rod, between the end plates and `railEndClearance` off them, `railClearance`
 *     off the cells, probed from both sides; each wraps its rod, its hole on it and closed toward the
 *     cells; the top rails on the cells' tops, their lips `railTopLip` thick, their legs
 *     `railLeg` thick up to the end plates' tops, the body leaving each at 45°; lifted past its
 *     hole's play, each top rail meets its rod; the middle and bottom rails the one plain rail,
 *     `railWall` over and under its rod; and each, laid as it prints, needs no supports;
 *   - a busbar across each joint, on its two terminals, the sides alternating so the pack's
 *     two ends are left at +x, a bolt head on each terminal over it;
 *   - the end plate and the rails are their closed forms;
 *   - every pack check passes as built, and catches the change it is there for, with its
 *     own message.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { compound, cylinder, getBounds, rotate, translate, type Shape3D } from 'brepjs';
import { boxBetween, DesignError, isoScrew } from 'rigframe';

import { batteryBox, design, type BatteryBoxParams } from '../src/battery-box.js';
import { stackLayout } from '../src/pack.js';
import { railLayout } from '../src/rail.js';
import { volumes } from '../src/volumes.js';
import { shared, vol } from './metrics.js';
import { loose } from './print.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
const all = (shapes: readonly Shape3D[]) => compound([...shapes]);

const g = batteryBox.params;
const d = batteryBox.pack;
/** The cells that make the longest stack the pack is sized for. */
const longest = (g.stackLenMax - (g.stackCellCount + 1) * g.stackSeparatorT) / g.stackCellCount;
const pack = batteryBox.packParts();
const named = (prefix: string) => pack.filter((p) => p.name.startsWith(prefix)).map((p) => p.shape);
const cells = all(named('cell-'));
const endPlates = named('end-plate-');
/** A rod `grow` fatter than nominal, along the whole pack, in the pack's frame. */
const rods = (grow: number) =>
  all(d.rodCentres.map(([x, z]) => cylinder(g.rodDiameter / 2 + grow, d.totalLen, { at: [x, -g.rodProtrusion, z], axis: [0, 1, 0] })));

describe('the rods', () => {
  test('run exactly rodBatteryClearance off the cells, probed from both sides', () => {
    empty(shared(rods(g.rodBatteryClearance - 0.05), cells), 'a rod grown short of the clearance into the cells');
    assert.ok(shared(rods(g.rodBatteryClearance + 0.05), cells) > EMPTY, 'a rod grown past the clearance misses the cells');
  });

  test('pass clean through both end plates, the holes centred on them', () => {
    for (const [i, plate] of endPlates.entries()) {
      empty(shared(rods(0), plate), `the rods into end plate ${i}`);
      // A rod as fat as the hole plus a hair touches every hole's wall: the holes are on the rods.
      const over = (d.rodHoleD - g.rodDiameter) / 2 + 0.05;
      const bite = shared(rods(over), plate);
      assert.ok(bite > EMPTY, `end plate ${i}: a rod past its hole misses the plate`);
    }
  });

  test('carry a washer and a nut at each end plate, on its landing, the rod flush with the nut', () => {
    const qty = batteryBox.bom().find((row) => row.part === 'rod-nut')!.qty;
    assert.equal(named('washer-').length, qty);
    assert.equal(named('nut-').length, qty);
    const [tw, tn] = [g.rodWasherT, g.rodNutT];
    d.rodCentres.forEach(([x, z], i) => {
      for (const end of [0, 1]) {
        const washer = getBounds(pack.find((p) => p.name === `washer-${end}-${i}`)!.shape);
        const nut = getBounds(pack.find((p) => p.name === `nut-${end}-${i}`)!.shape);
        // Out from the plate's outer face: the washer on it, the nut on the washer.
        const [face, out] = end === 0 ? [0, -1] : [d.assemblyLen, 1];
        const span = (b: typeof washer) => (out < 0 ? [-b.yMax, -b.yMin] : [b.yMin, b.yMax]).map((y) => y - out * face);
        const [w0, w1] = span(washer);
        const [n0, n1] = span(nut);
        near(w0!, 0);
        near(w1!, tw);
        near(n0!, tw);
        near(n1!, tw + tn);
        // Centred on its rod, and as wide as its landing allows.
        for (const b of [washer, nut]) {
          near((b.xMin + b.xMax) / 2, x);
          near((b.zMin + b.zMax) / 2, z);
        }
        near(washer.xMax - washer.xMin, g.rodWasherD);
        assert.ok(g.rodWasherD / 2 <= d.keepoutR && (nut.xMax - nut.xMin) / 2 <= d.keepoutR, `${end}-${i} runs off its landing`);
        // The rod's end flush with the nut's outer face, as built.
        near(tw + tn, g.rodProtrusion);
      }
    });
  });

  test('stand rodProtrusion proud of each end plate', () => {
    for (const r of named('rod-')) {
      const b = getBounds(r);
      near(b.yMin, -g.rodProtrusion);
      near(b.yMax, d.assemblyLen + g.rodProtrusion);
    }
  });
});

describe('the end plate', () => {
  const plate = batteryBox.endPlate();
  const t = g.epThickness;

  test('leaves every nut landing flat: no rib reaches one', () => {
    for (const [x, y] of d.rodCentres) {
      const landing = cylinder(d.keepoutR - 1e-3, g.epRibHeight, { at: [x, y, t + 1e-3] });
      empty(shared(landing, plate), `a rib on the landing at ${x}, ${y}`);
    }
  });

  test('keeps every nut landing on the plate', () => {
    for (const [x, y] of d.rodCentres) {
      assert.ok(x - d.keepoutR >= -1e-9 && x + d.keepoutR <= d.epWidth + 1e-9, `landing at ${x} runs off the side`);
      assert.ok(y - d.keepoutR >= -1e-9 && y + d.keepoutR <= d.epHeight + 1e-9, `landing at ${y} runs off the end`);
    }
  });

  test('ribs the cell band only, leaving the terminal band flat', () => {
    const top = d.epHeight - g.epTerminalClearance;
    near(getBounds(plate).zMax, t + d.padHeight);
    // Nothing of the plate stands above its slab over the terminal band, short of the top pad...
    const band = boxBetween(0, top + 1e-3, t + 1e-3, d.epWidth, d.epHeight - d.padSpan - 1e-3, t + g.epRibHeight);
    empty(shared(band, plate), 'a rib in the terminal band');
    // ...and the ribs reach its edge.
    assert.ok(shared(boxBetween(0, top - 1, t + 1e-3, d.epWidth, top, t + g.epRibHeight), plate) > EMPTY, 'the ribs stop short of the band');
  });

  test('chamfers each corner of its slab epCornerChamfer along both edges, probed from both sides', () => {
    const c = g.epCornerChamfer;
    // Through the slab's thickness, clear of the edge chamfers and the steps.
    const [z0, z1] = [Math.max(g.epEdgeChamfer, d.takeUp) + 0.1, t - g.epEdgeChamfer - 0.1];
    for (const [x, sx] of [
      [0, 1],
      [d.epWidth, -1],
    ] as const) {
      for (const [y, sy] of [
        [0, 1],
        [d.epHeight, -1],
      ] as const) {
        // The corner's square holds half of it, plate: the chamfer's straight line, not a round.
        const square = boxBetween(Math.min(x, x + sx * c), Math.min(y, y + sy * c), z0, Math.max(x, x + sx * c), Math.max(y, y + sy * c), z1);
        near(shared(square, plate), vol(square) / 2);
        // Across the chamfer, midway along it.
        const probe = (from: number) => {
          const [px, py] = [x + sx * (c / 2 + from), y + sy * (c / 2 + from)];
          return shared(boxBetween(px - 0.01, py - 0.01, z0, px + 0.01, py + 0.01, z1), plate);
        };
        empty(probe(-0.05), `the plate outside the chamfer at ${x}, ${y}`);
        assert.ok(probe(0.05) > EMPTY, `the chamfer at ${x}, ${y} cuts past its size`);
      }
    }
  });

  test('chamfers each rib along its top edges, probed from both sides', () => {
    // Along a vertical rib's side, clear of its ends and the crossings.
    const x1 = d.epWidth / (g.epRibCountV + 1) + g.epRibThickness / 2;
    const y = d.ribSpan / (g.epRibCountH + 1) / 2;
    const top = t + g.epRibHeight;
    const probe = (inset: number) =>
      shared(boxBetween(x1 - inset - 0.01, y - 0.5, top - inset - 0.01, x1 - inset + 0.01, y + 0.5, top - inset + 0.01), plate);
    empty(probe(g.epRibChamfer / 2 - 0.05), 'the plate inside the chamfer');
    assert.ok(probe(g.epRibChamfer / 2 + 0.05) > EMPTY, 'the chamfer cuts past its size');
  });

  test('rounds each rib’s end in plan to epRibEndRadius, probed from both sides', () => {
    // A vertical rib's top end, at half its height: below the chamfer.
    const r = g.epRibEndRadius;
    const [cx, cy] = [d.epWidth / (g.epRibCountV + 1) + g.epRibThickness / 2 - r, d.ribSpan - r];
    const z = t + g.epRibHeight / 2;
    const probe = (from: number) => {
      const [x, y] = [cx + from / Math.SQRT2, cy + from / Math.SQRT2];
      return shared(boxBetween(x - 0.01, y - 0.01, z - 0.5, x + 0.01, y + 0.01, z + 0.5), plate);
    };
    assert.ok(probe(r - 0.05) > EMPTY, 'the round cuts past its radius');
    empty(probe(r + 0.05), 'the plate outside the round');
  });

  test('stands a pad padHeight off its face along its bottom and top edges, padSpan deep, probed from both sides', () => {
    // Beside the first vertical rib, clear of every landing and rib.
    const x = d.epWidth / (g.epRibCountV + 1) / 2;
    const probe = (y: number, z: number) => shared(boxBetween(x - 0.5, y - 0.01, z - 0.01, x + 0.5, y + 0.01, z + 0.01), plate);
    const h = d.padHeight;
    for (const [edge, inward] of [
      [0, 1],
      [d.epHeight, -1],
    ] as const) {
      const y = edge + (inward * d.padSpan) / 2;
      assert.ok(probe(y, t + h - 0.05) > EMPTY, `the pad at ${edge} stops short of padHeight`);
      empty(probe(y, t + h + 0.05), `the pad at ${edge} past padHeight`);
      assert.ok(probe(edge + inward * (d.padSpan - 0.05), t + h / 2) > EMPTY, `the pad at ${edge} stops short of padSpan`);
      empty(probe(edge + inward * (d.padSpan + 0.05), t + h / 2), `the pad at ${edge} past padSpan`);
    }
  });

  test('fills the edge chamfer under each pad, and leaves it past the pad', () => {
    const e = g.epEdgeChamfer;
    const c = g.epCornerChamfer;
    // The chamfer's whole wedge along the bottom and top edges is plate.
    for (const [y0, y1] of [
      [1e-3, e - 1e-3],
      [d.epHeight - e + 1e-3, d.epHeight - 1e-3],
    ] as const) {
      const wedge = boxBetween(c, y0, t - e + 1e-3, d.epWidth - c, y1, t - 1e-3);
      near(shared(wedge, plate), vol(wedge), 1e-9);
    }
    // Up each side, filled to the pad's span and cut past it.
    const side = (x: number, y: number) => shared(boxBetween(x, y - 0.01, t - 0.1, x + 0.1, y + 0.01, t), plate);
    for (const x of [0, d.epWidth - 0.1]) {
      assert.ok(side(x, d.padSpan - 0.05) > EMPTY, 'the side chamfer cut under the pad');
      empty(side(x, d.padSpan + 0.05), 'the side chamfer filled past the pad');
    }
  });

  test('steps its inner face back by takeUp beside the cells in each band, probed from both sides', () => {
    const u = d.takeUp;
    const probe = (x: number, y: number, z: number) => shared(boxBetween(x - 0.5, y - 0.5, z - 0.01, x + 0.5, y + 0.5, z + 0.01), plate);
    for (const y of [d.padSpan / 2, d.epHeight - d.padSpan / 2]) {
      for (const x of [d.epMargin / 2, d.epWidth - d.epMargin / 2]) {
        empty(probe(x, y, u - 0.05), `the plate inside the step at ${x}, ${y}`);
        assert.ok(probe(x, y, u + 0.05) > EMPTY, `the step at ${x}, ${y} cuts past takeUp`);
      }
      // Against the cells, the face is whole.
      assert.ok(probe(d.epMargin + 1, y, 0.05) > EMPTY, `the step at ${y} runs in under the cells`);
    }
    // And past the band.
    assert.ok(probe(d.epMargin / 2, d.padSpan + 1, 0.05) > EMPTY, 'the step runs past its band');
  });

  test('is its closed form', () => {
    near(vol(plate), volumes(batteryBox).endPlate, 1e-9);
  });

  test('is its closed form whatever its ribs, its pads, its corners and its edge: square or on a landing at the ends, crossed or not', () => {
    for (const ribs of [
      { epRibChamfer: 0 },
      { epRibCountV: 0, epRibCountH: 1 },
      { epRibCountV: 1, epRibCountH: 2 },
      { epRibEndRadius: 1.9, epRibChamfer: 0.4 },
      // The edge chamfer filled under the pads: shallower, deeper, and none; and a wider corner chamfer.
      { epEdgeChamfer: 0.5 },
      { epEdgeChamfer: 3, epCornerChamfer: 3 },
      { epEdgeChamfer: 0 },
      { epCornerChamfer: 6 },
      // Pads raised and steps cut past the inner chamfer for the thinnest cells, neither for the
      // longest stack; deeper for a deeper pocket, which shortens the pack bay and so takes a
      // shorter column bolt; and on a plate with no ribs.
      { cellThickness: 71 },
      { stackLenMax: 290.5 },
      { packPocketDepth: 12, columnBoltLength: 155 },
      { epRibHeight: 0 },
    ]) {
      const b = design(ribs);
      near(vol(b.endPlate()), volumes(b).endPlate, 1e-9);
    }
  });

  test('stands in the pack with its outer face on the stack end, its ribs and pads beyond', () => {
    const [first, second] = endPlates.map((p) => getBounds(p));
    near(first!.yMin, -d.padHeight);
    near(first!.yMax, t);
    near(second!.yMin, d.assemblyLen - t);
    near(second!.yMax, d.assemblyLen + d.padHeight);
    for (const b of [first!, second!]) {
      near(b.zMin, 0);
      near(b.zMax, d.epHeight);
    }
  });
});

describe('the stack', () => {
  test('fills the space between the end plates', () => {
    const b = getBounds(all([...named('cell-'), ...named('separator-')]));
    near(b.yMin, g.epThickness);
    near(b.yMax, g.epThickness + d.stackLen);
    near(b.xMin, d.epMargin);
    near(b.xMax, d.epMargin + g.cellWidth);
    // Bottom-aligned on the end plates, the terminals reaching cellHeightTotal.
    near(b.zMin, 0);
    near(b.zMax, g.cellHeightTotal);
  });

  test('shorter, raises each end plate’s pads by half what it leaves, the pack as long pad to pad', () => {
    // From the longest stack the box is sized for to the thinnest cells EVE's tolerance allows.
    for (const c of [longest, g.cellThickness, 71.3, 71]) {
      const bd = design({ cellThickness: c }).pack;
      near(bd.padHeight, g.epRibHeight + (g.stackLenMax - bd.stackLen) / 2);
      near(bd.assemblyLen + 2 * bd.padHeight, d.assemblyLen + 2 * d.padHeight);
    }
  });

  test('of the thinnest cells is clamped between the slabs, the pads out where the built pack’s are', () => {
    const b = design({ cellThickness: 71 });
    const parts = b.packParts();
    const of = (name: string) => getBounds(parts.find((p) => p.name === name)!.shape);
    const stack = getBounds(all(parts.filter((p) => /^(cell|separator)-/.test(p.name)).map((p) => p.shape)));
    const [first, second] = [of('end-plate-0'), of('end-plate-1')];
    near(first.yMax, g.epThickness);
    near(stack.yMin, first.yMax);
    near(stack.yMax, second.yMin);
    near(second.yMin, b.pack.assemblyLen - g.epThickness);
    near(first.yMin, -b.pack.padHeight);
    near(second.yMax - first.yMin, d.assemblyLen + 2 * d.padHeight);
  });

  test('nothing in the pack runs into anything else', () => {
    pack.forEach((a, i) =>
      pack.slice(i + 1).forEach((b) => {
        const p = getBounds(a.shape);
        const q = getBounds(b.shape);
        const apart =
          p.xMax <= q.xMin || q.xMax <= p.xMin || p.yMax <= q.yMin || q.yMax <= p.yMin || p.zMax <= q.zMin || q.zMax <= p.zMin;
        if (!apart) empty(shared(a.shape, b.shape), `${a.name} into ${b.name}`);
      }),
    );
  });
});

describe('the rails', () => {
  const rails = pack.filter((p) => /-rail-/.test(p.name));
  const rail = (name: string) => rails.find((p) => p.name === name)!.shape;
  const moved = (shape: Shape3D, [x, y, z]: readonly [number, number, number]) => translate(shape, [x, y, z]);
  const r = railLayout(g, d);
  /** How far the rods' holes are wider than the rods, all round. */
  const play = (d.rodHoleD - g.rodDiameter) / 2;
  /** Each rail's side: its inward direction across the pack. */
  const inward = (name: string) => (name.endsWith('-0') ? 1 : -1);

  test('one on each rod each side, between the end plates and railEndClearance off each, probed from both sides', () => {
    assert.deepEqual(
      rails.map((p) => p.name),
      ['top', 'middle', 'bottom'].flatMap((which) => [0, 1].map((side) => `${which}-rail-${side}`)),
    );
    const plates = all(endPlates);
    for (const { name, shape } of rails) {
      const q = getBounds(shape);
      near(q.yMin, g.epThickness + g.railEndClearance);
      near(q.yMax, d.assemblyLen - g.epThickness - g.railEndClearance);
      for (const dir of [1, -1]) {
        empty(shared(moved(shape, [0, dir * (g.railEndClearance - 0.05), 0]), plates), `${name} slid along short of its clearance`);
        assert.ok(shared(moved(shape, [0, dir * (g.railEndClearance + 0.05), 0]), plates) > EMPTY, `${name} slid past its clearance misses an end plate`);
      }
    }
  });

  test('each wraps its rod: a rod as fat as the hole plus a hair touches its wall', () => {
    for (const { name, shape } of rails) {
      empty(shared(rods(play - 0.05), shape), `the rods into ${name}`);
      assert.ok(shared(rods(play + 0.05), shape) > EMPTY, `${name}'s hole is not on its rod`);
    }
  });

  test('each hole is closed toward the cells: between it and them, the rail all along, rodBatteryClearance less the play and railClearance thick', () => {
    near(r.cellIn - (r.rodX + r.r), g.rodBatteryClearance - play - g.railClearance);
    for (const { name, shape } of rails) {
      const q = getBounds(shape);
      const z = Object.entries(r.rodZ).find(([which]) => name.startsWith(which))![1];
      const [x0, x1] = inward(name) > 0 ? [r.rodX + r.r, r.cellIn] : [d.epWidth - r.cellIn, d.epWidth - r.rodX - r.r];
      const wall = boxBetween(x0 + 1e-3, q.yMin, z - 1, x1 - 1e-3, q.yMax, z + 1);
      near(shared(shape, wall), vol(wall), 1e-6);
    }
  });

  test('each is railClearance off the cells beside it, probed from both sides', () => {
    for (const { name, shape } of rails) {
      const across = (k: number) => shared(moved(shape, [inward(name) * k, 0, 0]), cells);
      empty(across(g.railClearance - 0.05), `${name} moved toward the cells short of its clearance`);
      assert.ok(across(g.railClearance + 0.05) > EMPTY, `${name} is not railClearance off the cells`);
    }
  });

  /** A 0.1 mm square across the rail at u in from its outboard side and z up, run its length. */
  const probe = (name: string, u: number, z: number) => {
    const x = inward(name) > 0 ? u : d.epWidth - u;
    const q = getBounds(rail(name));
    return shared(boxBetween(x - 0.05, q.yMin, z - 0.05, x + 0.05, q.yMax, z + 0.05), rail(name));
  };

  test('the top rails lie on the cells’ tops, their lips railTopLip thick: moved onto them, each meets them, and probed through the lip, it is that thick', () => {
    for (const side of [0, 1]) {
      const name = `top-rail-${side}`;
      assert.ok(shared(moved(rail(name), [0, 0, -0.05]), cells) > EMPTY, `${name} moved onto the cells misses them`);
      const u = (r.cellIn + r.lipIn) / 2;
      empty(probe(name, u, g.cellHeightBody - 0.1), `${name}: under its lip`);
      assert.ok(probe(name, u, g.cellHeightBody + 0.1) > EMPTY, `${name}: its lip's underside`);
      assert.ok(probe(name, u, g.cellHeightBody + g.railTopLip - 0.1) > EMPTY, `${name}: its lip's top`);
      empty(probe(name, u, g.cellHeightBody + g.railTopLip + 0.1), `${name}: over its lip`);
    }
  });

  test('the top rails’ lips stop short of the terminals, clear of the busbars, a millimetre past the terminals’ bosses, probed from both sides', () => {
    const mid = d.epMargin + g.cellWidth / 2;
    const boss = g.cellHeightTotal - g.cellHeightBody;
    const terminals = all(
      stackLayout(g).cells.flatMap((y) =>
        [-1, 1].map((side) =>
          cylinder(g.cellTerminalD / 2, boss, { at: [mid + (side * g.cellTabDistance) / 2, y + g.cellThickness / 2, g.cellHeightBody] }),
        ),
      ),
    );
    const busbars = all(named('busbar-'));
    for (const side of [0, 1]) {
      const name = `top-rail-${side}`;
      empty(shared(rail(name), busbars), `${name} into the busbars`);
      const toward = (k: number) => shared(moved(rail(name), [inward(name) * k, 0, 0]), terminals);
      empty(toward(1 - 0.05), `${name} moved toward the terminals short of a millimetre`);
      assert.ok(toward(1 + 0.05) > EMPTY, `${name} is not a millimetre short of the terminals`);
    }
  });

  test('the top rails hold the cells down: lifted past their holes’ play, each meets its rod; within it, not', () => {
    for (const { name, shape } of rails.filter((p) => p.name.startsWith('top'))) {
      empty(shared(moved(shape, [0, 0, play - 0.05]), rods(0)), `${name} lifted inside its play`);
      assert.ok(shared(moved(shape, [0, 0, play + 0.05]), rods(0)) > EMPTY, `${name} lifts off its rod`);
    }
  });

  test('the top rails’ legs are railLeg thick up their outboard faces, flush with the end plates’ tops, each rail’s body leaving its leg at 45° from its lip, probed along it', () => {
    for (const side of [0, 1]) {
      const name = `top-rail-${side}`;
      near(getBounds(rail(name)).zMax, d.epHeight);
      // The leg, over the 45°.
      const z = (r.knee + r.legTop) / 2;
      assert.ok(probe(name, r.legIn - 0.1, z) > EMPTY, `${name}: its leg`);
      empty(probe(name, r.legIn + 0.1, z), `${name}: in from its leg`);
      // The 45°, from the lip's top beside the cells up to the leg.
      const slope = (u: number) => r.knee - (u - r.legIn);
      for (const k of [1 / 4, 1 / 2, 3 / 4]) {
        const u = r.legIn + k * (r.cellIn - r.legIn);
        empty(probe(name, u, slope(u) + 0.15), `${name}: past its 45°, ${u} mm in`);
        assert.ok(probe(name, u, slope(u) - 0.15) > EMPTY, `${name}: its 45°, ${u} mm in`);
      }
    }
  });

  test('the middle and bottom rails are the one plain rail, railWall over and under its rod', () => {
    for (const side of [0, 1]) {
      const [middle, bottom] = [rail(`middle-rail-${side}`), rail(`bottom-rail-${side}`)];
      for (const [which, shape] of [
        ['middle', middle],
        ['bottom', bottom],
      ] as const) {
        const q = getBounds(shape);
        near(q.zMin, r.rodZ[which] - r.r - g.railWall);
        near(q.zMax, r.rodZ[which] + r.r + g.railWall);
      }
      const lowered = moved(middle, [0, 0, r.rodZ.bottom - r.rodZ.middle]);
      near(shared(lowered, bottom), vol(bottom), 1e-9);
    }
  });

  test('laid as it prints, each stands layer on layer without supports: only over its rod’s hole does anything bridge or stand out, no further than the hole’s flat is wide', () => {
    const flat = 2 * r.r * (Math.SQRT2 - 1);
    // How high each hole's top stands off the bed, each rail on its outboard face: its flat.
    const crown = r.rodX + r.r - r.out;
    for (const [which, shape] of [
      ['top', batteryBox.topRail()],
      ['plain', batteryBox.plainRail()],
    ] as const) {
      const out = loose(shape);
      assert.ok(out.length > 0, `${which}: nothing stands out, not even over its hole`);
      for (const l of out) {
        assert.ok(l.kind !== 'island' && l.len <= flat && l.z > crown - r.r && l.z < crown + 0.4, `${which}: a ${l.len} mm ${l.kind} ${l.z} mm up`);
      }
    }
  });

  test('a rail and its twin are one part, turned end for end', () => {
    for (const which of ['top', 'middle', 'bottom']) {
      const turned = rotate(rail(`${which}-rail-0`), 180, { at: [d.epWidth / 2, d.assemblyLen / 2, 0], axis: [0, 0, 1] });
      near(shared(turned, rail(`${which}-rail-1`)), vol(rail(`${which}-rail-1`)), 1e-9);
    }
  });

  test('each is its closed form, as built and otherwise', () => {
    const v = volumes(batteryBox);
    near(vol(batteryBox.topRail()), v.topRail, 1e-9);
    near(vol(batteryBox.plainRail()), v.plainRail, 1e-9);
    // Thinner, and further off the cells.
    for (const b of [design({ railJaw: 6, railWall: 2.5, railTopLip: 4, railLeg: 4, railClearance: 0.4, railEndClearance: 3 })]) {
      const w = volumes(b);
      near(vol(b.topRail()), w.topRail, 1e-9);
      near(vol(b.plainRail()), w.plainRail, 1e-9);
    }
  });
});

describe('the busbars', () => {
  const bars = pack.filter((p) => p.name.startsWith('busbar-') && p.kind === 'busbar');
  const cell = (i: number) => pack.find((p) => p.name === `cell-${i}`)!.shape;
  const r = g.cellTerminalD / 2;
  const mid = d.epMargin + g.cellWidth / 2;
  /** A cell's middle along the stack, where its terminals are. */
  const cellY = (i: number) => {
    const q = getBounds(cell(i));
    return (q.yMin + q.yMax) / 2;
  };
  const head = isoScrew(g.cellTerminalBolt);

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
    // The pack's ends: the first cell's +x terminal and the last's, under no busbar.
    const ends = [0, g.stackCellCount - 1].map((i) => cylinder(r - 0.1, 1, { at: [mid + g.cellTabDistance / 2, cellY(i), g.cellHeightTotal + 0.05] }));
    for (const end of ends) for (const bar of bars) empty(shared(end, bar.shape), `${bar.name} over one of the pack's ends`);
  });

  test('each lies on its two terminals, stackBusbarThickness thick: lowered, it runs into both', () => {
    for (const [i, bar] of bars.entries()) {
      const q = getBounds(bar.shape);
      near(q.zMin, g.cellHeightTotal);
      near(q.zMax - q.zMin, g.stackBusbarThickness);
      for (const j of [i, i + 1]) {
        empty(shared(bar.shape, cell(j)), `${bar.name} into cell-${j}`);
        assert.ok(shared(translate(bar.shape, [0, 0, -0.05]), cell(j)) > EMPTY, `${bar.name} lowered misses cell-${j}'s terminal`);
      }
    }
  });

  test('a bolt’s head on each of its terminals, centred on it, on the busbar: lowered, it runs into it', () => {
    for (const [i, bar] of bars.entries()) {
      const x = (getBounds(bar.shape).xMin + getBounds(bar.shape).xMax) / 2;
      for (const j of [0, 1]) {
        const bolt = pack.find((p) => p.name === `busbar-bolt-${i}-${j}`)!;
        assert.equal(bolt.kind, 'fastener');
        const q = getBounds(bolt.shape);
        near((q.xMin + q.xMax) / 2, x);
        near((q.yMin + q.yMax) / 2, cellY(i + j));
        near(q.xMax - q.xMin, head.headDiameter);
        near(q.zMax - q.zMin, head.headHeight);
        empty(shared(bolt.shape, bar.shape), `${bolt.name} into ${bar.name}`);
        assert.ok(shared(translate(bolt.shape, [0, 0, -0.05]), bar.shape) > EMPTY, `${bolt.name} is not on ${bar.name}`);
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
  ['a busbar of no thickness', { stackBusbarThickness: 0 }, /stackBusbarThickness must be positive/],
  ['a terminal thread the ISO tables lack', { cellTerminalBolt: 7 }, /cellTerminalBolt must be a metric size the ISO tables carry/],
  ['a stack longer than the pack is sized for', { cellThickness: 72.5 }, /the stack is longer than the pack is sized for/],
  ['terminals below the cell body', { cellHeightTotal: 200 }, /cellHeightTotal must be at least cellHeightBody/],
  ['terminals off the cell', { cellTabDistance: 160 }, /the cell terminals must fit across its width/],
  ['a rod touching the cells', { rodBatteryClearance: 0 }, /rodBatteryClearance must be positive/],
  ['a nut smaller than its rod hole', { rodNutAf: 6 }, /the rod hole must be smaller than the nut/],
  ['a negative nut wall', { rodNutWall: -1 }, /rodNutWall must be non-negative/],
  ['a nut of no thickness', { rodNutT: 0 }, /the nut and washer must have a thickness/],
  ['a washer through its own hole', { rodWasherD: 6 }, /the washer must be wider than the rod hole/],
  ['a washer off its landing', { rodWasherD: 18 }, /the washer runs off its nut landing/],
  ['a rod short of its nut', { rodProtrusion: 6 }, /the rods stop short of their nuts/],
  ['an end plate cut into the cell', { epTerminalClearance: -1 }, /epTerminalClearance must be non-negative/],
  ['a nut landing off the plate', { rodNutWall: 50 }, /the bottom rod's nut landing runs off/],
  ['an end plate with no slab', { epThickness: 0 }, /epThickness must be positive/],
  ['a square end plate', { epCornerChamfer: 0 }, /epCornerChamfer must be positive/],
  ['a chamfer through the end plate', { epEdgeChamfer: 5 }, /epEdgeChamfer must be between 0 and half epThickness/],
  ['an edge chamfer round a smaller corner chamfer', { epEdgeChamfer: 3, epCornerChamfer: 2 }, /epEdgeChamfer must not exceed epCornerChamfer/],
  ['half a rib', { epRibCountV: 1.5 }, /must be non-negative whole numbers/],
  ['a rib of no thickness', { epRibThickness: 0 }, /epRibThickness must be positive/],
  ['vertical ribs run together', { epRibCountV: 60 }, /the vertical ribs would run into each other/],
  ['horizontal ribs run together', { epRibCountH: 60 }, /the horizontal ribs would run into each other/],
  ['a square rib end', { epRibEndRadius: 0 }, /epRibEndRadius must be positive and less than half epRibThickness/],
  ['a rib end rounded right across', { epRibEndRadius: 2 }, /epRibEndRadius must be positive and less than half epRibThickness/],
  ['a negative rib chamfer', { epRibChamfer: -1 }, /epRibChamfer must be non-negative and less than epRibEndRadius/],
  ['a rib chamfer past its rounded end', { epRibChamfer: 1.5 }, /epRibChamfer must be non-negative and less than epRibEndRadius/],
  ['a rib chamfer down to the plate', { epRibHeight: 1 }, /epRibChamfer must be non-negative and less than epRibEndRadius and epRibHeight/],
  ['corner chamfers, and the edge chamfer round them, in past the cells', { epCornerChamfer: 12 }, /the end plate's corner chamfers run in past the cells' edge/],
  ['a stack too short to step back to', { cellThickness: 67 }, /the stack is too far short of stackLenMax/],
  ['pads stopping inside the corner chamfers', { epCornerChamfer: 7 }, /the end plate's pads stop inside its corner chamfers/],
  ['a bottom pad into the nut landings', { rodNutWall: 12 }, /the bottom pad runs into the bottom nut landings/],
  ['a bottom pad into the lowest horizontal rib', { epRibCountH: 20 }, /the bottom pad runs into the bottom nut landings or the lowest horizontal rib/],
  ['a top pad into the rib grid', { epTerminalClearance: 7 }, /the top pad runs into the rib grid/],
  ['no rod spacing', { rodSpacing: 0 }, /rodSpacing must be positive/],
  // The rails (src/rail.ts).
  ['a rail of no jaw', { railJaw: 0 }, /railJaw, railWall, railTopLip, railLeg and railEndClearance must be positive, and railClearance non-negative/],
  ['a top rail of no leg', { railLeg: 0 }, /railJaw, railWall, railTopLip, railLeg and railEndClearance must be positive, and railClearance non-negative/],
  ['a rail against the end plates', { railEndClearance: 0 }, /railJaw, railWall, railTopLip, railLeg and railEndClearance must be positive, and railClearance non-negative/],
  ['a rail into the cells', { railClearance: -0.1 }, /railJaw, railWall, railTopLip, railLeg and railEndClearance must be positive, and railClearance non-negative/],
  ["a rod's hole through a rail beside the cells", { railClearance: 2.3 }, /the rods' holes break through the rails beside the cells/],
  ["rods too near the cells for a rail's wall", { rodBatteryClearance: 0.5 }, /the rods' holes break through the rails beside the cells/],
  ["a rod's hole through a rail's outboard face", { rodDiameter: 3, rodNutAf: 3.7, rodWasherD: 4, rodNutWall: 0 }, /the rods' holes break through the rails' outboard faces/],
  ['a top rail leg as thick as the rail', { railLeg: 12.5 }, /the top rails' legs are as thick as the rails/],
  ['terminals out to where the rails’ lips reach', { cellTabDistance: 146 }, /the rails' lips reach the terminals/],
  ["cells so short the top rods' holes break out of the top rails", { cellHeightBody: 180 }, /the top rods' holes break out of the top rails' tops/],
  ['rods so close the rails run into each other', { rodSpacing: 14 }, /the rails run into each other/],
  ["a top rail lip so thick its 45° runs past the end plates' tops", { railTopLip: 21 }, /the top rails' 45° runs up past the end plates' tops/],
];

describe('the pack checks', () => {
  test('pass as built', () => {
    assert.doesNotThrow(() => design());
  });

  test('take the longest stack the pack is sized for', () => {
    assert.doesNotThrow(() => design({ cellThickness: longest }));
  });

  test('take a plate with no ribs, whatever its rib chamfer', () => {
    assert.doesNotThrow(() => design({ epRibHeight: 0 }));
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
