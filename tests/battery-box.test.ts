/**
 * The battery box's own cases:
 *
 *   - the frame clears what it holds: both bays' posts and panels clear the pack and the
 *     BMS, and the plates' pockets and holes clear them too; each rod clears the posts by
 *     `postRodGap` and its nuts and washers by `postNutGap`, the pack pushed either way;
 *   - the pack is captive: it floats `packPocketClearance` off each pocket floor and wall,
 *     each end plate off the step to the channel and the cells off the channel's sides,
 *     probed from both sides;
 *   - the columns: a bolt of the nominal diameter runs clean up every one, and every post
 *     seats on its plates without fouling them, on the plate's full face out to its edge,
 *     the edge chamfer kept between the posts and on the outer faces, probed from both sides;
 *   - the BMS and the SB175 bolt down clear of what is round them, and the BMS's cables drop
 *     clear of the pack, each through a hole in line with where it leaves the BMS or the SB175;
 *   - the panels lock into their posts: each seats clear of every post and plate, and pulled
 *     away from either of its posts along its length, a lip meets that post's shoulder, where
 *     a plain panel slides free;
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
import { boxBetween, DesignError } from 'rigframe';

import { batteryBox, design, type BatteryBoxParams, type BatteryBoxPart, type FrameParams } from '../src/battery-box.js';
import { printables } from '../src/parts.js';
import { sb175LobeX } from '../src/sb175.js';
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
/** The BMS a hair above the middle plate: it rests on it, and contact is not overlap. */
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

  test('each rod clears the posts by postRodGap, its nuts and washers by postNutGap, the pack pushed against either pocket wall, probed from both sides', () => {
    const c = g.packPocketClearance;
    // Nearest, a nut's corner turned to the posts; the rod in from it by the nut's corner radius.
    const nutGap = g.postPackGap + g.rodNutWall - c;
    const rodGap = nutGap + b.pack.rodNutR - g.rodDiameter / 2;
    assert.ok(nutGap >= g.postNutGap, `the nuts ${nutGap} mm off the posts`);
    assert.ok(rodGap >= g.postRodGap, `the rods ${rodGap} mm off the posts`);
    const of = (kind: string) => all(seated.filter((part) => part.kind === kind).map((part) => part.shape));
    const [rods, fasteners] = [of('rod'), of('fastener')];
    for (const side of [-1, 1]) {
      const beside = all(
        b.frame.placements
          .map((pl, i) => ({ pl, post: posts.find((q) => q.name === `post-0-${i}`)! }))
          .filter(({ pl }) => Math.sign(pl.x - W / 2) === side)
          .map(({ post }) => post.shape),
      );
      // The pack pushed against its pocket wall, then on by the gap less or more a probe.
      const toward = (shape: Shape3D, gap: number) => shared(translate(shape, [side * (c + gap), 0, 0]), beside);
      for (const [what, shape, gap] of [
        ['nuts and washers', fasteners, nutGap],
        ['rods', rods, rodGap],
      ] as const) {
        empty(toward(shape, gap - 0.05), `the ${what} short of the posts`);
        assert.ok(toward(shape, gap + 0.05) > EMPTY, `the ${what} past the gap into the posts`);
      }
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

  test('every post seats on its plate out to the edge: the chamfer left off under it, kept between the posts and on the outer faces', () => {
    const half = p.plateEdgeChamfer / 2;
    const [s, r] = [p.postSize, p.plateCornerRadius];
    // A probe the chamfer's own size in the edge, its inner corner on the chamfer's facet:
    // empty where the edge is chamfered, the whole probe where it is square.
    const front = (x0: number, x1: number, z: number) => boxBetween(x0, 0, z, x1, half, z + half);
    const side = (y0: number, y1: number, z: number) => boxBetween(0, y0, z, half, y1, z + half);
    const mid = b.frame.placements.find((pl) => pl.kind === 'edge' && pl.x < W / 2)!.y;
    for (const [name, plate, square] of [
      ['bottom', b.bottomPlate(), [t - half]],
      ['middle', b.middlePlate(), [0, t - half]],
      ['top', b.topPlate(), [0]],
    ] as const) {
      for (const z of [0, t - half]) {
        const at = `the ${name} plate's ${z === 0 ? 'underside' : 'top'}`;
        const full = (square as readonly number[]).includes(z);
        // Under a corner post, past the plate's round, and under a mid-span post.
        near(shared(plate, front(r, s, z)), full ? (s - r) * half * half : 0);
        near(shared(plate, side(mid - s / 2, mid + s / 2, z)), full ? s * half * half : 0);
        empty(shared(plate, front(s, W - s, z)), `the edge between the posts on ${at}`);
      }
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

  test("the BMS's bolts go down through its brackets, beside its case, and the middle plate", () => {
    const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
    for (const h of b.bmsBoltHoles) {
      // An M3 bolt down through the bracket and the plate, and room over the bracket for its head.
      const bolt = cylinder(1.5, t + 10, { at: [h.at[0], h.at[1], b.midZ - 1] });
      const head = cylinder(2.75, g.bmsThickness - 3, { at: [h.at[0], h.at[1], b.bmsFloorZ + 3] });
      empty(shared(bolt, middle), `the BMS bolt at ${h.at} into the middle plate`);
      empty(shared(bolt, bms), `the BMS bolt at ${h.at} into the BMS`);
      empty(shared(head, bms), `the BMS bolt's head at ${h.at} into the BMS`);
    }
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

  test("the B+ comes up in line with the SB175's +, the B- goes down in line with the BMS's B- cable, both at -x, so no cable crosses", () => {
    // The SB175's + is at -x (tests/sb175.test.ts), and so is the BMS's B- (tests/bms.test.ts).
    const [bPlus, bMinus] = b.bmsCableHoles;
    near(bPlus!.at[0], b.sb175CableHoles[0]!.at[0]);
    near(bMinus!.at[0], W / 2 - g.bmsCableXOff);
    assert.ok(bPlus!.at[0] < W / 2 && bMinus!.at[0] < W / 2, 'a power hole is not on the SB175\'s + side');
    for (const h of [bPlus!, bMinus!]) assert.ok(h.at[1] < b.bmsRect[1], `the power hole at ${h.at} is not past the BMS's connector end`);
    // The B- cable comes out over its hole, and the P- clear of both.
    const over = (x: number) => cylinder(g.bmsPowerHoleD / 2, g.bmsThickness, { at: [x, bMinus!.at[1], b.bmsFloorZ] });
    assert.ok(shared(over(bMinus!.at[0]), b.theBms()) > EMPTY, 'the B- cable does not come out over its hole');
    empty(shared(over(W / 2 + g.bmsCableXOff), compound(b.bmsCableHoles.map((h) => cylinder(h.d / 2, 1, { at: [h.at[0], h.at[1], 0] })))), 'a hole under the P- cable');
  });

  test("the balance hole is past the BMS's far end, in line with its balance socket", () => {
    const balance = b.bmsCableHoles[2]!;
    near(balance.at[0], W / 2 - g.bmsBalanceSocketXOff);
    near(balance.at[1], b.bmsRect[3] + g.bmsBalanceHoleSetback);
  });

  test('every hole in the middle plate goes right through it', () => {
    const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
    for (const h of [...b.bmsBoltHoles, ...b.bmsCableHoles]) {
      const plug = cylinder(h.d / 2 - 0.01, t + 2, { at: [h.at[0], h.at[1], b.midZ - 1] });
      empty(shared(plug, middle), `the hole at ${h.at}`);
    }
  });

  test('the SB175 stands on the top plate behind its nose, its mating face flush with the top of the edge chamfer', () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    const sb175 = b.theSb175();
    empty(shared(sb175, top), 'the SB175 into the top plate');
    const box = getBounds(sb175);
    near(box.zMin, b.boxHeight);
    near(box.yMin, p.plateEdgeChamfer);
    near(box.yMax, p.plateEdgeChamfer + g.sb175BodyLen);
    near((box.xMin + box.xMax) / 2, W / 2);
    // It bears on the plate behind its nose.
    const [x0, y0, x1, y1] = b.sb175BodyRect;
    assert.ok(shared(sb175, boxBetween(x0, y0, b.boxHeight, x1, y1, b.boxHeight + 0.5)) > EMPTY, 'the SB175 off the plate');
  });

  test("the SB175's bolts go through it and the top plate, each nut clear of a cable lying on the BMS", () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    near(b.sb175Holes[0]!.at[1], b.sb175Rect[3] - g.sb175RearOffset);
    assert.ok(b.sb175Holes[0]!.at[1] > b.bmsRect[1], 'the rear SB175 bolt is not over the BMS');
    // A cable's thickness over the whole of the BMS's top.
    const bmsTop = b.bmsFloorZ + g.bmsThickness;
    const cables = boxBetween(b.bmsRect[0], b.bmsRect[1], bmsTop, b.bmsRect[2], b.bmsRect[3], bmsTop + g.sb175CableD);
    for (const h of b.sb175Holes) {
      const plug = cylinder(h.d / 2 - 0.01, t + g.sb175BodyH + 2, { at: [h.at[0], h.at[1], b.topZ - 1] });
      empty(shared(plug, top), `the SB175 hole at ${h.at} in the top plate`);
      empty(shared(plug, b.theSb175()), `the SB175 hole at ${h.at} in its housing`);
      // An M6 nut, round its corners, on its washer under the top plate, two threads past it.
      const nut = cylinder(5.6, b.sb175NutDrop, { at: [h.at[0], h.at[1], b.topZ - b.sb175NutDrop] });
      empty(shared(nut, cables), `the SB175 nut at ${h.at} onto a cable over the BMS`);
    }
  });

  test("each SB175 cable drops through a hole of its own, in line with its contact, with room to turn onto the BMS", () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    b.sb175CableHoles.forEach((h, i) => near(h.at[0] - W / 2, sb175LobeX(b.sb175Spec, i === 0 ? -1 : 1)));
    // The cable, from its contact down through the plate to where its bend lies on the BMS.
    const drop = g.sb175CableBendR + g.sb175CableD / 2;
    for (const h of b.sb175CableHoles) {
      near(h.at[1], b.sb175Rect[3] + g.sb175CableHoleSetback);
      const cable = cylinder(g.sb175CableD / 2, b.boxHeight + g.sb175BodyH / 2 - (b.topZ - drop), { at: [h.at[0], h.at[1], b.topZ - drop] });
      empty(shared(cable, top), `the SB175 cable at ${h.at} into the top plate`);
      empty(shared(cable, b.theBms()), `the SB175 cable at ${h.at} into the BMS`);
      empty(shared(cable, b.theSb175()), `the SB175 cable at ${h.at} into its housing`);
    }
  });
});

describe('the panels', () => {
  /** Whether two shapes' bounds overlap: only then can they share any volume. */
  const meet = (u: Shape3D, w: Shape3D) => {
    const [a, c] = [getBounds(u), getBounds(w)];
    return a.xMin < c.xMax && c.xMin < a.xMax && a.yMin < c.yMax && c.yMin < a.yMax && a.zMin < c.zMax && c.zMin < a.zMax;
  };

  test('each seats in its grooves, a lip down each end, clear of every post and plate', () => {
    for (const bay of [0, 1] as const) for (const bp of b.bayPanels(bay)) assert.equal(bp.lips?.length, 2);
    for (const panel of panels) {
      for (const part of [...posts, ...plates]) {
        if (meet(panel.shape, part.shape)) empty(shared(panel.shape, part.shape), `${panel.name} into ${part.name}`);
      }
    }
  });

  test('each is held by both its posts: pulled away from either, a lip meets its shoulder; a plain panel slides free', () => {
    const c = p.panelGrooveClearance;
    for (const [box, locked] of [
      [b, true],
      [design({}, { panelLip: false }), false],
    ] as const) {
      const boxPosts = box.frameAssembly().filter((part) => part.kind === 'post');
      for (const bay of [0, 1] as const) {
        box.panels(bay).forEach((panel, i) => {
          const { centre, alongX } = box.bayPanels(bay)[i]!.tongue;
          const held = boxPosts.filter((post) => meet(post.shape, panel.shape));
          assert.equal(held.length, 2, `${panel.name} stands between two posts`);
          for (const post of held) {
            const pb = getBounds(post.shape);
            const away = alongX ? Math.sign(centre[0] - (pb.xMin + pb.xMax) / 2) : Math.sign(centre[1] - (pb.yMin + pb.yMax) / 2);
            const pulled = (d: number) => shared(translate(panel.shape, alongX ? [away * d, 0, 0] : [0, away * d, 0]), post.shape);
            const what = `${panel.name} pulled away from ${post.name}`;
            empty(pulled(c / 2), `${what} inside its clearance`);
            if (locked) assert.ok(pulled(1) > EMPTY, `${what} past its shoulder`);
            else empty(pulled(1), `${what}, a plain panel`);
          }
        });
      }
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
  ['a pocket into the corner posts', { postPackGap: 0.4 }, /the pack pocket reaches a post or the plate edge/],
  ['a pocket out through the plate end', { packMarginLow: 0, packPocketClearance: 1, postPackGap: 1 }, /the pack pocket reaches a post or the plate edge/],
  ['nuts nearer the posts than postNutGap', { postNutGap: 3 }, /a rod's nut or washer comes within postNutGap of the posts/],
  ['washers nearer the posts than postNutGap', { rodWasherD: 16, rodNutWall: 4, postNutGap: 3 }, /a rod's nut or washer comes within postNutGap of the posts/],
  ['rods nearer the posts than postRodGap', { postRodGap: 6 }, /a rod comes within postRodGap of the posts/],
  ['a pocket into the end grooves', { packMarginLow: 3 }, /the pack pocket reaches a panel groove/],
  ['grooves meeting through the middle plate', {}, /panel grooves on both faces of the middle plate/, { panelGrooveDepth: 8 }],
  ['a BMS taller than its bay', { bmsThickness: 66 }, /the BMS is thicker than its bay is tall/],
  ['a BMS into the mid-span posts', { bmsWidth: 210 }, /the BMS runs into the posts/],
  ['BMS cable bends into the corner posts', { bmsClearanceLength: 300 }, /cable bends do not fit between the corner posts/],
  ['BMS cable bends shorter than its body', { bmsClearanceLength: 200 }, /cable bends do not fit between the corner posts/],
  ['a BMS case wider than its boots', { bmsBodyWidth: 160 }, /the BMS's case does not fit its terminal boots and brackets/],
  ['a BMS case shorter than its boots', { bmsBodyLength: 90 }, /the BMS's case does not fit its terminal boots and brackets/],
  ['BMS brackets out past its boots', { bmsHoleSpacingW: 148 }, /mounting pattern runs under its case or off its brackets/],
  ['BMS mounting holes under its case', { bmsHoleSpacingW: 98 }, /mounting pattern runs under its case or off its brackets/],
  ['a BMS mounting pattern off its far end', { bmsHoleSpacingL: 215 }, /mounting pattern runs under its case or off its brackets/],
  ['BMS cables into its case', { bmsCableXOff: 55 }, /B- and P- cables run into its case or out past its terminal boots/],
  ['BMS cables out past its boots', { bmsCableD: 18 }, /B- and P- cables run into its case or out past its terminal boots/],
  ['a BMS balance socket off its far end', { bmsBalanceSocketXOff: 46 }, /balance socket runs off its far end/],
  ['BMS power holes narrower than its cables', { bmsPowerHoleD: 14 }, /the BMS's power holes are narrower than its cables/],
  ['BMS mounting holes outside the pocket', { bmsWidth: 190, bmsHoleSpacingW: 175 }, /mounting holes fall outside the pack pocket/],
  ['a BMS cable hole outside the pocket', { bmsPowerHoleSetback: 50 }, /a BMS cable hole falls outside the pack pocket/],
  ['a BMS cable hole over an end plate', { bmsPowerHoleSetback: 30 }, /a hole in the middle plate opens onto an end plate/],
  ['a BMS cable hole under its body', { bmsBalanceHoleSetback: 5 }, /a BMS cable hole opens under the BMS body/],
  ['two BMS cable holes running together', { bmsBodyWidth: 60, bmsCableXOff: 38, bmsBalanceSocketXOff: 20 }, /two holes in the middle plate run into each other/],
  ['an SB175 nose longer than its housing', { sb175NoseLen: 80 }, /the SB175's nose does not fit its housing/],
  ['an SB175 nose taller than its housing', { sb175NoseH: 26 }, /the SB175's nose does not fit its housing/],
  ['an SB175 too narrow for its lobes', { sb175BodyW: 25 }, /the SB175's housing is too small for its web and its two lobes/],
  ['SB175 holes into its nose', { sb175RearOffset: 50 }, /the SB175's mounting holes run off its web or into its nose/],
  ['SB175 holes off its rear', { sb175RearOffset: 2 }, /the SB175's mounting holes run off its web or into its nose/],
  ['an SB175 hole wider than its nut', { sb175HoleD: 11 }, /the SB175's mounting holes run off its web or into its nose/],
  ['an SB175 off the top plate', { sb175EdgeMargin: -26 }, /the SB175 runs off the top plate or over a column/],
  ['an SB175 over a column', { sb175BodyW: 220 }, /the SB175 runs off the top plate or over a column/],
  ['SB175 nuts onto the cables over the BMS', { bmsBayHeight: 55 }, /the SB175's mounting bolts land on the BMS below, with no room for a nut/],
  ['SB175 cable holes under its housing', { sb175CableHoleSetback: 5 }, /the SB175's cable holes run off the top plate, under its housing/],
  ['SB175 cable holes off the plate', { sb175CableHoleSetback: 280 }, /the SB175's cable holes run off the top plate/],
  ['SB175 cable holes running together', { sb175CableHoleD: 36 }, /the SB175's cable holes run off the top plate/],
  ['SB175 cable holes narrower than its cables', { sb175CableHoleD: 15 }, /the SB175's cable holes are narrower than its cables/],
  ['SB175 cables with no room to turn onto the BMS', { bmsBayHeight: 60 }, /the SB175's cables have no room to turn onto the BMS/],
  ['SB175 cables bent too gently for the bay', { sb175CableBendR: 30 }, /the SB175's cables have no room to turn onto the BMS/],
  ['a joiner longer than the BMS bay', { joinerLength: 70 }, /joinerLength must be positive and fit in the shorter bay/],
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
