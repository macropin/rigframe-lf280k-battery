/**
 * The pack's own cases:
 *
 *   - every rod runs exactly `rodBatteryClearance` off the cells, probed from both sides,
 *     and clean through both end plates, a washer and a nut on each end, the rod reaching
 *     through the nut;
 *   - the ribs stop short of every nut landing, and every landing is on the plate;
 *   - each rib's top edges are chamfered and its ends rounded, probed from both sides;
 *   - the plate's edge is left square under each rib that runs out to it, to the rib's
 *     rounded end, and chamfered beside it;
 *   - the end plates stand where the pack puts them, the stack between them;
 *   - nothing in the pack runs into anything else;
 *   - the end plate is its closed form;
 *   - every pack check passes as built, and catches the change it is there for, with its
 *     own message.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { compound, cylinder, getBounds, type Shape3D } from 'brepjs';
import { boxBetween, DesignError } from 'rigframe';

import { batteryBox, design, type BatteryBoxParams } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';
import { shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
const all = (shapes: readonly Shape3D[]) => compound([...shapes]);

const g = batteryBox.params;
const d = batteryBox.pack;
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
    near(getBounds(plate).zMax, t + g.epRibHeight);
    // Nothing of the plate stands above its slab over the terminal band...
    empty(shared(boxBetween(0, top + 1e-3, t + 1e-3, d.epWidth, d.epHeight, t + g.epRibHeight), plate), 'a rib in the terminal band');
    // ...and the ribs reach its edge.
    assert.ok(shared(boxBetween(0, top - 1, t + 1e-3, d.epWidth, top, t + g.epRibHeight), plate) > EMPTY, 'the ribs stop short of the band');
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

  test('leaves its edge square under each rib that runs out to it, chamfered beside it', () => {
    const e = g.epEdgeChamfer;
    const r = g.epRibEndRadius;
    const pitch = d.epWidth / (g.epRibCountV + 1);
    for (let k = 1; k <= g.epRibCountV; k++) {
      const [x0, x1] = [k * pitch - g.epRibThickness / 2, k * pitch + g.epRibThickness / 2];
      // The chamfer's whole wedge under the rib's flat end is plate.
      const wedge = boxBetween(x0 + r, 1e-3, t - e + 1e-3, x1 - r, e - 1e-3, t - 1e-3);
      near(shared(wedge, plate), vol(wedge), 1e-9);
      // Beside the rib, the chamfer is still cut.
      const beside = (x: number) => shared(boxBetween(x - 0.5, 0, t - 0.1, x + 0.5, 0.1, t), plate);
      empty(beside(x0 - 5), `the edge chamfer beside rib ${k}`);
      empty(beside(x1 + 5), `the edge chamfer beside rib ${k}`);
      // Under its rounded corner the fill follows the round, probed from both sides.
      const z = t - 0.2;
      const probe = (from: number) => {
        const [x, y] = [x1 - r + from / Math.SQRT2, r - from / Math.SQRT2];
        return shared(boxBetween(x - 0.01, y - 0.01, z - 0.01, x + 0.01, y + 0.01, z + 0.01), plate);
      };
      assert.ok(probe(r - 0.05) > EMPTY, `rib ${k}: the fill stops short of its round`);
      empty(probe(r + 0.05), `rib ${k}: the fill past its round`);
    }
  });

  test('is its closed form', () => {
    near(vol(plate), volumes(batteryBox).endPlate, 1e-9);
  });

  test('is its closed form whatever its ribs and its edge: square or on a landing at the ends, crossed or not', () => {
    for (const ribs of [
      { epRibChamfer: 0 },
      { epRibCountV: 0, epRibCountH: 1 },
      { epRibCountV: 1, epRibCountH: 2 },
      { epRibEndRadius: 1.9, epRibChamfer: 0.4 },
      // The edge chamfer filled under a rib: shallower than its round, deeper, and none.
      { epEdgeChamfer: 0.5 },
      { epEdgeChamfer: 3 },
      { epEdgeChamfer: 0 },
    ]) {
      const b = design(ribs);
      near(vol(b.endPlate()), volumes(b).endPlate, 1e-9);
    }
  });

  test('stands in the pack with its outer face on the stack end, its ribs beyond', () => {
    const [first, second] = endPlates.map((p) => getBounds(p));
    near(first!.yMin, -g.epRibHeight);
    near(first!.yMax, t);
    near(second!.yMin, d.assemblyLen - t);
    near(second!.yMax, d.assemblyLen + g.epRibHeight);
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

// ---------------------------------------------------------------------------
// Placement checks
// ---------------------------------------------------------------------------

/** [what is caught, the overrides, its message]. */
const caught: [string, Partial<BatteryBoxParams>, RegExp][] = [
  ['no cells', { stackCellCount: 0 }, /stackCellCount must be a whole number/],
  ['half a cell', { stackCellCount: 2.5 }, /stackCellCount must be a whole number/],
  ['a separator of negative thickness', { stackSeparatorT: -0.5 }, /stackSeparatorT must be non-negative/],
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
  ['a square end plate', { epCornerRadius: 0 }, /epCornerRadius must be positive/],
  ['a chamfer through the end plate', { epEdgeChamfer: 5 }, /epEdgeChamfer must be between 0 and half epThickness/],
  ['a chamfer round a tighter corner', { epEdgeChamfer: 3, epCornerRadius: 2 }, /epEdgeChamfer must not exceed epCornerRadius/],
  ['half a rib', { epRibCountV: 1.5 }, /must be non-negative whole numbers/],
  ['a rib of no thickness', { epRibThickness: 0 }, /epRibThickness must be positive/],
  ['vertical ribs run together', { epRibCountV: 60 }, /the vertical ribs would run into each other/],
  ['horizontal ribs run together', { epRibCountH: 60 }, /the horizontal ribs would run into each other/],
  ['a square rib end', { epRibEndRadius: 0 }, /epRibEndRadius must be positive and less than half epRibThickness/],
  ['a rib end rounded right across', { epRibEndRadius: 2 }, /epRibEndRadius must be positive and less than half epRibThickness/],
  ['a negative rib chamfer', { epRibChamfer: -1 }, /epRibChamfer must be non-negative and less than epRibEndRadius/],
  ['a rib chamfer past its rounded end', { epRibChamfer: 1.5 }, /epRibChamfer must be non-negative and less than epRibEndRadius/],
  ['a rib chamfer down to the plate', { epRibHeight: 1 }, /epRibChamfer must be non-negative and less than epRibEndRadius and epRibHeight/],
];

describe('the pack checks', () => {
  test('pass as built', () => {
    assert.doesNotThrow(() => design());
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
