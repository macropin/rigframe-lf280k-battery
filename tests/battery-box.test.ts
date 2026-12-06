/**
 * The battery box's own cases:
 *
 *   - the frame clears what it holds: both bays' posts and panels clear the pack and the
 *     BMS, and the plates' pockets and holes clear them too;
 *   - the pack is captive: it floats `packPocketClearance` off each pocket floor and wall,
 *     each end plate off the step to the channel and the cells off the channel's sides,
 *     probed from both sides;
 *   - the columns: a bolt of the nominal diameter runs clean up every one, and every post
 *     seats on its plates without fouling them;
 *   - the BMS and the SB175 bolt down clear of what is round them, and the BMS's cables drop
 *     clear of the pack;
 *   - each printed part is its closed form, exactly;
 *   - every box check passes as built, and catches the change it is there for, with its
 *     own message;
 *   - the box is sized from the pack, for its longest stack: a shorter one leaves it as it is;
 *   - the bill of materials counts and measures what is modelled.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { compound, cylinder, getBounds, translate, type Shape3D } from 'brepjs';
import { DesignError } from 'rigframe';

import { batteryBox, design, type BatteryBoxParams, type BatteryBoxPart, type FrameParams } from '../src/battery-box.js';
import { printables } from '../src/parts.js';
import { volumes } from '../src/volumes.js';
import { shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
const all = (shapes: readonly Shape3D[]) => compound([...shapes]);

const b = batteryBox;
const g = b.params;
const p = b.frame.params;
const t = p.plateThickness;
const W = p.boxWidth;
const D = p.boxDepth;

const seated = b.seatedPack();
const packShape = all(seated.map((part) => part.shape));
/** The BMS a hair small: it rests on the middle plate, and contact is not overlap. */
const bms = b.theBms(0.01);
const frameParts = b.frameAssembly();
const plates = frameParts.filter((part) => part.kind === 'plate');
const posts = frameParts.filter((part) => part.kind === 'post');
const panels = [...b.panels(0), ...b.panels(1)];

describe('the frame clears what it holds', () => {
  test('both bays’ posts and panels clear the pack and the BMS', () => {
    for (const part of [...posts, ...panels]) {
      empty(shared(part.shape, packShape), `${part.name} into the pack`);
      empty(shared(part.shape, bms), `${part.name} into the BMS`);
    }
  });

  test('the plates’ pockets take the pack, rib grids, pads and all, and the BMS', () => {
    for (const plate of plates) {
      empty(shared(plate.shape, packShape), `${plate.name} into the pack`);
      empty(shared(plate.shape, bms), `${plate.name} into the BMS`);
    }
  });

  test('without the pockets, the plates would foul the pack', () => {
    // The pocket is what makes room: the stock plates meet the seated pack.
    assert.ok(shared(b.frame.plate('bottom'), packShape) > EMPTY);
    assert.ok(shared(translate(b.frame.plate('middle'), [0, 0, b.midZ]), packShape) > EMPTY);
  });
});

describe('the pack is captive', () => {
  const bottom = plates.find((part) => part.name === 'bottom-plate')!.shape;
  const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
  const c = g.packPocketClearance;
  const moved = (v: [number, number, number]) => translate(packShape, v);

  test('floating packPocketClearance off each pocket floor', () => {
    empty(shared(moved([0, 0, -(c - 0.05)]), bottom), 'the pack dropped short of the clearance');
    assert.ok(shared(moved([0, 0, -(c + 0.05)]), bottom) > EMPTY, 'the pack dropped past the clearance clears the bottom plate');
    empty(shared(moved([0, 0, c - 0.05]), middle), 'the pack lifted short of the clearance');
    assert.ok(shared(moved([0, 0, c + 0.05]), middle) > EMPTY, 'the pack lifted past the clearance clears the middle plate');
  });

  test('and packPocketClearance off each pocket wall', () => {
    for (const v of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
    ] as const) {
      const by = (k: number): [number, number, number] => [v[0] * k, v[1] * k, v[2] * k];
      empty(shared(moved(by(c - 0.05)), bottom), `the pack slid ${v} short of the clearance`);
      assert.ok(shared(moved(by(c + 0.05)), bottom) > EMPTY, `the pack slid ${v} past the clearance clears the pocket wall`);
    }
  });

  test('each end plate held in its slot, packPocketClearance off the step to the channel', () => {
    // Slid along the stack towards the cells, each end plate meets the step in both plates.
    for (const [name, sign] of [
      ['end-plate-0', 1],
      ['end-plate-1', -1],
    ] as const) {
      const plate = seated.find((part) => part.name === name)!.shape;
      const slid = (k: number) => translate(plate, [0, sign * k, 0]);
      for (const [which, shape] of [
        ['bottom', bottom],
        ['middle', middle],
      ] as const) {
        empty(shared(slid(c - 0.05), shape), `${name} slid short of the clearance into the ${which} plate`);
        assert.ok(shared(slid(c + 0.05), shape) > EMPTY, `${name} slid past the clearance clears the ${which} plate's step`);
      }
    }
  });

  test('the cells in a channel only as wide as they are, packPocketClearance off each side', () => {
    const cells = all(seated.filter((part) => part.kind === 'cell' || part.kind === 'separator').map((part) => part.shape));
    for (const side of [1, -1]) {
      const slid = (k: number) => translate(cells, [side * k, 0, 0]);
      empty(shared(slid(c - 0.05), bottom), `the cells slid ${side} short of the clearance`);
      assert.ok(shared(slid(c + 0.05), bottom) > EMPTY, `the cells slid ${side} past the clearance clear the channel`);
    }
  });

  test('its pocket leaves the plate under it a full plate less the pocket', () => {
    near(b.packAt[2], t - g.packPocketDepth + c);
    near(getBounds(packShape).zMax, b.midZ + g.packPocketDepth - c);
  });
});

describe('the columns', () => {
  test('a bolt of the nominal diameter runs clean up every column, every plate and post', () => {
    const rods = all(
      b.frame.fastenerCenters.map(([x, y]) => cylinder(p.boltDiameter / 2, b.boxHeight + 2, { at: [x, y, -1] })),
    );
    for (const part of frameParts) empty(shared(part.shape, rods), `a column bolt into ${part.name}`);
  });

  test('every post stands on one plate and meets the next, fouling neither', () => {
    for (const post of posts) {
      for (const plate of plates) empty(shared(post.shape, plate.shape), `${post.name} into ${plate.name}`);
      const z = getBounds(post.shape);
      const [z0, z1] = post.name.startsWith('post-0-') ? [t, b.midZ] : [b.bmsFloorZ, b.topZ];
      near(z.zMin, z0);
      near(z.zMax, z1);
    }
  });

  test('the box is the pack bay, the middle plate, the BMS bay and two more plates', () => {
    near(b.boxHeight, 3 * t + b.packBayHeight + g.bmsBayHeight);
    near(getBounds(all(frameParts.map((part) => part.shape))).zMax, b.boxHeight);
  });
});

describe('what bolts to the plates', () => {
  test('the BMS lies on the middle plate, inside the BMS bay', () => {
    const z = getBounds(b.theBms());
    near(z.zMin, b.bmsFloorZ);
    assert.ok(z.zMax <= b.topZ, 'the BMS stands into the top plate');
  });

  test("the BMS's bolts drop through the middle plate into the pack bay, their nuts clear of the pack", () => {
    // An M3 nut (6.4 mm across its corners) on 10 mm of bolt below the pocket's ceiling.
    const ceiling = b.midZ + g.packPocketDepth;
    for (const h of b.bmsBoltHoles) {
      const nut = cylinder(3.2, 10, { at: [h.at[0], h.at[1], ceiling - 10] });
      empty(shared(nut, packShape), `the BMS bolt at ${h.at} into the pack`);
    }
  });

  test("the BMS's cables drop through the middle plate clear of the end plates, over the cells", () => {
    // A cable as fat as its hole, 10 mm down from the pocket's ceiling.
    const ceiling = b.midZ + g.packPocketDepth;
    for (const h of b.bmsCableHoles) {
      const cable = cylinder(h.d / 2, 10, { at: [h.at[0], h.at[1], ceiling - 10] });
      empty(shared(cable, packShape), `the cable through the hole at ${h.at} onto the pack`);
    }
  });

  test('every hole in the middle plate goes right through it', () => {
    const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
    for (const h of [...b.bmsBoltHoles, ...b.bmsCableHoles]) {
      const plug = cylinder(h.d / 2 - 0.01, t + 2, { at: [h.at[0], h.at[1], b.midZ - 1] });
      empty(shared(plug, middle), `the hole at ${h.at}`);
    }
  });

  test("the SB175 stands on the top plate, its bolts clear of the BMS below", () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    const sb175 = b.theSb175(0.01);
    empty(shared(sb175, top), 'the SB175 into the top plate');
    near(getBounds(b.theSb175()).zMin, b.boxHeight);
    // An M6 bolt and nut, 15 mm below the top plate.
    for (const h of b.sb175Holes) {
      const bolt = cylinder(5.6, 15, { at: [h.at[0], h.at[1], b.topZ - 15] });
      empty(shared(bolt, b.theBms()), `the SB175 bolt at ${h.at} into the BMS`);
      const plug = cylinder(h.d / 2 - 0.01, t + 2, { at: [h.at[0], h.at[1], b.topZ - 1] });
      empty(shared(plug, top), `the SB175 hole at ${h.at}`);
    }
  });
});

describe('the printed parts', () => {
  test('are their closed forms', () => {
    const v = volumes(b) as Record<string, number>;
    const key = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
    for (const part of printables(b)) near(vol(part.shape()), v[key(part.name)]!, 1e-9);
  });
});

// ---------------------------------------------------------------------------
// Placement checks
// ---------------------------------------------------------------------------

/** [what is caught, the overrides, its message, the frame's overrides]. */
const caught: [string, Partial<BatteryBoxParams>, RegExp, FrameParams?][] = [
  ['a pocket through its plate', { packPocketDepth: 16 }, /packPocketDepth must be positive and less than plateThickness/],
  ['a negative pocket clearance', { packPocketClearance: -1 }, /packPocketClearance must be non-negative/],
  ['a pack against the posts', { postPackGap: -1 }, /postPackGap must be non-negative/],
  ['a negative margin', { packMarginLow: -1 }, /packMarginLow and packMarginHigh must be non-negative/],
  ['a BMS bay of no height', { bmsBayHeight: 0 }, /bmsBayHeight must be positive/],
  ['pockets deeper than the pack', { packPocketDepth: 200 }, /the pack pockets are deeper than the pack is tall/, { plateThickness: 300 }],
  ['a pocket into the corner posts', { postPackGap: 0 }, /the pack pocket reaches a post or the plate edge/],
  ['a pocket out through the plate end', { packMarginLow: 0, packPocketClearance: 1 }, /the pack pocket reaches a post or the plate edge/],
  ['a pocket into the end grooves', { packMarginLow: 3 }, /the pack pocket reaches a panel groove/],
  ['grooves meeting through the middle plate', {}, /panel grooves on both faces of the middle plate/, { panelGrooveDepth: 8 }],
  ['a BMS taller than its bay', { bmsThickness: 41 }, /the BMS is thicker than its bay is tall/],
  ['a BMS into the mid-span posts', { bmsWidth: 210 }, /the BMS runs into the posts/],
  ['BMS cable bends into the corner posts', { bmsClearanceLength: 300 }, /cable bends do not fit between the corner posts/],
  ['BMS cable bends shorter than its body', { bmsClearanceLength: 200 }, /cable bends do not fit between the corner posts/],
  ['a BMS mounting pattern off its body', { bmsHoleSpacingW: 148 }, /mounting pattern runs off its body/],
  ['BMS mounting holes outside the pocket', { bmsWidth: 203, bmsHoleSpacingW: 198 }, /mounting holes fall outside the pack pocket/],
  ['a BMS cable hole outside the pocket', { bmsPowerHoleSetback: 50 }, /a BMS cable hole falls outside the pack pocket/],
  ['a BMS cable hole over an end plate', { bmsPowerHoleSetback: 25 }, /a hole in the middle plate opens onto an end plate/],
  ['a BMS cable hole under its body', { bmsBalanceHoleSetback: 5 }, /a BMS cable hole opens under the BMS body/],
  ['two BMS cable holes running together', { bmsHoleSpacingW: 10 }, /two holes in the middle plate run into each other/],
  ['SB175 holes off its housing', { sb175FaceOffset: 70 }, /the SB175's mounting holes run off its housing/],
  ['an SB175 off the top plate', { sb175EdgeMargin: 0 }, /the SB175 runs off the top plate or over a column/],
  ['an SB175 over a column', { sb175BodyW: 220 }, /the SB175 runs off the top plate or over a column/],
  ['SB175 bolts onto the BMS', { sb175EdgeMargin: 30 }, /the SB175's mounting bolts land on the BMS/],
  ['an SB175 cable hole into its mounting holes', { sb175CableHoleSetback: -30 }, /the SB175's cable hole runs off the top plate/],
  ['an SB175 cable hole off the plate', { sb175CableHoleSetback: 245 }, /the SB175's cable hole runs off the top plate/],
  ['a joiner longer than the BMS bay', { joinerLength: 50 }, /joinerLength must be positive and fit in the shorter bay/],
  // The library's own checks still run, on the frame the box sizes.
  ['a post too small for its rounded corner', {}, /the rounded corner radius exceeds the post size/, { postSize: 15 }],
];

describe('the box checks', () => {
  for (const [what, overrides, message, frame] of caught) {
    test(`catch ${what}`, () => {
      assert.throws(
        () => design(overrides, frame),
        (error: unknown) => error instanceof DesignError && message.test(error.message),
        `expected a DesignError matching ${message}`,
      );
    });
  }
});

describe('the box is sized from the pack', () => {
  test('its width clears every post either side of the end plates', () => {
    near(W, b.pack.epWidth + 2 * (p.postSize + g.postPackGap));
  });

  test('its depth is the pack, rod tip to rod tip with its longest stack, and a margin each end', () => {
    near(D, b.pack.totalLen + 2 * b.pack.takeUp + g.packMarginLow + g.packMarginHigh);
  });

  test('a longer stack makes a longer box', () => {
    const more = g.cellThickness + g.stackSeparatorT;
    const longer = design({ stackCellCount: g.stackCellCount + 1, stackLenMax: g.stackLenMax + more });
    near(longer.frame.params.boxDepth, D + more);
  });

  test('a shorter stack leaves it as it is, centred in its pocket, the end plates taking up the rest', () => {
    // The thinnest cells EVE's tolerance allows.
    const thin = design({ cellThickness: 71 });
    near(thin.frame.params.boxDepth, D);
    near(thin.frame.params.boxWidth, W);
    for (const [q, r] of [
      [thin.channelRect, b.channelRect],
      ...thin.slotRects.map((rect, i) => [rect, b.slotRects[i]!] as const),
    ]) {
      q.forEach((v, i) => near(v, r[i]!));
    }
    // Its end plates reach as far as the built pack's, pad to pad, and the whole pack sits in the built box's pockets.
    const ends = (parts: readonly BatteryBoxPart[]) => getBounds(all(parts.filter((part) => part.kind === 'plate').map((part) => part.shape)));
    const [q, r] = [ends(thin.seatedPack()), ends(seated)];
    for (const k of ['xMin', 'xMax', 'yMin', 'yMax', 'zMin', 'zMax'] as const) near(q[k], r[k]);
    const pack = all(thin.seatedPack().map((part) => part.shape));
    for (const plate of plates) empty(shared(plate.shape, pack), `${plate.name} into the shorter stack's pack`);
    // Its first end plate, stepped back beside the cells, still held by the built box's step.
    const first = thin.seatedPack().find((part) => part.name === 'end-plate-0')!.shape;
    const bottom = plates.find((part) => part.name === 'bottom-plate')!.shape;
    const c = g.packPocketClearance;
    empty(shared(translate(first, [0, c - 0.05, 0]), bottom), "the shorter stack's end plate slid short of the clearance");
    assert.ok(shared(translate(first, [0, c + 0.05, 0]), bottom) > EMPTY, "the shorter stack's end plate slid past the step");
  });
});

describe('the bill of materials', () => {
  const rows = b.bom();
  const qty = (part: string) => rows.find((row) => row.part === part)?.qty;
  const nCol = b.frame.fastenerCenters.length;

  test('names each part once', () => {
    const names = rows.map((row) => row.part);
    assert.equal(new Set(names).size, names.length);
  });

  test('counts the pack', () => {
    assert.equal(qty('end-plate'), 2);
    assert.equal(qty('cell'), g.stackCellCount);
    assert.equal(qty('separator'), g.stackCellCount + 1);
    assert.equal(qty('rod'), b.pack.rodCentres.length);
    assert.equal(qty('rod-nut'), 2 * b.pack.rodCentres.length);
  });

  test('counts the frame from its layout', () => {
    assert.equal(nCol, 6);
    assert.equal(qty('post'), 4);
    assert.equal(qty('mid-post'), 2);
    assert.equal(qty('bms-post'), 4);
    assert.equal(qty('bms-mid-post'), 2);
    assert.equal((qty('pack-end-panel') ?? 0) + (qty('pack-side-panel') ?? 0), b.frame.wallRects.length);
    assert.equal(qty('column-bolt'), nCol);
    assert.equal(qty('bms-column-bolt'), nCol);
    assert.equal(qty('joiner'), 2 * nCol);
    assert.equal(qty('stud'), nCol);
  });

  test('measures the rods and the column hardware from the geometry', () => {
    const length = (part: string) => rows.find((row) => row.part === part)!.length!;
    near(length('rod'), b.pack.assemblyLen + 2 * g.rodProtrusion);
    // Each column, head seat to head seat, end to end: each bolt meets the stud mid-joiner.
    // The heads seat where the counterbore's full width stops, on its bridging layers.
    const seat = p.counterboreDepth - p.bridgeLayers * p.bridgeLayerHeight;
    near(length('column-bolt') + length('stud') + length('bms-column-bolt'), b.boxHeight - 2 * seat);
    near(length('stud'), t + g.joinerLength);
  });
});
