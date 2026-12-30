/**
 * The battery box's own cases:
 *
 *   - the frame clears what it holds: both bays' posts and panels clear the pack and the
 *     BMS, and the plates' pockets and holes clear them too; each rod clears the posts by
 *     `postRodGap` and its nuts, washers and disc springs by `postNutGap`, the pack pushed
 *     either way;
 *   - the pack is captive: it stands on the bottom pocket's floor, its pads on the middle
 *     pocket's ceiling; it is `packPocketClearance` off each pocket wall, each end plate off
 *     the step to the channel, and the cassettes off the channel's sides, probed from both sides;
 *   - either end plates: a pack of aluminium ones, flat or machined, seats in the printed
 *     pack's box as it does, on the same rods;
 *   - the columns: a bolt of the nominal diameter runs clean up every one, and every post's
 *     ends seat in rebates in the plates, but for the BMS bay's posts' feet, on the middle
 *     plate's top face: each on its whole section out to the plate's edge, held by the fit,
 *     the edge chamfer kept between the posts and on the outer faces, probed from both sides;
 *   - the plates, as they print: the middle and the top ones turned over, their rebates up, so
 *     that all that faces down off the bed is the middle plate's panel grooves' narrow roofs,
 *     and the outer plates' counterbores', stepped in over bridging layers, the bolts' heads
 *     flush under them;
 *     each column's two bolts are as long as the bill of materials has them, their tips apart
 *     and each a nut's thickness into the joiner between them; the joiner passes the whole
 *     column, up the posts' hex cuts and through the middle plate's hex hole; and none of it
 *     cuts a plate or a post, fitted or exploded, the joiner riding with what it lands in;
 *   - the joiners' covers: a narrower joiner turns in the channel bare; in its cover neither can,
 *     the cover `joinerCoverClearance` off the channel and `joinerCoverFit` off the joiner, probed from
 *     both sides; its cap stops it on the joiner's top end and passes the bolt; it slides the whole
 *     column, stops under the top plate, and prints on its cap without supports;
 *   - the BMS bolts down and the SB175 hangs under the top plate clear of what is round them,
 *     each of the BMS's bolts' heads on its bracket and its nut in a hex pocket it cannot turn in;
 *     each of the SB175's bolts' heads under the top plate's face in its counterbore, and its nut
 *     bearing on its housing as the bolt draws it up, all of them clear of the BMS; the SB175's nose
 *     out through its notch in the BMS bay's end panel; and the BMS's cables drop clear of the
 *     pack, each through a hole where its route takes it;
 *   - the heavy cables: the pack's two ends on the BMS's P- side, each cell's terminals taken
 *     once; each lead as long as it is, the B- a little shorter; each bent no tighter than it
 *     may, its lug's palm flat on what it is bolted to, its hole over the stud or the bolt; and
 *     each, as a solid, clear of the plates, the posts and panels, the pack, its busbars, the fuse
 *     and its holder, the BMS, its bolts' nuts, the SB175 and the others, but where two lugs are
 *     bolted together;
 *   - the panels lock into their posts: each seats clear of every post and plate, and pulled
 *     away from either of its posts along its length, a lip meets that post's shoulder, where
 *     a plain panel slides free;
 *   - the hand grabs: one in the middle of each of the BMS bay's side panels, its pocket the
 *     size it is set, probed from inside it; its floor, its roof and its ceiling's edge at 45°,
 *     floor and roof meeting at a ridge, so nothing bridges; only its cup's ridge past the
 *     posts, clear of the BMS, the SB175, the Bluetooth adapter and the cables; and its ribs
 *     bearing on the top plate as the panel's top edge does on its groove's floor;
 *   - the Bluetooth adapter: in its cup on the BMS bay's far end panel, clear of the panel and
 *     its cap; pushed out, on the panel round the window, and in, on the cap, at once, and
 *     sideways on the cup's thread or the slot's walls past its fit; its button under the
 *     window; dropped into its cup from the bay, its plug down the slot, which is open past the
 *     plug's end; the cup's thread whole turns, its crest, root and lead-in probed; the cap's
 *     thread clear of the cup's by its clearance across and along, rising a pitch a turn as it
 *     is turned out, and caught by the cup's pulled straight out or turned the other way; the
 *     panel and the cap printing without supports, the threads' flanks and the chamfers, all
 *     that faces down in them, probed at 45°; and the adapter and its cap clear of all else;
 *   - each printed part is its closed form: exactly, or a threaded one to its spline's tolerance;
 *   - every box check passes as built, and catches the change it is there for, with its
 *     own message;
 *   - the box is sized from the pack, for its longest stack: a shorter one leaves it as it is,
 *     the shims taking up the rest;
 *   - the bill of materials counts and measures what is modelled.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { compound, cylinder, getBounds, intersect, rotate, translate, unwrap, type Shape3D } from 'brepjs';
import { boxBetween, DesignError, fuseSolids, isoNut, isoScrew } from 'rigframe';

import { batteryBox, design, type BatteryBoxParams, type BatteryBoxPart, type FrameParams, type Hole } from '../src/battery-box.js';
import { btAdapter, btCap } from '../src/bluetooth.js';
import { bmsBootEnds, bmsCableLength, bmsCableZ } from '../src/bms.js';
import { cableLength, legSpare, lugNeck } from '../src/cables.js';
import { hexPrism } from '../src/column.js';
import { printables } from '../src/parts.js';
import { clearHole, isoWasher } from '../src/pack.js';
import { sb175LobeX } from '../src/sb175.js';
import { stepArea, volumes } from '../src/volumes.js';
import { shared, vol } from './metrics.js';
import { overhangs } from './print.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
const all = (shapes: readonly Shape3D[]) => compound([...shapes]);
/** A plug in a hole, `h` tall from `z`, `less` in from its edge: a slot's is its two round ends and the run between. */
const plug = (hole: Hole, z: number, h: number, less = 0): Shape3D => {
  const r = hole.d / 2 - less;
  const run = ((hole.len ?? hole.d) - hole.d) / 2;
  const end = (dy: number) => cylinder(r, h, { at: [hole.at[0], hole.at[1] + dy, z] });
  if (run === 0) return end(0);
  return fuseSolids([end(-run), end(run), boxBetween(hole.at[0] - r, hole.at[1] - run, z, hole.at[0] + r, hole.at[1] + run, z + h)]);
};
/** Whether two shapes' bounds overlap: only then can they share any volume. */
const meet = (u: Shape3D, w: Shape3D) => {
  const [a, c] = [getBounds(u), getBounds(w)];
  return a.xMin < c.xMax && c.xMin < a.xMax && a.yMin < c.yMax && c.yMin < a.yMax && a.zMin < c.zMax && c.zMin < a.zMax;
};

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

  test('the plates’ pockets take the pack, ribs, cassettes, pads and all, and the BMS', () => {
    for (const plate of plates) {
      empty(shared(plate.shape, packShape), `${plate.name} into the pack`);
      empty(shared(plate.shape, bms), `${plate.name} into the BMS`);
    }
  });

  test('each rod clears the posts by postRodGap, its nuts, washers and disc springs by postNutGap, the pack pushed against either pocket wall, probed from both sides', () => {
    const c = g.packPocketClearance;
    // The rod rodInset in from the end plate's side edge; nearest of what is on it, the widest of
    // a nut's corner turned to the posts, its washer and its disc springs.
    const rodGap = g.postPackGap + b.pack.rodInset - c - g.rodDiameter / 2;
    const nutGap = rodGap + g.rodDiameter / 2 - Math.max(b.pack.rodNutR, g.rodWasherD / 2, g.rodDiscD / 2);
    assert.ok(nutGap >= g.postNutGap, `the nuts, washers or disc springs ${nutGap} mm off the posts`);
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
        ['nuts, washers and disc springs', fasteners, nutGap],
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
  const moved = (v: readonly [number, number, number]) => translate(packShape, [...v]);
  const by = (v: readonly [number, number, number], k: number) => [v[0] * k, v[1] * k, v[2] * k] as const;

  test('standing on the bottom pocket’s floor, its pads, packPocketPadT thick, on the middle pocket’s ceiling', () => {
    assert.ok(shared(moved([0, 0, -0.05]), bottom) > EMPTY, 'the pack dropped clears the bottom pocket’s floor');
    assert.ok(shared(moved([0, 0, 0.05]), middle) > EMPTY, 'the pack lifted clears the middle pocket’s ceiling');
    for (const part of seated.filter((q) => q.kind === 'pad')) {
      const q = getBounds(part.shape);
      near(q.zMax - q.zMin, g.packPocketPadT, 1e-5);
    }
    // Were its pads crushed flat, the end plates' ribs would stop it packPocketClearance up.
    const bare = all(seated.filter((part) => part.kind !== 'pad').map((part) => part.shape));
    const lifted = (k: number) => shared(translate(bare, [0, 0, k]), middle);
    empty(lifted(c - 0.05), 'the pack without its pads lifted short of packPocketClearance');
    assert.ok(lifted(c + 0.05) > EMPTY, 'the pack without its pads lifted past packPocketClearance clears the middle plate');
  });

  test('packPocketClearance off each pocket wall, the end plates’ top bands as thick in the middle plate as an aluminium end plate’s cap', () => {
    for (const [which, plate] of [
      ['bottom', bottom],
      ['middle', middle],
    ] as const) {
      for (const v of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
      ] as const) {
        empty(shared(moved(by(v, c - 0.05)), plate), `the pack slid ${v} short of the ${which} pocket's wall`);
        assert.ok(shared(moved(by(v, c + 0.05)), plate) > EMPTY, `the pack slid ${v} past the ${which} pocket's wall clears it`);
      }
    }
  });

  test('each end plate held in its slot by the step to the channel, packPocketClearance off it in the bottom plate, epCapThickness more in the middle', () => {
    // Slid along the stack towards the cells, each end plate meets the step in both plates.
    for (const [name, sign] of [
      ['end-plate-0', 1],
      ['end-plate-1', -1],
    ] as const) {
      const plate = seated.find((part) => part.name === name)!.shape;
      const slid = (k: number) => translate(plate, [0, sign * k, 0]);
      for (const [which, shape, gap] of [
        ['bottom', bottom, c],
        ['middle', middle, c + g.epCapThickness],
      ] as const) {
        empty(shared(slid(gap - 0.05), shape), `${name} slid short of the step into the ${which} plate`);
        assert.ok(shared(slid(gap + 0.05), shape) > EMPTY, `${name} slid past the ${which} plate's step clears it`);
      }
    }
  });

  test('the cassettes in a channel only as wide as they are, packPocketClearance off each side, in either plate', () => {
    const cassettes = all(seated.filter((part) => part.name.startsWith('cassette-')).map((part) => part.shape));
    for (const [which, plate] of [
      ['bottom', bottom],
      ['middle', middle],
    ] as const) {
      for (const side of [1, -1]) {
        const slid = (k: number) => shared(translate(cassettes, [side * k, 0, 0]), plate);
        empty(slid(c - 0.05), `the cassettes slid ${side} short of the ${which} channel's side`);
        assert.ok(slid(c + 0.05) > EMPTY, `the cassettes slid ${side} past the ${which} channel's side clear it`);
      }
    }
  });

  test('its pockets leave each plate a full plate less the pocket', () => {
    near(b.packAt[2], t - g.packPocketDepth);
    near(b.packAt[2] + b.pack.top + g.packPocketPadT, b.midZ + g.packPocketDepth);
  });
});

describe('either end plates', () => {
  const bottom = plates.find((part) => part.name === 'bottom-plate')!.shape;
  const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
  const c = g.packPocketClearance;
  const variants = [
    ['flat aluminium', design({ epAluminium: true })],
    ['machined aluminium', design({ epAluminium: true, epAluminiumThickness: 12 })],
  ] as const;

  test('make the same box, its pockets, the pack where it is and its rods, as the printed ones', () => {
    for (const [what, v] of variants) {
      for (const k of ['boxWidth', 'boxDepth', 'boxHeight'] as const) near(v.frame.params[k]!, p[k]!);
      for (const [q, r] of [
        [v.channelRect, b.channelRect],
        [v.bottomPocket.channel, b.bottomPocket.channel],
        ...v.slotRects.map((rect, i) => [rect, b.slotRects[i]!] as const),
        ...v.bottomPocket.slots.map((rect, i) => [rect, b.bottomPocket.slots[i]!] as const),
        [v.packAt, b.packAt],
      ]) {
        q.forEach((x, i) => near(x, r[i]!));
      }
      near(v.pack.rodLen, b.pack.rodLen);
      v.pack.rodCentres.forEach(([x, z], i) => {
        near(x, b.pack.rodCentres[i]![0]);
        near(z, b.pack.rodCentres[i]![1]);
      });
      assert.equal(v.bom().find((row) => row.part === 'rod')!.length, b.bom().find((row) => row.part === 'rod')!.length, what);
    }
  });

  test('seat in the printed pack’s box clear of all of it, on the floor, its pads on the ceiling, the caps packPocketClearance off the middle plate’s slots', () => {
    for (const [what, v] of variants) {
      const parts = v.seatedPack();
      const pack = all(parts.map((part) => part.shape));
      for (const part of [...plates, ...posts, ...panels]) empty(shared(part.shape, pack), `${part.name} into the ${what} pack`);
      assert.ok(shared(translate(pack, [0, 0, -0.05]), bottom) > EMPTY, `the ${what} pack dropped clears the bottom pocket's floor`);
      assert.ok(shared(translate(pack, [0, 0, 0.05]), middle) > EMPTY, `the ${what} pack lifted clears the middle pocket's ceiling`);
      for (const side of [1, -1]) {
        for (const [which, plate] of [
          ['bottom', bottom],
          ['middle', middle],
        ] as const) {
          const slid = (k: number) => shared(translate(pack, [0, side * k, 0]), plate);
          empty(slid(c - 0.05), `the ${what} pack slid ${side} short of the ${which} pocket's walls`);
          assert.ok(slid(c + 0.05) > EMPTY, `the ${what} pack slid ${side} past the ${which} pocket's walls clears them`);
        }
      }
    }
  });
});

describe('the columns', () => {
  test('a bolt of the nominal diameter runs clean up every column, every plate and post', () => {
    const rods = all(
      b.frame.fastenerCenters.map(([x, y]) => cylinder(p.boltDiameter / 2, b.boxHeight + 2, { at: [x, y, -1] })),
    );
    for (const part of frameParts) empty(shared(part.shape, rods), `a column bolt into ${part.name}`);
  });

  test('every post reaches from one plate into the next, fouling neither: its ends postRebateDepth into them, but the BMS bay’s posts’ feet, which stand on the middle plate', () => {
    const rd = p.postRebateDepth;
    for (const post of posts) {
      for (const plate of plates) empty(shared(post.shape, plate.shape), `${post.name} into ${plate.name}`);
      const z = getBounds(post.shape);
      const [z0, z1] = post.name.startsWith('post-0-') ? [t - rd, b.midZ + rd] : [b.bmsFloorZ, b.topZ + rd];
      near(z.zMin, z0);
      near(z.zMax, z1);
    }
    for (const bay of [0, 1] as const) for (const kind of ['corner', 'edge'] as const) near(b.postLength(kind, bay), b.bayHeights[bay] + (bay === 0 ? 2 : 1) * rd);
  });

  test('every post seats on the plates over its whole section, at both its ends, out to the plates’ edges', () => {
    const [bottom, middle, top] = plates.map((part) => part.shape);
    for (const post of posts) {
      const low = post.name.startsWith('post-0-');
      const q = getBounds(post.shape);
      const section = vol(post.shape) / (q.zMax - q.zMin);
      // Pressed on into a plate by a hair, it meets all of its section: no groove, hole or chamfer under it but its own.
      const hair = 0.05;
      near(shared(translate(post.shape, [0, 0, -hair]), low ? bottom! : middle!) / hair, section, 1e-4);
      near(shared(translate(post.shape, [0, 0, hair]), low ? middle! : top!) / hair, section, 1e-4);
    }
  });

  test('each rebate holds its post by postRebateClearance, in from the plates’ edges and along them, probed from both sides', () => {
    const fit = p.postRebateClearance;
    b.frame.placements.forEach((pl, i) => {
      // Its outer faces are flush with the plates' edges, where its rebate is open.
      const inX = Math.sign(W / 2 - pl.x);
      const ways = pl.kind === 'corner' ? [[inX, 0], [0, Math.sign(D / 2 - pl.y)]] : [[inX, 0], [0, 1], [0, -1]];
      for (const bay of [0, 1] as const) {
        const post = posts.find((q) => q.name === `post-${bay}-${i}`)!;
        // The plates it is rebated in: the BMS bay's posts' feet stand on the middle plate's face.
        for (const plate of bay === 0 ? plates.slice(0, 2) : plates.slice(2)) {
          for (const [dx, dy] of ways) {
            const slid = (k: number) => shared(translate(post.shape, [dx! * k, dy! * k, 0]), plate.shape);
            empty(slid(fit - 0.02), `${post.name} slid ${dx}, ${dy} in ${plate.name}`);
            assert.ok(slid(fit + 0.02) > EMPTY, `${post.name} slid ${dx}, ${dy} is not held by ${plate.name}`);
          }
        }
      }
    });
  });

  test('the middle plate is not rebated on top, where it prints on the bed', () => {
    const middle = plates[1]!.shape;
    const [s, h] = [p.postSize, p.postRebateDepth];
    for (const pl of b.frame.placements) {
      // A corner of each post's foot, clear of its grooves, its bore and its round: whole plate under it.
      const [dx, dy] = [Math.sign(W / 2 - pl.x), pl.kind === 'corner' ? Math.sign(D / 2 - pl.y) : 1];
      const [x, y] = [pl.x + dx * (s / 2 - 1.5), pl.kind === 'corner' ? pl.y - dy * 2 : pl.y];
      const probe = cylinder(1, h, { at: [x, y, b.bmsFloorZ - h] });
      near(shared(probe, middle), vol(probe));
    }
  });

  test('the plates’ edge is square under every post: the chamfer left off under its foot, or its rebate as deep; kept between the posts and on the outer faces', () => {
    const half = p.plateEdgeChamfer / 2;
    const rd = p.postRebateDepth;
    const [s, r] = [p.postSize, p.plateCornerRadius];
    // A probe the chamfer's own size in the edge, its inner corner on the chamfer's facet:
    // empty where the edge is chamfered or rebated, the whole probe where it is square.
    const front = (x0: number, x1: number, z: number) => boxBetween(x0, 0, z, x1, half, z + half);
    const side = (y0: number, y1: number, z: number) => boxBetween(0, y0, z, half, y1, z + half);
    const mid = b.frame.placements.find((pl) => pl.kind === 'edge' && pl.x < W / 2)!.y;
    // Each plate as it sits, at z = 0: where its edge is square under a post, and where not.
    for (const [i, square, cut] of [
      [0, [t - rd - half], [0, t - half]],
      [1, [rd, t - half], [0]],
      [2, [rd], [0, t - half]],
    ] as const) {
      const { name, shape } = plates[i]!;
      const plate = translate(shape, [0, 0, -[0, b.midZ, b.topZ][i]!]);
      for (const z of [...square, ...cut]) {
        const full = (square as readonly number[]).includes(z);
        // Under a corner post, past the plate's round, and under a mid-span post.
        near(shared(plate, front(r, s, z)), full ? (s - r) * half * half : 0);
        near(shared(plate, side(mid - s / 2, mid + s / 2, z)), full ? s * half * half : 0);
      }
      for (const z of [0, t - half]) empty(shared(plate, front(s + 1, W - s - 1, z)), `the edge between the posts on ${name} at ${z}`);
    }
  });

  test('rebates only the ends postRebate says, the BMS bay’s posts’ feet never', () => {
    const rd = p.postRebateDepth;
    for (const [postRebate, pack, bms] of [['none', 0, 0], ['bottom', 1, 0], ['top', 1, 1], ['both', 2, 1]] as const) {
      const box = design({}, { postRebate });
      for (const kind of ['corner', 'edge'] as const) {
        near(box.postLength(kind, 0), box.packBayHeight + pack * rd);
        near(box.postLength(kind, 1), g.bmsBayHeight + bms * rd);
      }
      near(box.boxHeight, b.boxHeight);
    }
  });

  test('the box is the pack bay, the middle plate, the BMS bay and two more plates', () => {
    near(b.boxHeight, 3 * t + b.packBayHeight + g.bmsBayHeight);
    near(getBounds(all(frameParts.map((part) => part.shape))).zMax, b.boxHeight);
  });
});

describe('the column hardware', () => {
  const nCol = b.frame.fastenerCenters.length;
  const L = g.joinerLength;
  const k = isoScrew(p.boltDiameter).headHeight;
  const thread = isoNut(p.boltDiameter).thickness;
  const length = (part: string) => b.bom().find((row) => row.part === part)!.length!;
  /** Each column's pieces in `box`, spread `gap`: bottom bolt, joiner, top bolt, each's bounds. */
  const columnsAt = (gap: number, box = b) => {
    const hw = box.columnHardware(gap);
    const z = (name: string) => getBounds(hw.find((part) => part.name === name)!.shape);
    return Array.from({ length: nCol }, (_, i) => ['column-bolt', 'joiner', 'bms-column-bolt'].map((name) => z(`${name}-${i}`)));
  };
  /** The frame, spread `gap`, against `pieces`: nothing shared. */
  const clear = (gap: number, pieces = b.columnHardware(gap)) => {
    const frame = b.frameAssembly(gap);
    for (const piece of pieces) {
      for (const part of frame) if (meet(piece.shape, part.shape)) empty(shared(piece.shape, part.shape), `${piece.name} into ${part.name}, ${gap} mm apart`);
    }
  };
  /** How many gaps the stack spreads what is at `z` on the column: the pack bay's posts one, the middle plate two, the BMS bay's posts three. */
  const levelAt = (z: number, box = b) => (z < box.midZ ? 1 : z < box.bmsFloorZ ? 2 : 3);

  test('each column has a bolt up from the bottom plate, a bolt down from the top plate and a joiner, each as long as the bill of materials has it', () => {
    const hw = b.columnHardware();
    assert.equal(hw.length, 3 * nCol);
    assert.ok(hw.every((part) => part.kind === 'fastener'));
    for (const [bolt, nut, top] of columnsAt(0)) {
      near(bolt!.zMax - bolt!.zMin, k + length('column-bolt'));
      near(top!.zMax - top!.zMin, k + length('bms-column-bolt'));
      near(nut!.zMax - nut!.zMin, L);
    }
  });

  test('fitted, each bolt’s head seats in its counterbore, the bolts’ tips apart, each a nut’s thickness into the joiner centred between them', () => {
    for (const [bolt, nut, top] of columnsAt(0)) {
      near(bolt!.zMin, b.headSeat - k);
      near(top!.zMax, b.boxHeight - b.headSeat + k);
      assert.ok(bolt!.zMin >= -1e-9 && top!.zMax <= b.boxHeight + 1e-9, 'a bolt’s head stands out of its plate');
      assert.ok(bolt!.zMax <= top!.zMin, 'the bolts’ tips meet');
      assert.ok(bolt!.zMax - nut!.zMin >= thread && nut!.zMax - top!.zMin >= thread, 'a bolt short of a nut’s thickness into the joiner');
      near(nut!.zMin + nut!.zMax, bolt!.zMax + top!.zMin);
    }
  });

  test('fitted, none of it cuts into a plate or a post: the joiner turned as its column’s hex channel is', () => clear(0));

  test('the joiner passes the whole column, bottom plate to top plate: up the posts’ hex cuts, across each joint and through the middle plate’s hex hole', () => {
    const joiners = b.columnHardware().filter((part) => part.name.startsWith('joiner-'));
    const feet = [t, b.midZ - L / 2, (b.midZ + b.bmsFloorZ - L) / 2, b.bmsFloorZ - L / 2, b.topZ - L];
    clear(
      0,
      feet.flatMap((z) => joiners.map((part) => ({ ...part, name: `${part.name} at ${z}`, shape: translate(part.shape, [0, 0, z - b.joinerZ]) }))),
    );
  });

  test('exploded, each bolt rides home in its plate, its shank on up the column, and the joiner with what its middle lands in', () => {
    const gap = p.explodeGap;
    // As built, the joiner lands in the pack bay's posts; with the bottom plate's bolt longer, in the middle plate.
    const across = design({ columnBoltLength: b.midZ + t / 2 - b.headSeat, bmsColumnBoltLength: b.boxHeight - b.midZ - t / 2 - b.headSeat - 2 });
    for (const [box, level] of [[b, 1], [across, 2]] as const) {
      assert.equal(levelAt(box.joinerZ + L / 2, box), level);
      const [still, spread] = [columnsAt(0, box), columnsAt(gap, box)];
      for (const [i, pieces] of spread.entries()) {
        const moved = pieces.map((q, j) => q.zMin - still[i]![j]!.zMin);
        for (const [j, by] of [0, level * gap, 4 * gap].entries()) near(moved[j]!, by);
      }
    }
    clear(gap);
  });

  describe('with joiners narrower than their channel, in covers', () => {
    const covered = design({ joinerCover: true });
    const [af, cap, fit, slide] = [g.joinerCoveredAf, g.joinerCoverCap, g.joinerCoverFit, g.joinerCoverClearance];
    const named = (name: string, box = covered, gap = 0) => box.columnHardware(gap).filter((part) => new RegExp(`^${name}-\\d+$`).test(part.name));
    const [joiners, covers] = [named('joiner'), named('joiner-cover')];
    /** A mid-span post's column, its channel's flats square to y; and that post. */
    const i = b.columns.findIndex((c) => c.turn === 0);
    const { x, y } = b.columns[i]!;
    const [nut, cover] = [joiners[i]!.shape, covers[i]!.shape];
    const post = posts.find((part) => {
      const q = getBounds(part.shape);
      return q.xMin < x && x < q.xMax && q.yMin < y && y < q.yMax && q.zMin < b.joinerZ && q.zMax > b.joinerZ + L + cap;
    })!.shape;
    /** `shape` turned `a` degrees in the column. */
    const spun = (shape: Shape3D, a: number) => rotate(shape, a, { at: [x, y, 0], axis: [0, 0, 1] });
    const HAIR = 0.01;

    test('each joiner is joinerCoveredAf across the flats, a cover over it, its foot level with the joiner’s and its cap past the joiner’s top end', () => {
      assert.equal(joiners.length, nCol);
      assert.equal(covers.length, nCol);
      assert.equal(covered.columnHardware().length, 4 * nCol);
      assert.equal(named('joiner-cover', b).length, 0);
      near(getBounds(nut).yMax - getBounds(nut).yMin, af);
      for (const [j, q] of covers.entries()) {
        assert.equal(q.kind, 'panel');
        const [own, inner] = [getBounds(q.shape), getBounds(joiners[j]!.shape)];
        near(own.zMin, inner.zMin);
        near(own.zMax, inner.zMax + cap);
      }
    });

    test('the box and its bolts are as they are without', () => {
      near(covered.boxHeight, b.boxHeight);
      near(covered.joinerZ, b.joinerZ);
      for (const part of ['middlePlate', 'post', 'midPost'] as const) near(vol(covered[part]()), vol(b[part]()));
      for (const part of ['column-bolt', 'bms-column-bolt']) assert.equal(covered.bom().find((row) => row.part === part)!.note, b.bom().find((row) => row.part === part)!.note);
    });

    test('bare, the joiner turns in the channel; in its cover, neither turns', () => {
      empty(shared(spun(nut, 30), post), 'the bare joiner, turned, into its post');
      assert.ok(shared(spun(cover, 3), post) > 1e-3, 'the cover turns in its channel');
      assert.ok(shared(spun(nut, 3), cover) > 1e-3, 'the joiner turns in its cover');
    });

    test('the cover is joinerCoverClearance off the channel’s flats and joinerCoverFit off the joiner’s, probed from both sides', () => {
      for (const side of [1, -1]) {
        const push = (shape: Shape3D, by: number) => translate(shape, [0, side * by, 0]);
        empty(shared(push(cover, slide - HAIR), post), 'the cover into its post');
        assert.ok(shared(push(cover, slide + HAIR), post) > 1e-3, 'the cover is looser in its channel than its fit');
        empty(shared(push(nut, fit - HAIR), cover), 'the joiner into its cover');
        assert.ok(shared(push(nut, fit + HAIR), cover) > 1e-3, 'the joiner is looser in its cover than its fit');
      }
    });

    test('its cap stops it on the joiner’s top end, all round the bolt’s hole, and passes the bolt', () => {
      empty(shared(cover, nut), 'the cover into its joiner');
      const face = (Math.sqrt(3) / 2) * af ** 2 - (Math.PI / 4) * b.frame.dims.boltHoleD ** 2;
      near(shared(translate(cover, [0, 0, -cap / 2]), nut), (face * cap) / 2);
      const z = b.joinerZ + L;
      empty(shared(cylinder(b.frame.dims.boltHoleD / 2 - HAIR, cap, { at: [x, y, z] }), cover), 'the cap into the bolt’s hole');
      for (const bolt of [...named('column-bolt', covered), ...named('bms-column-bolt', covered)]) for (const q of covers) if (meet(bolt.shape, q.shape)) empty(shared(bolt.shape, q.shape), `${bolt.name} into ${q.name}`);
    });

    test('fitted, it is clear of the frame, and it passes the whole column as the joiner does', () => {
      const feet = [t, b.midZ - L / 2, (b.midZ + b.bmsFloorZ - L) / 2, b.bmsFloorZ - L / 2, b.topZ - L - cap];
      clear(0, [...joiners, ...covers]);
      clear(
        0,
        feet.flatMap((z) => covers.map((part) => ({ ...part, name: `${part.name} at ${z}`, shape: translate(part.shape, [0, 0, z - covered.joinerZ]) }))),
      );
    });

    test('exploded, it rides with its joiner', () => {
      const gap = p.explodeGap;
      for (const [j, part] of named('joiner-cover', covered, gap).entries()) near(getBounds(part.shape).zMin, getBounds(named('joiner', covered, gap)[j]!.shape).zMin);
      clear(gap, named('joiner-cover', covered, gap));
    });

    test('up under the top plate, its cap stops there and the joiner as far below it, the top plate’s bolt still a nut’s thickness in', () => {
      const lengths = { columnBoltLength: b.topZ - 12.5 - b.headSeat, bmsColumnBoltLength: b.boxHeight - b.topZ + 6 - b.headSeat };
      const [bare, high] = [design(lengths), design({ ...lengths, joinerCover: true })];
      near(bare.joinerZ + L, b.topZ);
      near(high.joinerZ + L + cap, b.topZ);
      const top = getBounds(named('bms-column-bolt', high)[0]!.shape);
      assert.ok(high.joinerZ + L - top.zMin >= thread - 1e-9, 'the top plate’s bolt is short of a nut’s thickness into the joiner');
      // A bolt that reaches a bare joiner there may not reach one under its cap.
      const short = { ...lengths, bmsColumnBoltLength: b.boxHeight - b.topZ + thread + cap / 2 - b.headSeat };
      assert.doesNotThrow(() => design(short));
      assert.throws(() => design({ ...short, joinerCover: true }), /a column bolt stops short of a nut's thickness past its plate/);
    });

    test('it prints on its cap without supports, its cap’s edge chamfered off the bed at 45°', () => {
      const printed = b.joinerCover();
      near(overhangs(printed), 0);
      // At the bed its section is inside the channel by the chamfer as well: a first layer squeezed out has room.
      const channel = b.frame.dims.joinerHexAf;
      const q = getBounds(unwrap(intersect(printed, boxBetween(-1, -1, 0, 20, 20, 0.01))));
      assert.ok(q.yMax - q.yMin < channel - 2 * slide - 0.7, `${q.yMax - q.yMin} across the flats at the bed`);
    });

    test('it is its closed form, whatever it covers', () => {
      for (const overrides of [{}, { joinerCoveredAf: 6.5, joinerLength: 25, joinerCoverCap: 2 }, { joinerCoverFit: 0, joinerCoverClearance: 0.2 }]) {
        const box = design({ joinerCover: true, ...overrides });
        near(vol(box.joinerCover()), volumes(box).joinerCover, 1e-9);
      }
      // Its bore is the joiner's and its fit, right up to its cap.
      empty(shared(translate(hexPrism(af + 2 * fit - HAIR, L, 0), [x, y, b.joinerZ]), cover), 'the cover into its bore');
    });
  });
});

describe('the plates as they print', () => {
  const area = (r: readonly [number, number, number, number]) => (r[2] - r[0]) * (r[3] - r[1]);
  const grooves = b.frame.wallRects.reduce((sum, r) => sum + area(r), 0);
  const [cbore, hole, lh] = [p.counterboreDiameter, b.frame.dims.boltHoleD, p.bridgeLayerHeight];
  const circle = (d: number) => (Math.PI * d * d) / 4;

  test('the middle and the top plates are turned over, their rebates up: the plates in the box, their undersides on top', () => {
    for (const [i, printed, z] of [[1, b.middlePlate(), b.midZ], [2, b.topPlate(), b.topZ]] as const) {
      const sits = translate(plates[i]!.shape, [0, 0, -z]);
      const back = translate(rotate(printed, 180, { axis: [0, 1, 0] }), [W, 0, t]);
      near(shared(back, sits), vol(sits));
      near(vol(printed), vol(sits));
    }
    // A layer in the middle plate's pocket's depth: open at the top, whole under its floor but for the holes.
    const [x0, y0, x1, y1] = b.channelRect;
    const layer = (z: number) => shared(b.middlePlate(), boxBetween(W - x1, y0, z, W - x0, y1, z + 0.1));
    empty(layer(t - 0.2), "the pocket's channel, at the top");
    assert.ok(layer(0.1) > 0.8 * area([x0, y0, x1, y1]) * 0.1, "nothing under the pocket's floor");
  });

  test("nothing in the middle plate faces down off the bed but the panel grooves' roofs, which bridge their width", () => {
    const width = Math.max(...b.frame.wallRects.map((r) => Math.min(r[2] - r[0], r[3] - r[1])));
    assert.ok(width <= 5, `a panel groove ${width} mm wide`);
    const down = overhangs(b.middlePlate());
    assert.ok(Math.abs(down - grooves) < 1, `${down} mm² faces down, the grooves ${grooves}`);
  });

  test("nor in the bottom and the top plates but their counterbores' roofs, each stepped in over bridging layers to its hole", () => {
    assert.ok(p.bridgeLayers >= 2, 'too few bridging layers to reach round a hole');
    // Each counterbore: where, as its plate prints, its diameter, its hole's, and how deep its seat is.
    const columns = b.frame.fastenerCenters.map(([x, y]) => ({ x, y, d: cbore, holeD: hole, seat: b.headSeat }));
    const sb175 = b.sb175Counterbores.map((h, i) => ({ x: h.at[0], y: h.at[1], d: h.d, holeD: b.sb175Holes[i]!.d, seat: g.sb175CounterboreDepth }));
    for (const [name, plate, cbores] of [
      ['bottom', b.bottomPlate(), columns],
      ['top', b.topPlate(), [...columns, ...sb175].map((c) => ({ ...c, x: W - c.x }))],
    ] as const) {
      // From over its edge's chamfer up: that is at 45°, but round the corners its mesh's facets lean a hair past it.
      const down = overhangs(unwrap(intersect(plate, boxBetween(0, 0, p.plateEdgeChamfer, W, D, t))));
      const roofs = cbores.reduce((sum, c) => sum + circle(c.d) - circle(c.holeD), 0);
      assert.ok(Math.abs(down - roofs) < 1, `the ${name} plate: ${down} mm² faces down, the counterbores' roofs ${roofs}`);
      for (const { x, y, d, holeD, seat } of cbores) {
        const layer = (z: number, h: number) => shared(cylinder(d / 2, h, { at: [x, y, z] }), plate);
        // Its full width, up to its seat; then each layer open a little less, down to the hole.
        empty(layer(0, seat), `the ${name} plate's counterbore at ${x}, ${y}`);
        let last = circle(d);
        for (let i = 0; i < p.bridgeLayers; i++) {
          const open = circle(d) - layer(seat + i * lh, lh) / lh;
          near(open, stepArea(i, p.bridgeLayers, d, holeD), 1e-4);
          assert.ok(open < last && open > circle(holeD), `bridging layer ${i} opens ${open} mm²`);
          last = open;
        }
        near(layer(seat + p.bridgeLayers * lh, 1), circle(d) - circle(holeD), 1e-4);
      }
    }
  });

  test('the column bolts’ heads stay flush, and the SB175’s bolts’ where they are, whatever bridges their counterbores', () => {
    for (const [bridgeLayers, bridgeLayerHeight] of [[0, 0.2], [2, 0.2], [3, 0.28]] as const) {
      const box = design({}, { bridgeLayers, bridgeLayerHeight });
      near(box.headSeat, isoScrew(p.boltDiameter).headHeight);
      near(box.sb175HeadSeat, b.sb175HeadSeat);
    }
  });
});

describe('what bolts to the plates', () => {
  test('the BMS lies on the middle plate, inside the BMS bay', () => {
    const z = getBounds(b.theBms());
    near(z.zMin, b.bmsFloorZ);
    assert.ok(z.zMax <= b.topZ, 'the BMS stands into the top plate');
  });

  test("the BMS's bolts go down through its brackets, beside its case, and the middle plate, each head on its bracket", () => {
    const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
    for (const [i, h] of b.bmsBoltHoles.entries()) {
      const bolt = b.bmsHardware().find((part) => part.name === `bms-bolt-${i}`)!.shape;
      empty(shared(bolt, middle), `the BMS bolt at ${h.at} into the middle plate`);
      empty(shared(bolt, b.theBms()), `the BMS bolt at ${h.at} into the BMS`);
      // Drawn down, its head bears on the bracket all round its hole.
      const { headDiameter, headHeight } = isoScrew(3);
      near(shared(translate(bolt, [0, 0, -0.1]), b.theBms()) / 0.1, (Math.PI * (headDiameter ** 2 - h.d ** 2)) / 4, 1e-4);
      // Room over it to put it in from above, beside the case.
      const over = cylinder(headDiameter / 2, g.bmsThickness, { at: [h.at[0], h.at[1], getBounds(bolt).zMax - headHeight + 0.01] });
      empty(shared(over, b.theBms()), `the way in to the BMS bolt at ${h.at} into the BMS`);
    }
  });

  test("each of the BMS's bolts' nuts sits in a hex pocket in the middle plate, which holds it from turning, on what is left of the plate", () => {
    const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
    const ceiling = b.midZ + g.packPocketDepth;
    const roof = ceiling + g.bmsNutPocketDepth;
    const { acrossFlats, thickness } = isoNut(3);
    near(b.bmsNutPocketAf, acrossFlats + p.boltClearance);
    for (const [i, h] of b.bmsBoltHoles.entries()) {
      const axis = { at: [h.at[0], h.at[1], 0] as [number, number, number], axis: [0, 0, 1] as [number, number, number] };
      const nut = b.bmsHardware().find((part) => part.name === `bms-nut-${i}`)!.shape;
      const q = getBounds(nut);
      near(q.zMax, roof);
      assert.ok(q.zMin >= ceiling, `the nut at ${h.at} stands out of its pocket`);
      empty(shared(nut, middle), `the nut at ${h.at} into the middle plate`);
      // Turned a twelfth, its corners are in the pocket's walls, either way.
      for (const turn of [30, -30]) assert.ok(shared(rotate(nut, turn, axis), middle) > 1, `the nut at ${h.at} turns in its pocket`);
      // Drawn up, it bears on the plate all round its hole.
      const hexArea = (af: number) => (Math.sqrt(3) / 2) * af ** 2;
      near(shared(translate(nut, [0, 0, 0.1]), middle) / 0.1, hexArea(acrossFlats) - (Math.PI * h.d ** 2) / 4, 1e-4);
      // The pocket is as wide and as deep as it is set: its flats face ±y.
      const wall = (dy: number) => shared(cylinder(0.04, g.bmsNutPocketDepth - 0.02, { at: [h.at[0], h.at[1] + dy, ceiling + 0.01] }), middle);
      for (const side of [1, -1]) {
        empty(wall(side * (b.bmsNutPocketAf / 2 - 0.05)), `the pocket at ${h.at} is narrower than it is set`);
        assert.ok(wall(side * (b.bmsNutPocketAf / 2 + 0.05)) > EMPTY, `the pocket at ${h.at} is wider than it is set`);
      }
      assert.ok(g.bmsNutPocketDepth >= thickness);
    }
  });

  test("the BMS's bolts are through their nuts and stop in the room kept for them in the pack bay, clear of the pack, the pads whole beside their pockets", () => {
    const ceiling = b.midZ + g.packPocketDepth;
    const [shortest, longest] = b.bmsBoltLen;
    assert.ok(shortest <= g.bmsBoltLength && g.bmsBoltLength <= longest, `the BMS's bolts are outside ${shortest} to ${longest}`);
    for (const [i, h] of b.bmsBoltHoles.entries()) {
      const [bolt, nut] = ['bolt', 'nut'].map((name) => getBounds(b.bmsHardware().find((part) => part.name === `bms-${name}-${i}`)!.shape));
      near(bolt!.zMax - bolt!.zMin, g.bmsBoltLength + isoScrew(3).headHeight);
      near(nut!.zMin - bolt!.zMin, 2 * isoScrew(3).pitch + g.bmsBoltLength - shortest);
      // The room: the nut round its corners, 10 mm down from the pocket's ceiling, the longest bolt to its end.
      near(bolt!.zMin - (longest - g.bmsBoltLength), ceiling - 10);
      empty(shared(cylinder(3.2, 10, { at: [h.at[0], h.at[1], ceiling - 10] }), packShape), `the BMS bolt at ${h.at} into the pack`);
      empty(shared(plug(b.bmsNutPockets[i]!, ceiling - 10, 10), packShape), `the pocket at ${h.at} over the pack's pads`);
    }
  });

  test("the BMS's bolts and nuts clear the plates, the posts and panels, the pack, the fuse and its holder, the cables, the SB175 and its bolts, and each other", () => {
    const hardware = b.bmsHardware();
    assert.equal(hardware.length, 2 * b.bmsBoltHoles.length);
    assert.ok(hardware.every((part) => part.kind === 'fastener'));
    const round = [...plates, ...posts, ...panels, ...seated, ...b.fuseParts(), ...b.cables(), ...b.sb175Hardware(), { name: 'bms', shape: b.theBms() }, { name: 'sb175', shape: b.theSb175() }];
    hardware.forEach((part, i) => {
      for (const o of [...round, ...hardware.slice(i + 1)]) if (meet(part.shape, o.shape)) empty(shared(part.shape, o.shape), `${part.name} into ${o.name}`);
    });
  });

  test("the BMS's cables drop through the middle plate clear of the end plates, over the cells", () => {
    // A cable as fat as its hole, 10 mm down from the pocket's ceiling.
    const ceiling = b.midZ + g.packPocketDepth;
    for (const h of b.bmsCableHoles) empty(shared(plug(h, ceiling - 10, 10), packShape), `the cable through the hole at ${h.at} onto the pack`);
  });

  test("the B+ hole is past the BMS's connector end, two bends to -x of the SB175's +, and the B-'s slot beside the case in line with its B-, both at -x; none on the P- side", () => {
    // The SB175's + is at -x (tests/sb175.test.ts), and so is the BMS's B- (tests/bms.test.ts).
    const [bPlus, bMinus] = b.bmsCableHoles;
    near(bPlus!.at[0], W / 2 + sb175LobeX(b.sb175Spec, -1) - 2 * g.sb175CableBendR);
    near(bPlus!.at[1], b.bmsRect[1] - g.bmsPowerHoleSetback);
    near(bPlus!.d, g.bmsPowerHoleD);
    near(bMinus!.at[0], W / 2 - g.bmsCableXOff);
    near(bMinus!.d, g.bmsPowerHoleD);
    assert.ok(bMinus!.len! > g.bmsPowerHoleD, "the B-'s hole is not a slot along the box");
    assert.ok(bPlus!.at[1] < b.bmsRect[1], "the B+ hole is not past the BMS's connector end");
    const [, bootFar] = bmsBootEnds();
    assert.ok(bMinus!.at[1] - bMinus!.len! / 2 > b.bmsRect[1] + bootFar, "the B-'s slot is not past its boot");
    for (const h of b.bmsCableHoles) assert.ok(h.at[0] < W / 2, `the hole at ${h.at} is on the P- side`);
  });

  test("the balance hole is past the BMS's far end, in line with its balance socket", () => {
    const balance = b.bmsCableHoles[2]!;
    near(balance.at[0], W / 2 - g.bmsBalanceSocketXOff);
    near(balance.at[1], b.bmsRect[3] + g.bmsBalanceHoleSetback);
  });

  test('every hole in the middle plate goes right through it', () => {
    const middle = plates.find((part) => part.name === 'middle-plate')!.shape;
    for (const h of [...b.bmsBoltHoles, ...b.bmsCableHoles]) empty(shared(plug(h, b.midZ - 1, t + 2, 0.01), middle), `the hole at ${h.at}`);
  });

  test('no two holes in the middle plate run into each other', () => {
    const holes = [...b.bmsBoltHoles, ...b.bmsCableHoles];
    holes.forEach((h, i) =>
      holes.slice(i + 1).forEach((o) => empty(shared(plug(h, 0, 1), plug(o, 0, 1)), `the holes at ${h.at} and ${o.at}`)),
    );
  });

  test("the SB175 hangs under the top plate, centred, its mating face sb175EdgeMargin back from the box's end", () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    const sb175 = b.theSb175();
    empty(shared(sb175, top), 'the SB175 into the top plate');
    const box = getBounds(sb175);
    near(box.zMax, b.topZ);
    near(box.yMin, g.sb175EdgeMargin);
    near(box.yMax, g.sb175EdgeMargin + g.sb175BodyLen);
    near((box.xMin + box.xMax) / 2, W / 2);
    // Against the plate, nose and all.
    const [x0, y0, x1, y1] = b.sb175Rect;
    assert.ok(shared(sb175, boxBetween(x0, y0, b.topZ - 0.5, x1, y0 + g.sb175NoseLen, b.topZ)) > EMPTY, 'its nose off the plate');
    assert.ok(shared(sb175, boxBetween(x0, b.sb175BodyRect[1], b.topZ - 0.5, x1, y1, b.topZ)) > EMPTY, 'its housing off the plate');
  });

  test('the SB175 clears the posts, the panels and the BMS, its housing over the BMS by bmsBayHeight less both', () => {
    const sb175 = b.theSb175();
    for (const part of [...posts, ...panels]) empty(shared(sb175, part.shape), `the SB175 into ${part.name}`);
    empty(shared(sb175, b.theBms()), 'the SB175 into the BMS');
    assert.ok(b.sb175BodyRect[3] > b.bmsRect[1], "the SB175's housing is not over the BMS");
    near(b.topZ - g.sb175BodyH - (b.bmsFloorZ + g.bmsThickness), g.bmsBayHeight - g.sb175BodyH - g.bmsThickness);
  });

  test("its nose passes out through a notch in the BMS bay's end panel at its end, sb175PanelClearance round it; the far end's panel is plain", () => {
    const sb175 = b.theSb175();
    const ends = b.bayPanels(1).filter((bp) => bp.tongue.alongX);
    assert.equal(ends.length, 2);
    for (const bp of ends) {
      const plain = translate(b.frame.panelPart(bp), [...bp.tongue.centre]);
      const notched = bp.tongue.centre[1] < D / 2;
      if (notched) assert.ok(shared(sb175, plain) > EMPTY, "the SB175's nose does not pass through the panel's place");
      else empty(shared(sb175, plain), 'the SB175 into the far end panel');
    }
    // The notched panel in place: the nose and its clearance clear of it, a little more not.
    const panel = panels.find((part) => part.name.startsWith('panel-1-') && getBounds(part.shape).yMax < D / 2)!.shape;
    const c = g.sb175PanelClearance;
    const [x0, , x1] = b.sb175Rect;
    const nose = (more: number) => boxBetween(x0 - c - more, -10, b.topZ - g.sb175NoseH - c - more, x1 + c + more, 10, b.topZ);
    empty(shared(nose(-0.01), panel), 'the nose and its clearance into the panel');
    assert.ok(shared(nose(0.1), panel) > EMPTY, 'the notch is wider than the nose and its clearance');
    // It leaves the panel whole under it.
    const under = boxBetween(x0, -10, b.bmsFloorZ + 1, x1, 10, b.topZ - g.sb175NoseH - c - 1);
    assert.ok(shared(under, panel) > EMPTY, "the notch runs the panel's height");
  });

  test("the SB175's bolts come down through the top plate and right through it, into nuts under it, short of the BMS", () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    near(b.sb175Holes[0]!.at[1], b.sb175Rect[3] - g.sb175RearOffset);
    assert.ok(b.sb175Holes[0]!.at[1] > b.bmsRect[1], 'the rear SB175 bolt is not over the BMS');
    const [shortest, longest] = b.sb175BoltLen;
    assert.ok(shortest <= g.sb175BoltLength, `the SB175's bolts are shorter than ${shortest}`);
    // Room for a BMS a little thicker than it was measured.
    assert.ok(g.sb175BoltLength + 1 <= longest, `the SB175's bolts come within 1 mm of the BMS: ${longest} reaches it`);
    for (const [i, h] of b.sb175Holes.entries()) {
      const plug = cylinder(h.d / 2 - 0.01, t + g.sb175BodyH + 2, { at: [h.at[0], h.at[1], b.topZ - g.sb175BodyH - 1] });
      empty(shared(plug, top), `the SB175 hole at ${h.at} in the top plate`);
      empty(shared(plug, b.theSb175()), `the SB175 hole at ${h.at} in its housing`);
      // As long as the bill of materials has it, its tip over the BMS by what is left of the longest, and two threads past its nut.
      const [bolt, nut] = ['bolt', 'nut'].map((name) => getBounds(b.sb175Hardware().find((part) => part.name === `sb175-${name}-${i}`)!.shape));
      near(bolt!.zMax - bolt!.zMin, g.sb175BoltLength + isoScrew(6).headHeight);
      near(bolt!.zMin - (b.bmsFloorZ + g.bmsThickness), longest - g.sb175BoltLength);
      near(nut!.zMin - bolt!.zMin, 2 * isoScrew(6).pitch + g.sb175BoltLength - shortest);
    }
  });

  test("the SB175's bolts' heads sit in counterbores in the top plate, under its face, each washer on what is left of it", () => {
    const top = plates.find((part) => part.name === 'top-plate')!.shape;
    const washer = isoWasher(6);
    assert.equal(b.sb175Counterbores.length, b.sb175Holes.length);
    for (const [i, h] of b.sb175Counterbores.entries()) {
      assert.deepEqual(h.at, b.sb175Holes[i]!.at);
      const depth = g.sb175CounterboreDepth;
      const floor = b.boxHeight - depth;
      // Its size, probed from both sides: open to its floor, the plate round it and under it.
      const about = (r: number, z: number, height: number) => shared(cylinder(r, height, { at: [h.at[0], h.at[1], z] }), top);
      empty(about(h.d / 2 - 0.01, floor + 0.01, depth), `the counterbore at ${h.at}`);
      assert.ok(about(h.d / 2 + 0.1, floor + 0.01, depth) > EMPTY, `the counterbore at ${h.at} is wider than it is set`);
      // Past the layers that bridge to its hole, which the washer seats on.
      const left = t - depth - p.bridgeLayers * p.bridgeLayerHeight;
      near(about(h.d / 2, b.topZ + p.postRebateDepth, left - p.postRebateDepth), ((Math.PI * (h.d ** 2 - g.sb175HoleD ** 2)) / 4) * (left - p.postRebateDepth), 1e-4);
      const [bolt, under] = ['bolt', 'washer'].map((name) => b.sb175Hardware().find((part) => part.name === `sb175-${name}-${i}`)!.shape);
      assert.ok(getBounds(bolt!).zMax <= b.boxHeight, `the head at ${h.at} stands out of the top plate`);
      near(getBounds(bolt!).zMax, floor + washer.t + isoScrew(6).headHeight);
      near(getBounds(under!).zMin, floor);
      // Drawn down, the washer bears on the first bridging layer, either side of its slot.
      near(shared(translate(under!, [0, 0, -0.1]), top) / 0.1, (Math.PI * washer.d ** 2) / 4 - stepArea(0, p.bridgeLayers, washer.d, g.sb175HoleD), 1e-4);
    }
  });

  test("each of the SB175's nuts clamps its housing: drawn up by its bolt, its washer meets the web", () => {
    for (const [i, h] of b.sb175Holes.entries()) {
      const nut = b.sb175Hardware().find((part) => part.name === `sb175-nut-${i}`)!.shape;
      near(getBounds(nut).zMax, b.topZ - g.sb175BodyH + g.sb175WebInset);
      const bears = shared(translate(nut, [0, 0, 0.1]), b.theSb175()) / 0.1;
      near(bears, (Math.PI * (isoWasher(6).d ** 2 - h.d ** 2)) / 4, 1e-4);
    }
  });

  test("the SB175's bolts, washers and nuts clear the plates, the posts and panels, the BMS, the cables, its housing and each other", () => {
    const hardware = b.sb175Hardware();
    assert.equal(hardware.length, 3 * b.sb175Holes.length);
    assert.ok(hardware.every((part) => part.kind === 'fastener'));
    const round = [...plates, ...posts, ...panels, ...b.cables(), { name: 'bms', shape: b.theBms() }, { name: 'sb175', shape: b.theSb175() }];
    hardware.forEach((part, i) => {
      for (const o of [...round, ...hardware.slice(i + 1)]) if (meet(part.shape, o.shape)) empty(shared(part.shape, o.shape), `${part.name} into ${o.name}`);
    });
  });
});

describe('the heavy cables', () => {
  const w = b.wiring;
  const routes = w.routes;
  const cables = b.cables();
  const cable = (name: string) => cables.find((part) => part.name === name)!.shape;
  const terminalTop = b.packAt[2] + b.pack.cellTop;

  test("the pack's negative is on its last cell and its positive on its first, both on the BMS's P- side, and every cell's two terminals are taken once", () => {
    const n = g.stackCellCount;
    assert.equal(w.negative.cell, n - 1);
    assert.equal(w.positive.cell, 0);
    for (const q of [w.negative, w.positive]) assert.ok(q.at[0] > W / 2, `the pack's end at ${q.at} is not on the P- side`);
    assert.deepEqual(w.busbars.map((q) => q.cell), [...Array(n - 1).keys()]);
    for (let cell = 0; cell < n; cell++) {
      const taken = [
        ...w.busbars.filter((q) => q.cell === cell || q.cell === cell - 1),
        ...[w.negative, w.positive].filter((q) => q.cell === cell),
      ].map((q) => Math.sign(q.at[0] - W / 2));
      assert.deepEqual(taken.sort(), [-1, 1], `cell ${cell}'s terminals`);
    }
  });

  test('each lead leaves its boot turned round and is as long as it is, the B- at most bmsCableSlack shorter', () => {
    const [, bootFar] = bmsBootEnds();
    const lead = bmsCableLength(b.bmsSpec).back;
    near(lead, g.bmsBodyLength + g.bmsCableReachBack - bootFar);
    for (const [c, side] of [[routes.bMinus, -1], [routes.pMinus, 1]] as const) {
      const [x, y, z] = c.points[0]!;
      near(x, W / 2 + side * g.bmsCableXOff);
      near(y, b.bmsRect[1] + bootFar);
      near(z, b.bmsFloorZ + bmsCableZ(b.bmsSpec));
    }
    near(cableLength(routes.pMinus), lead);
    near(cableLength(routes.bMinus), lead - w.bMinusSlack);
    assert.ok(w.bMinusSlack >= 0 && w.bMinusSlack <= g.bmsCableSlack, `the B- is ${w.bMinusSlack} mm shorter than its lead`);
  });

  test('each bends no tighter than it may, its lug straight', () => {
    for (const [name, c] of Object.entries(routes)) {
      for (const spare of legSpare(c)) assert.ok(spare >= -1e-6, `${name} bends too tight: ${spare} mm`);
      const [p, q] = c.points.slice(-2);
      near(p![2], q![2]);
    }
  });

  const end = (c: { points: readonly (readonly number[])[] }) => c.points[c.points.length - 1]!;
  test("each lug lies on what it is bolted to: the B- on the pack's negative, the SB175's + on the fuse on its positive, its - on the P-'s on the BMS's top", () => {
    const bmsTop = b.bmsFloorZ + g.bmsThickness;
    for (const [c, at, d] of [
      [routes.bMinus, w.negative.at, g.bmsCableD],
      [routes.bPlus, b.fuseLayout.bolt.map((v, k) => b.fuseAt[k]! + v), g.sb175CableD],
    ] as const) {
      near(end(c)[0]!, at[0]!);
      near(end(c)[1]!, at[1]!);
      near(end(c)[2]!, terminalTop + d / 2 + (c === routes.bPlus ? g.fuseSpacerT + g.fuseTabT : 0));
    }
    w.positive.at.forEach((v, k) => near(b.fuseAt[k]!, v));
    for (const k of [0, 1]) near(end(routes.sbMinus)[k]!, end(routes.pMinus)[k]!);
    near(end(routes.pMinus)[2]!, bmsTop + g.bmsCableD / 2);
    near(end(routes.sbMinus)[2]!, bmsTop + g.sb175CableD / 2);
  });

  test("each lug's palm is flat along its cable's underside, as wide and as thick as it is set, a hole through it over the stud: the SB175's as sb175LugWidth and sb175LugThickness have it", () => {
    for (const [name, c, width, thick] of [
      ['bms-b-minus', routes.bMinus, g.bmsCableD, undefined],
      ['sb175-plus', routes.bPlus, g.sb175LugWidth, g.sb175LugThickness],
      ['sb175-minus', routes.sbMinus, g.sb175LugWidth, g.sb175LugThickness],
    ] as const) {
      const [e, q] = [end(c), c.points[c.points.length - 2]!];
      const len = Math.hypot(e[0]! - q[0], e[1]! - q[1]);
      const [ux, uy] = [(q[0] - e[0]!) / len, (q[1] - e[1]!) / len];
      const under = e[2]! - c.d / 2;
      /** Whether the cable is solid at a point `along` it from its hole, `side` ways off it, `z` over its underside. */
      const solid = (along: number, side: number, z: number) =>
        shared(cylinder(0.05, 0.05, { at: [e[0]! + along * ux - side * uy, e[1]! + along * uy + side * ux, under + z] }), cable(name)) > 1e-5;
      const t = thick ?? c.palm.t;
      const r = clearHole(g.cellStudD) / 2;
      assert.ok(!solid(r - 0.2, 0, t / 2) && solid(r + 0.2, 0, t / 2), `${name}'s hole`);
      for (const side of [-1, 1]) assert.ok(solid(0, side * (width / 2 - 0.2), 0.1) && !solid(0, side * (width / 2 + 0.2), 0.1), `${name}'s palm's width`);
      for (const along of [-r - 1, r + 1]) assert.ok(solid(along, 0, t - 0.2) && !solid(along, 0, t + 0.1), `${name}'s palm's thickness`);
      // Nothing over the palm till the barrel, for the nut and a socket on it.
      assert.ok(!solid(lugNeck(c) - 0.3, 0, c.d / 2) && solid(lugNeck(c) + 0.3, 0, c.d / 2), `${name}'s barrel`);
    }
  });

  test("a nut on the pack's negative, on its stud over the B-'s lug: lowered, it runs into it", () => {
    const nut = b.theNegativeNut();
    const q = getBounds(nut);
    near((q.xMin + q.xMax) / 2, w.negative.at[0]);
    near((q.yMin + q.yMax) / 2, w.negative.at[1]);
    empty(shared(nut, cable('bms-b-minus')), "the nut into the B-'s lug");
    assert.ok(shared(translate(nut, [0, 0, -0.05]), cable('bms-b-minus')) > EMPTY, "the nut is not on the B-'s lug");
    assert.ok(q.zMax <= terminalTop + g.cellStudHeight, 'the nut past the end of its stud');
  });

  test("the SB175's two come out of its housing's rear in line with their contacts and onto the BMS's top, its + on down through the B+ hole, and the B- down through its slot", () => {
    const bmsTop = b.bmsFloorZ + g.bmsThickness;
    for (const [c, side] of [[routes.bPlus, -1], [routes.sbMinus, 1]] as const) {
      near(c.points[0]![0], W / 2 + sb175LobeX(b.sb175Spec, side));
      near(c.points[0]![1], b.sb175Rect[3]);
      near(c.points[0]![2], b.topZ - g.sb175BodyH / 2);
      near(c.points[3]![2], bmsTop + g.sb175CableD / 2);
    }
    // Where each crosses the middle plate, it is inside its hole.
    const middle = boxBetween(0, 0, b.midZ + g.packPocketDepth, W, D, b.bmsFloorZ);
    for (const [name, h] of [['sb175-plus', b.bmsCableHoles[0]!], ['bms-b-minus', b.bmsCableHoles[1]!]] as const) {
      const through = unwrap(intersect(cable(name), middle, { unsafe: true }));
      near(vol(through), shared(through, plug(h, b.midZ, t)), 1e-6);
    }
  });

  test('are routed round the busbars as stackBusbarHeight has them, which take in the pack’s own, the nuts on them and the studs up through them', () => {
    const blocks = w.busbarRects.map((q) => boxBetween(q[0], q[1], terminalTop, q[2], q[3], terminalTop + g.stackBusbarHeight));
    const drawn = seated.filter((part) => part.name.startsWith('busbar-'));
    assert.equal(drawn.length, 3 * blocks.length);
    for (const part of drawn) {
      const i = Number(part.name.split('-').at(part.kind === 'busbar' ? 1 : 2));
      near(shared(part.shape, blocks[i]!), vol(part.shape), 1e-6);
    }
    assert.ok(g.cellStudHeight <= g.stackBusbarHeight);
  });

  test('each clears the plates, the posts and panels, the pack, its busbars, the fuse and its holder, the BMS, its bolts’ nuts and the SB175', () => {
    const ceiling = b.midZ + g.packPocketDepth;
    const nuts = b.bmsBoltHoles.map((h) => ({ name: `the nut at ${h.at}`, shape: cylinder(3.2, 10, { at: [h.at[0], h.at[1], ceiling - 10] }) }));
    const busbars = w.busbarRects.map((q) => ({ name: 'a busbar', shape: boxBetween(q[0], q[1], terminalTop, q[2], q[3], terminalTop + g.stackBusbarHeight) }));
    const round = [
      ...plates,
      ...posts,
      ...panels,
      ...seated,
      ...b.fuseParts(),
      { name: 'the nut on the negative', shape: b.theNegativeNut() },
      ...busbars,
      ...nuts,
      { name: 'bms', shape: b.theBms() },
      { name: 'sb175', shape: b.theSb175() },
    ];
    for (const c of cables) {
      for (const part of round) if (meet(c.shape, part.shape)) empty(shared(c.shape, part.shape), `${c.name} into ${part.name}`);
    }
  });

  test("none runs into another, but where the SB175's - is bolted to the P-, lug on lug", () => {
    cables.forEach((c, i) =>
      cables.slice(i + 1).forEach((o) => {
        const both = unwrap(intersect(c.shape, o.shape, { unsafe: true }));
        if (vol(both) < EMPTY) return;
        assert.deepEqual([c.name, o.name].sort(), ['bms-p-minus', 'sb175-minus'], `${c.name} into ${o.name}`);
        // Only over their lugs, round the junction.
        const q = getBounds(both);
        const reach = Math.max(g.bmsLugLen, g.sb175LugLen);
        for (const [lo, hi, k] of [[q.xMin, q.xMax, 0], [q.yMin, q.yMax, 1]] as const) {
          assert.ok(lo >= w.junction[k] - reach && hi <= w.junction[k] + reach, `${c.name} and ${o.name} meet off their lugs`);
        }
      }),
    );
  });

  test('ride in the box with the BMS, kind cable', () => {
    const fitted = b.assembly().filter((part) => part.kind === 'cable');
    assert.deepEqual(fitted.map((part) => part.name).sort(), ['bms-b-minus', 'bms-p-minus', 'sb175-minus', 'sb175-plus']);
    const [still, spread] = [b.assembly(0), b.assembly(10)];
    for (const part of fitted) {
      const [u, v] = [still, spread].map((parts) => getBounds(parts.find((q) => q.name === part.name)!.shape));
      near(v!.zMin - u!.zMin, 20);
    }
  });
});

describe('the panels', () => {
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

describe('the hand grabs', () => {
  const grabPanels = b.panels(1).filter((_, i) => !b.bayPanels(1)[i]!.tongue.alongX);
  const topPlate = plates.find((part) => part.name === 'top-plate')!.shape;
  /** A side panel's outer face, the direction its inner face looks, and its middle along the box. */
  const placeOf = (panel: BatteryBoxPart) => {
    const q = getBounds(panel.shape);
    const inward = q.xMin < W / 2 ? 1 : -1;
    return { outer: inward > 0 ? q.xMin : q.xMax, inward, y: (q.yMin + q.yMax) / 2 };
  };
  /** A box across a side panel: `u0` to `u1` in from its outer face, `half` either side of its middle, `z0` to `z1`. */
  const across = (panel: BatteryBoxPart, u0: number, u1: number, half: number, z0: number, z1: number) => {
    const { outer, inward, y } = placeOf(panel);
    const [x0, x1] = [outer + inward * u0, outer + inward * u1].sort((a, c) => a - c) as [number, number];
    return boxBetween(x0, y - half, z0, x1, y + half, z1);
  };
  const ceiling = b.topZ - g.grabTop;
  const floorAt = (u: number) => ceiling - g.grabHeight + u;
  /** The roof, falling at 45° from the ceiling's end, and the ridge it meets the floor at. */
  const roofAt = (u: number) => ceiling - (u - g.grabDepth);
  const ridge = (g.grabHeight + g.grabDepth) / 2;

  test('each of the BMS bay’s side panels has one in its middle, its pocket grabLength by grabHeight, its ceiling grabDepth in and grabTop under the top plate', () => {
    assert.equal(grabPanels.length, 4);
    const one = vol(b.bmsSidePanel());
    for (const panel of grabPanels) {
      near(vol(panel.shape), one, 1e-9);
      // From outside the panel to the pocket's back, over its floor at the back, under its ceiling.
      const pocket = (depth: number, top: number, half: number) =>
        shared(across(panel, -1, depth, half, floorAt(g.grabDepth) + 0.05, top), panel.shape);
      const [d, L] = [g.grabDepth, g.grabLength / 2];
      empty(pocket(d - 0.05, ceiling - 0.05, L - 0.05), `${panel.name}'s pocket`);
      const pastCeiling = across(panel, d + 0.15, d + 0.25, 0.05, ceiling - 0.1, ceiling);
      assert.ok(shared(pastCeiling, panel.shape) > EMPTY, `${panel.name}'s ceiling ends grabDepth in, at its roof`);
      assert.ok(pocket(d - 0.05, ceiling + 0.05, L - 0.05) > EMPTY, `${panel.name}'s pocket ends at its ceiling`);
      assert.ok(pocket(d - 0.05, ceiling - 0.05, L + 0.05) > EMPTY, `${panel.name}'s pocket ends at its ends`);
      // Its opening, on the outer face.
      const opening = (less: number) => shared(across(panel, -1, 0.05, L - less, floorAt(0) + less, ceiling - less), panel.shape);
      empty(opening(0.05), `${panel.name}'s opening`);
      assert.ok(opening(-0.05) > EMPTY, `${panel.name}'s opening is grabHeight by grabLength`);
    }
  });

  test('its floor rises at 45° and, past its ceiling, its roof falls at 45° to meet it at a ridge, and its ceiling’s edge is chamfered grabEdge at 45°: laid on its outer face, the panel prints without supports and nothing bridges', () => {
    for (const panel of grabPanels) {
      // A 0.1 mm cube at u, from z: off a 45° slope, clear of it by more than half its width.
      const cube = (u: number, z: number) => shared(across(panel, u - 0.05, u + 0.05, 0.05, z, z + 0.1), panel.shape);
      for (const k of [1 / 4, 1 / 2, 3 / 4]) {
        const u = k * ridge;
        empty(cube(u, floorAt(u) + 0.07), `${panel.name}: over its floor, ${u} mm in`);
        assert.ok(cube(u, floorAt(u) - 0.25) > EMPTY, `${panel.name}: its floor, ${u} mm in`);
        const v = g.grabDepth + k * (ridge - g.grabDepth);
        empty(cube(v, roofAt(v) - 0.17), `${panel.name}: under its roof, ${v} mm in`);
        assert.ok(cube(v, roofAt(v) + 0.15) > EMPTY, `${panel.name}: its roof, ${v} mm in`);
      }
      // The pocket runs in to the ridge, and stops there.
      empty(cube(ridge - 0.2, floorAt(ridge) - 0.05), `${panel.name}: its pocket, short of its ridge`);
      assert.ok(cube(ridge + 0.2, floorAt(ridge) - 0.05) > EMPTY, `${panel.name}: its ridge`);
      const e = g.grabEdge / 2;
      empty(cube(e, ceiling + g.grabEdge - e - 0.25), `${panel.name}: under its edge's chamfer`);
      assert.ok(cube(e, ceiling + g.grabEdge - e + 0.1) > EMPTY, `${panel.name}: its edge's chamfer`);
    }
  });

  test('only its cup’s ridge stands in past the posts, below its ceiling, over the middle plate and clear of the BMS, the SB175, the Bluetooth adapter and the cables', () => {
    const L = g.grabLength / 2 + g.grabWall;
    const inBay = all([b.theBms(), b.theSb175(), b.theBtAdapter(), b.btCapFitted(), ...b.cables().map((cable) => cable.shape)]);
    for (const panel of grabPanels) {
      const { outer, inward } = placeOf(panel);
      const q = getBounds(panel.shape);
      // The cup's ridge, grabWall beyond the pocket's square to both slopes.
      near(inward > 0 ? q.xMax - outer : outer - q.xMin, ridge + g.grabWall * Math.SQRT2);
      // Past the posts, nothing level with the ceiling or above it: no rib; and past the panel's
      // groove, nothing down to the middle plate.
      const post = inward > 0 ? p.postSize - outer : outer - (W - p.postSize);
      empty(shared(across(panel, post, post + 40, L, ceiling, b.topZ), panel.shape), `${panel.name} past the posts, over its ceiling`);
      empty(shared(across(panel, p.panelGrooveWidth, 40, L, b.bmsFloorZ - 1, b.bmsFloorZ + 0.05), panel.shape), `${panel.name} down to the middle plate`);
      empty(shared(panel.shape, inBay), `${panel.name} into the BMS, the SB175, the Bluetooth adapter or a cable`);
    }
  });

  test('its ribs bear on the top plate: lifted panelGrooveClearance, they meet its underside as the panel’s top edge meets its groove’s floor', () => {
    const c = p.panelGrooveClearance;
    for (const panel of grabPanels) {
      const lifted = (dz: number) => translate(panel.shape, [0, 0, dz]);
      // The plate over the ribs, in from its groove, and the groove itself.
      const beyond = unwrap(intersect(topPlate, across(panel, p.panelGrooveWidth, 40, g.grabLength, b.topZ, b.topZ + 1), { unsafe: true }));
      const groove = unwrap(intersect(topPlate, across(panel, -1, p.panelGrooveWidth, g.grabLength, b.topZ, b.topZ + t), { unsafe: true }));
      empty(shared(lifted(c - 0.02), topPlate), `${panel.name} lifted inside its clearance`);
      assert.ok(shared(lifted(c + 0.02), beyond) > EMPTY, `${panel.name}'s ribs on the top plate`);
      assert.ok(shared(lifted(c + 0.02), groove) > EMPTY, `${panel.name}'s top edge on its groove's floor`);
    }
  });
});

describe('the Bluetooth adapter', () => {
  const s = b.btSpec;
  const L = b.btLayout;
  const c = s.c;
  /** The BMS bay's far end panel, the adapter's cup on it. */
  const panel = panels.find((part) => part.name.startsWith('panel-1-') && getBounds(part.shape).yMin > D / 2)!.shape;
  const cap = b.btCapFitted();
  /** A shape built in the holder's frame (src/bluetooth.ts), put in the box. */
  const placed = (shape: Shape3D) => b.btPlace(shape);
  const adapter = (dx: number, dy: number, dz: number) => placed(translate(btAdapter(s), [dx, dy, dz]));
  const ownCap = btCap(s);
  /** The cap, from where it is screwed down, turned `turns` anticlockwise as seen from the bay and moved `dz` in, out of its cup, and `dx` across. */
  const capAt = (turns: number, dz: number, dx = 0) => placed(translate(rotate(ownCap, 360 * turns, { axis: [0, 0, 1] }), [dx, 0, dz]));
  /** A box in the holder's frame, in the box, and what of it the panel takes. */
  const probe = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => placed(boxBetween(x0, y0, z0, x1, y1, z1));

  test("sits in its cup behind the BMS bay's far end panel, halfway up the bay, its face on the panel and its plug to the BMS's B- side; clear of the panel and its cap, the cap clear of the panel", () => {
    const fitted = b.theBtAdapter();
    empty(shared(fitted, panel), 'the adapter into its panel');
    empty(shared(fitted, cap), 'the adapter into its cap');
    empty(shared(cap, panel), 'the cap into its cup');
    const [q, k] = [getBounds(fitted), getBounds(panel)];
    near(q.xMax, W / 2 - g.btOffset + s.d / 2);
    assert.ok(q.xMin < W / 2 - g.btOffset - s.d / 2, 'the plug does not run to -x');
    near((q.zMin + q.zMax) / 2, b.bmsFloorZ + g.bmsBayHeight / 2);
    // Its face on the panel's inner face; the cup the panel's deepest, and the cap's grip deeper still.
    near(q.yMax, b.btAt[1] - s.panelT);
    near(k.yMax - k.yMin, L.back);
    near(getBounds(cap).yMin, b.btAt[1] - L.reach);
    assert.ok(b.btCupZ[0] > b.bmsFloorZ && b.btCupZ[1] < b.topZ, 'the cup is taller than the bay');
  });

  test('is held: pushed out, it bears on the panel round the window at once; pushed in, on its cap at once; and sideways, on the crest of the cup’s thread or the slot’s walls past btClearance', () => {
    assert.ok(shared(adapter(0, 0, -0.05), panel) > EMPTY, 'the adapter pushed out onto the panel');
    assert.ok(shared(adapter(0, 0, 0.05), cap) > EMPTY, 'the adapter pushed in onto its cap');
    // Along +x its rim meets the thread either side of the slot, a little further.
    for (const [dx, dy, more] of [[-1, 0, 0.05], [0, 1, 0.05], [0, -1, 0.05], [1, 0, 0.1]] as const) {
      const pushed = (d: number) => shared(adapter(dx * d, dy * d, 0), panel);
      empty(pushed(c - 0.05), `the adapter pushed ${dx}, ${dy} inside its fit`);
      assert.ok(pushed(c + more) > EMPTY, `the adapter pushed ${dx}, ${dy} onto its cup`);
    }
  });

  test("its button is under the window through the panel, btWindowD across, its edge chamfered at 45° in the panel's outer face, nothing between it and the adapter's face", () => {
    const window = (less: number) => placed(cylinder(s.windowD / 2 - less, s.panelT + 1 - 0.01, { at: [0, 0, -1] }));
    for (const [shape, what] of [[panel, 'the panel'], [b.theBtAdapter(), 'the adapter']] as const) empty(shared(window(0.05), shape), `the window into ${what}`);
    assert.ok(shared(window(-0.05), panel) > EMPTY, 'the window is wider than btWindowD');
    const ring = (r: number, z: number) => shared(placed(cylinder(r, 0.1, { at: [0, 0, z] })), panel);
    const [wr, ch] = [s.windowD / 2, L.windowChamfer];
    for (const z of [0, ch / 2]) {
      empty(ring(wr + ch - z - 0.15, z), `inside the chamfer, ${z} mm in`);
      assert.ok(ring(wr + ch - z + 0.05, z) > EMPTY, `the chamfer, ${z} mm in`);
    }
  });

  test('the cup’s thread runs whole turns from the panel’s inner face to past the cap’s top, its crest btClearance off the adapter and its root btThreadDepth further out; over it, the lead-in, btThreadClearance wider than its root', () => {
    assert.ok(Number.isInteger(L.turns) && L.turns > 0, `${L.turns} turns`);
    near(L.threadTo, s.panelT + L.turns * s.pitch);
    assert.ok(L.threadTo >= L.capTop, "the thread stops short of the cap's top");
    near(L.r, s.d / 2 + c);
    near(L.root, L.r + s.depth);
    // Across from the slot, up the thread: nothing inside its crest; its wall all round outside its root.
    const [z0, z1] = [s.panelT + 0.01, L.threadTo - 0.01];
    empty(shared(probe(-L.r + 0.03, -0.05, z0, -L.r + 0.08, 0.05, z1), panel), "inside the thread's crest");
    assert.ok(shared(probe(-L.r - 0.08, -0.05, z0, -L.r - 0.03, 0.05, z1), panel) > EMPTY, "the thread's crest");
    const wall = probe(-L.root - 0.08, -0.05, z0, -L.root - 0.03, 0.05, z1);
    near(shared(wall, panel), vol(wall), 1e-6);
    assert.ok(shared(probe(-L.root + 0.03, -0.05, z0, -L.root + 0.08, 0.05, z1), panel) < vol(wall), "the thread's root");
    // The lead-in, and the thread's top under it.
    const lead = (more: number, z: number, h: number) => shared(placed(cylinder(L.leadR + more, h, { at: [0, 0, z] })), panel);
    empty(lead(-0.05, L.threadTo + 0.01, L.back - L.threadTo + 1), 'the lead-in');
    assert.ok(lead(0.05, L.threadTo + 0.01, L.back - L.threadTo - 0.02) > EMPTY, 'the lead-in is wider than its radius');
    assert.ok(lead(-0.05, L.threadTo - 0.1, 0.09) > EMPTY, 'the thread under the lead-in');
  });

  test("its cap's thread is clear of the cup's by btThreadClearance, across and, its flanks at 45°, along it", () => {
    for (const dz of [-1, 1]) {
      empty(shared(capAt(0, dz * (s.threadC - 0.05)), panel), `the cap moved ${dz} inside the thread's clearance`);
      assert.ok(shared(capAt(0, dz * (s.threadC + 0.05)), panel) > EMPTY, `the cap moved ${dz} onto the cup's thread`);
    }
    empty(shared(capAt(0, 0, -(s.threadC - 0.05)), panel), "the cap moved across inside the thread's clearance");
    assert.ok(shared(capAt(0, 0, -(s.threadC + 0.05)), panel) > EMPTY, "the cap moved across onto the cup's thread");
  });

  test('turned anticlockwise as seen from the bay, its cap rises a pitch a turn, clear of the cup, until it is out; pulled straight out, or turned the other way, its thread meets the cup’s', () => {
    // Out of the cup's thread once its bottom passes the thread's top.
    const out = (L.threadTo - L.adapterBack) / s.pitch;
    for (const turns of [0.25, 0.5, 1, out / 2, out, out + 0.5]) empty(shared(capAt(turns, turns * s.pitch), panel), `the cap turned ${turns} out`);
    assert.ok(shared(capAt(0, s.pitch / 2), panel) > EMPTY, 'the cap pulled straight out');
    assert.ok(shared(capAt(-0.25, s.pitch / 4), panel) > EMPTY, 'the cap turned clockwise and lifted');
  });

  test('its plug drops down the slot through the cup’s wall as the adapter goes into its cup from the bay, clear all the way; the slot btClearance wider than the plug, between walls btWall thick and as tall as the cup, and open past its end', () => {
    for (const dz of [1, 3, 6, 9, L.back - s.panelT]) empty(shared(adapter(0, 0, dz), panel), `the adapter ${dz} mm out of its cup`);
    near(L.w, s.plugW + 2 * c);
    near(L.end, s.d / 2 + s.plugLen + c);
    const [z0, z1] = [s.panelT + 0.05, L.back - 0.05];
    empty(shared(probe(s.d / 2 + s.plugLen, -L.w / 2 + 0.05, z0, L.end + 10, L.w / 2 - 0.05, L.back + 1), panel), "the slot, open past the plug's end");
    for (const side of [-1, 1]) {
      const [y0, y1] = [side * (L.w / 2 + 0.05), side * (L.armW / 2 - 0.05)];
      const wall = probe(L.outR + 0.5, Math.min(y0, y1), z0, L.end - 0.05, Math.max(y0, y1), z1);
      near(shared(wall, panel), vol(wall), 1e-6);
      const past = side * (L.armW / 2 + 0.05);
      empty(shared(probe(L.outR + 0.5, Math.min(past, 2 * past), z0, L.end - 0.05, Math.max(past, 2 * past), z1), panel), 'past its wall');
    }
  });

  test('laid on its outer face, the panel prints without supports, and the cap on its bottom face: what faces down in either, the flanks of the cup’s thread and the cap’s and the chamfers round the window and the cap’s bottom, does so at 45°, material over each and none under it', () => {
    /**
     * Where material starts up a column along -x, `rho` out from the axis, from 0.3 under `z` to 0.5
     * over it: `z`, if it is there over the column's middle and not under it. A column crosses the
     * face it finds: the kernel judges a box that crosses none by a point in it, which it can get
     * wrong inside a thread's twisted faces.
     */
    const W = 0.05;
    const starts = (shape: Shape3D, rho: number, z: number) => z + 0.5 - shared(probe(-rho - W / 2, -W / 2, z - 0.3, -rho + W / 2, W / 2, z + 0.5), shape) / W ** 2;
    const at = (shape: Shape3D, rho: number, z: number, what: string) => {
      const found = starts(shape, rho, z);
      assert.ok(Math.abs(found - z) < 0.01, `${what}, ${rho} mm out, starts at ${found}, not ${z}`);
    };
    // Along -x the thread is where it is at z less half a pitch: the cup's comes in as it rises, on
    // its falling flank, and the cap's goes out, on its rising one.
    const flankZ = (kappa: number, from: number, rising: boolean) => {
      const u = rising ? L.flat + kappa * s.depth : 2 * L.flat + s.depth + (1 - kappa) * s.depth;
      return from + ((((u + s.pitch / 2 - from) % s.pitch) + s.pitch) % s.pitch);
    };
    for (const kappa of [1 / 4, 1 / 2, 3 / 4]) {
      // The cup's, a turn up from the panel, out from its crest; the cap's, a half turn up from its bottom, out from its root.
      at(panel, L.r + kappa * s.depth, flankZ(kappa, s.panelT + s.pitch, false), "the cup's thread");
      at(cap, L.capRoot + kappa * s.depth, flankZ(kappa, L.adapterBack + s.pitch / 2, true), "the cap's thread");
      // The chamfers: the window's in from the panel's outer face, the cap's out from inside its root at its bottom face.
      at(panel, s.windowD / 2 + (1 - kappa) * L.windowChamfer, kappa * L.windowChamfer, "the window's chamfer");
      at(cap, L.capRoot - L.capChamfer + kappa * 0.4, L.adapterBack + kappa * 0.4, "the cap's chamfer");
    }
  });

  test('it and its cap clear the frame, the other panels, the pack, the BMS, the SB175 and the cables', () => {
    const round = [
      ...plates,
      ...posts,
      ...panels.filter((part) => part.shape !== panel),
      ...seated,
      ...b.cables(),
      { name: 'bms', shape: b.theBms() },
      { name: 'sb175', shape: b.theSb175() },
    ];
    for (const [shape, what] of [[b.theBtAdapter(), 'the adapter'], [cap, 'its cap']] as const) {
      for (const part of round) if (meet(shape, part.shape)) empty(shared(shape, part.shape), `${what} into ${part.name}`);
    }
  });
});

describe('the printed parts', () => {
  test('the plates and the posts are their closed forms whatever is rebated, as deep as the plates’ edge chamfer or not', () => {
    for (const frame of [{ postRebate: 'none' }, { postRebate: 'bottom' }, { postRebate: 'top', postRebateDepth: 1 }, { postRebateDepth: 2.5, postRebateClearance: 0.35 }] as const) {
      const box = design({}, frame);
      const v = volumes(box);
      for (const part of ['bottomPlate', 'middlePlate', 'topPlate', 'post', 'midPost', 'bmsPost', 'bmsMidPost'] as const) {
        assert.ok(Math.abs(vol(box[part]()) / v[part] - 1) < 1e-9, `${part}, ${JSON.stringify(frame)}: ${vol(box[part]())}, its closed form ${v[part]}`);
      }
    }
  });

  test('are their closed forms, with either end plates: exactly, or a threaded one to its spline\'s tolerance', () => {
    const key = (name: string) => name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
    // The Bluetooth adapter's cup and its cap: a thread's section is a spline through its profile.
    const threaded = ['bms-end-panel', 'bt-cap'];
    for (const box of [b, design({ epAluminium: true, joinerCover: true })]) {
      const v = volumes(box) as Record<string, number>;
      for (const part of printables(box)) near(vol(part.shape()), v[key(part.name)]!, threaded.includes(part.name) ? 1e-6 : 1e-9);
    }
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
  ['pads of no thickness', { packPocketPadT: 0 }, /packPocketPadT must be positive/],
  ['foam no thicker than the squeezed pads', { packPocketPadFoamT: 2 }, /packPocketPadFoamT must be more than packPocketPadT/],
  ['a pocket into the corner posts', { postPackGap: 0.4 }, /the pack pocket reaches a post or the plate edge/],
  ['nuts nearer the posts than postNutGap', { postNutGap: 3 }, /a rod's nut, washer or disc springs come within postNutGap of the posts/],
  ['washers nearer the posts than postNutGap', { rodWasherD: 13 }, /a rod's nut, washer or disc springs come within postNutGap of the posts/],
  ['disc springs nearer the posts than postNutGap', { rodDiscD: 13.5 }, /a rod's nut, washer or disc springs come within postNutGap of the posts/],
  ['rods nearer the posts than postRodGap', { postRodGap: 6 }, /a rod comes within postRodGap of the posts/],
  ['a pack into the end grooves', { packMarginLow: 3 }, /the pack or its pocket reaches a panel groove/],
  ['a pack into the far end grooves', { packMarginHigh: 2 }, /the pack or its pocket reaches a panel groove/],
  ['grooves meeting through the middle plate', {}, /panel grooves on both faces of the middle plate/, { panelGrooveDepth: 8 }],
  ['a BMS taller than its bay', { bmsThickness: 67 }, /the BMS is thicker than its bay is tall/],
  ['a BMS into the mid-span posts', { bmsWidth: 210 }, /the BMS runs into the posts/],
  ['a BMS case wider than its boots', { bmsBodyWidth: 160 }, /the BMS's case does not fit its terminal boots and brackets/],
  ['a BMS case shorter than its boots', { bmsBodyLength: 90 }, /the BMS's case does not fit its terminal boots and brackets/],
  ['BMS brackets out past its boots', { bmsHoleSpacingW: 148 }, /mounting pattern runs under its case or off its brackets/],
  ['BMS mounting holes under its case', { bmsHoleSpacingW: 98 }, /mounting pattern runs under its case or off its brackets/],
  ['a BMS mounting pattern off its far end', { bmsHoleSpacingL: 215 }, /mounting pattern runs under its case or off its brackets/],
  ['BMS cables into its case', { bmsCableXOff: 55 }, /B- and P- cables run into its case or out past its terminal boots/],
  ['BMS cables out past its boots', { bmsCableD: 18 }, /B- and P- cables run into its case or out past its terminal boots/],
  ['a BMS balance socket off its far end', { bmsBalanceSocketXOff: 46 }, /balance socket runs off its far end/],
  ['BMS studs outside their boots', { bmsCableReach: 400 }, /the BMS's B- and P- cables' reaches put their studs outside their terminal boots/],
  ['BMS power holes narrower than its cables', { bmsPowerHoleD: 14 }, /the BMS's power holes are narrower than its B- or the SB175's \+/],
  ['BMS mounting holes outside the pocket', { rodNutWall: 2.5, bmsWidth: 203, bmsHoleSpacingW: 194 }, /mounting holes fall outside the pack pocket/],
  ['BMS mounting holes too small for their bolts', { bmsBoltHoleD: 2.9 }, /the BMS's mounting holes do not pass an M3 bolt, or pass its nut too/],
  ['BMS mounting holes their nuts go through', { bmsBoltHoleD: 5.5 }, /the BMS's mounting holes do not pass an M3 bolt, or pass its nut too/],
  ['BMS nuts out of their pockets', { bmsNutPocketDepth: 2 }, /the BMS's bolts' nuts stand out of their pockets in the middle plate, or the pockets go through it/],
  ['BMS nut pockets through the middle plate', { bmsNutPocketDepth: 8 }, /the BMS's bolts' nuts stand out of their pockets in the middle plate, or the pockets go through it/],
  ['BMS bolts too short for their nuts', { bmsBoltLength: 10 }, /the BMS's bolts stop short of two threads past their nuts/],
  ['BMS bolts too short for a thicker plate', {}, /the BMS's bolts stop short of two threads past their nuts/, { plateThickness: 18 }],
  ['BMS bolts too long', { bmsBoltLength: 25 }, /the BMS's bolts reach too far into the pack bay/],
  ['a BMS cable hole outside the pocket', { bmsPowerHoleSetback: 50 }, /a BMS cable hole falls outside the pack pocket/],
  ['a BMS cable hole over an end plate', { bmsPowerHoleSetback: 30 }, /a hole in the middle plate opens onto an end plate/],
  ['a BMS cable hole under its body', { bmsBalanceHoleSetback: 5 }, /a BMS cable hole opens under the BMS/],
  ['an SB175 nose longer than its housing', { sb175NoseLen: 80 }, /the SB175's nose does not fit its housing/],
  ['an SB175 nose taller than its housing', { sb175NoseH: 26 }, /the SB175's nose does not fit its housing/],
  ['an SB175 too narrow for its lobes', { sb175BodyW: 25 }, /the SB175's housing is too small for its web and its two lobes/],
  ['SB175 holes into its nose', { sb175RearOffset: 50 }, /the SB175's mounting holes run off its web or into its nose/],
  ['SB175 holes off its rear', { sb175RearOffset: 2 }, /the SB175's mounting holes run off its web or into its nose/],
  ['an SB175 hole wider than its nut', { sb175HoleD: 11 }, /the SB175's mounting holes run off its web or into its nose/],
  ['an SB175 into the corner posts', { sb175BodyW: 220 }, /the SB175 runs into a post, a side panel or a column/],
  ['an SB175 nose short of the end panel', { sb175EdgeMargin: 10 }, /the SB175's nose does not pass out through the BMS bay's end panel/],
  ['an SB175 housing into the end panel', { sb175EdgeMargin: -22 }, /the SB175's nose .* or its housing runs into the panel/],
  ['an SB175 notch through the end panel', { sb175PanelClearance: 45 }, /the notch for the SB175's nose cuts the BMS bay's end panel through/],
  ['a negative SB175 notch clearance', { sb175PanelClearance: -1 }, /the notch for the SB175's nose cuts the BMS bay's end panel through/],
  ['an SB175 web standing out past its lobes', { sb175WebInset: -1 }, /the SB175's housing is too small for its web and its two lobes/],
  ['an SB175 with no web', { sb175WebInset: 11 }, /the SB175's housing is too small for its web and its two lobes/],
  ["SB175 bolts' heads out of the top plate", { sb175CounterboreDepth: 7 }, /the SB175's bolts' heads stand out of the top plate, or their counterbores go through it/],
  ['SB175 counterbores through the top plate, bridging and all', { sb175CounterboreDepth: 15.7 }, /the SB175's bolts' heads stand out of the top plate, or their counterbores go through it/],
  ['SB175 bolts too short for their nuts', { sb175BoltLength: 35 }, /the SB175's bolts stop short of two threads past their nuts/],
  ['SB175 bolts too short for a flush web', { sb175WebInset: 0 }, /the SB175's bolts stop short of two threads past their nuts/],
  ['SB175 bolts too long', { sb175BoltLength: 45 }, /the SB175's bolts come down onto the BMS/],
  ['SB175 bolts onto the BMS in a lower bay', { bmsBayHeight: 62 }, /the SB175's bolts come down onto the BMS/],
  ['an SB175 housing onto the BMS', { bmsBayHeight: 57 }, /the SB175's housing comes down onto the BMS/],
  // The column hardware.
  ['a joiner longer than the column', { joinerLength: 310 }, /joinerLength must be positive and fit in the column, bottom plate to top plate/],
  ['column bolts into each other', { columnBoltLength: 170 }, /the column bolts run into each other/],
  ['a column bolt that stops in its plate', { columnBoltLength: 12, bmsColumnBoltLength: 300 }, /a column bolt stops short of a nut's thickness past its plate/],
  ['column bolts too short to meet in the joiner', { columnBoltLength: 150 }, /the column bolts are too short to meet in the joiner/],
  // The joiners' covers (src/column.ts).
  ['a joiner cover with too thin a wall', { joinerCover: true, joinerCoveredAf: 7.5 }, /the joiner cover's wall is too thin to print/],
  ['a joiner cover over a joiner its cap would not stop', { joinerCover: true, joinerCoveredAf: 5.3 }, /the covered joiner is no wider than the bolt's hole through its cover's cap/],
  ['a joiner cover tighter than its channel', { joinerCover: true, joinerCoverClearance: -0.1 }, /the joiner cover's fits must be non-negative/],
  ['a joiner cover tighter than its joiner', { joinerCover: true, joinerCoverFit: -0.1 }, /the joiner cover's fits must be non-negative/],
  ['a joiner cover with a cap all chamfer', { joinerCover: true, joinerCoverCap: 0.4 }, /the joiner cover's cap is no thicker than the chamfer round it/],
  ['a covered joiner longer than the column, its cap and all', { joinerCover: true, joinerLength: 304 }, /joinerLength must be positive and fit in the column, bottom plate to top plate/],
  // The hand grabs.
  ['a hand grab of no wall', { grabWall: 0 }, /grabLength, grabHeight and grabWall must be positive, and grabRibCount a whole number, at least 2/],
  ['a hand grab of one rib', { grabRibCount: 1 }, /grabLength, grabHeight and grabWall must be positive, and grabRibCount a whole number, at least 2/],
  ['a hand grab of part of a rib', { grabRibCount: 4.5 }, /grabLength, grabHeight and grabWall must be positive, and grabRibCount a whole number, at least 2/],
  ['a hand grab as deep as it is tall', { grabDepth: 40 }, /the hand grab's ceiling ends inside the panel, or its floor, risen at 45°, meets it before its roof/],
  ['a hand grab ceiling ending inside the panel', { grabDepth: 2 }, /the hand grab's ceiling ends inside the panel, or its floor, risen at 45°, meets it before its roof/],
  ['a hand grab edge chamfered through its wall', { grabEdge: 4 }, /grabEdge must be non-negative, at most grabWall and less than grabDepth/],
  ['hand grab ribs into each other', { grabRibCount: 50 }, /the hand grab's ribs run into each other/],
  ['a hand grab into the posts', { grabLength: 130 }, /a hand grab runs into a post/],
  ['a hand grab up against the top plate', { grabTop: 3 }, /the hand grab's cup comes up to the top plate/],
  ['a hand grab down into the middle plate', { grabTop: 24 }, /the hand grab runs down into the middle plate/],
  ['a hand grab cup into the BMS', { grabTop: 4, grabHeight: 48, grabDepth: 40 }, /a hand grab's cup runs into the BMS, the SB175 or the Bluetooth adapter's cup/],
  // The Bluetooth adapter's holder (src/bluetooth.ts).
  ['a Bluetooth adapter cup of no wall', { btWall: 0 }, /the Bluetooth adapter's sizes, its plug's, the window, the cup's wall, its thread and the cap must be positive, and their fits non-negative/],
  ['a Bluetooth adapter plug wider than the adapter', { btPlugWidth: 40 }, /the Bluetooth adapter's plug is wider or thicker than the adapter/],
  ['a Bluetooth adapter thread with no flat', { btThreadDepth: 1.5 }, /the Bluetooth adapter's thread is too deep for its pitch: its 45° flanks leave no flat/],
  ["a Bluetooth adapter cap's thread short of the cup's", { btThreadClearance: 1.1 }, /the Bluetooth adapter's cap's thread does not reach into the cup's/],
  ['a Bluetooth adapter window as wide as the adapter', { btWindowD: 38 }, /the window over the Bluetooth adapter is not narrower than the adapter/],
  ['a Bluetooth adapter thread too steep to hold', { btThreadPitch: 40 }, /the Bluetooth adapter's thread is too steep to hold/],
  ['a Bluetooth adapter cap of less than a turn', { btCapHeight: 2 }, /the Bluetooth adapter's cap must take at least a turn of its thread/],
  ["a Bluetooth adapter plug ending inside its cup's wall", { btPlugLength: 2 }, /the Bluetooth adapter's plug ends inside its cup's wall/],
  ['a Bluetooth adapter cup taller than the BMS bay', { btDiameter: 60, btWindowD: 50 }, /the Bluetooth adapter's cup is taller than the BMS bay/],
  ['a Bluetooth adapter cup into a post', { btOffset: 70 }, /the Bluetooth adapter's cup runs into a post or a lip, or off its panel/],
  ['a Bluetooth adapter cup into the BMS', { btThickness: 60 }, /the Bluetooth adapter's cup or its cap runs into the BMS/],
  ['a Bluetooth adapter cap into the BMS', { btCapHeight: 50 }, /the Bluetooth adapter's cup or its cap runs into the BMS/],
  // The heavy cables (src/wiring.ts).
  ['an odd number of cells, for a 4S BMS', { stackCellCount: 5, stackLenMax: 364 }, /the pack's positive comes out on the BMS's B- side/],
  ['a B- too short for the pack', { bmsCableReachBack: 90 }, /the BMS's B- does not reach the pack's negative/],
  ['a B- longer than any route', { bmsCableReachBack: 140 }, /the BMS's B- is longer than any route to the pack's negative/],
  ['a B- that could only cross a BMS nut', { bmsCableReachBack: 115 }, /the BMS's B- finds no way to the pack's negative .* clears a BMS bolt's nut/],
  ['a B- with no slack to clear a nut', { bmsCableSlack: 1 }, /the BMS's B- finds no way to the pack's negative .* clears a BMS bolt's nut/],
  ['busbars too tall for the B- to cross', { stackBusbarHeight: 17 }, /the BMS's B- finds no way to the pack's negative .* clears a busbar/],
  ['studs taller than the cables are routed over', { stackBusbarHeight: 12 }, /the busbars, their loops or the studs through them stand taller over the terminals than stackBusbarHeight/],
  ['busbar loops taller than the cables are routed over', { stackBusbarLoopR: 13 }, /the busbars, their loops or the studs through them stand taller over the terminals than stackBusbarHeight/],
  ['leads too stiff for the B- to drop and turn', { bmsCableBendR: 60 }, /the BMS's B- (has no room to drop|does not reach)/],
  ['an SB175 + run under the plate into the busbars', { bmsPowerHoleSetback: 19 }, /the SB175's \+ runs into a busbar/],
  ['an SB175 + lug too long to turn to the fuse', { sb175LugLen: 60 }, /the SB175's \+ bends tighter than it may/],
  ['an SB175 + wider than the B+ hole', { bmsPowerHoleD: 16 }, /the SB175's \+ runs into the middle plate/],
  ['an SB175 - lug too long to turn onto the P-', { sb175LugLen: 100 }, /the SB175's - bends tighter than it may/],
  ['an SB175 - coming out too far back to reach the P-', { sb175BodyLen: 180 }, /the SB175's - cannot reach the BMS's P- on its top/],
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

  test('its depth is the pack, as far as it reaches past each end plate with its longest stack, and a margin each end', () => {
    near(b.pack.packLen, g.stackLenMax + 2 * b.pack.reach);
    near(D, b.pack.packLen + g.packMarginLow + g.packMarginHigh);
  });

  test('a longer stack makes a longer box', () => {
    const longer = design({ cellThickness: g.cellThickness + 1, stackLenMax: g.stackLenMax + g.stackCellCount });
    near(longer.frame.params.boxDepth, D + g.stackCellCount);
  });

  test('a shorter stack leaves it as it is, its end plates, pockets and rods where they were, the shims taking up the rest', () => {
    // The thinnest cells EVE's tolerance allows.
    const thin = design({ cellThickness: 71 });
    near(thin.frame.params.boxDepth, D);
    near(thin.frame.params.boxWidth, W);
    for (const [q, r] of [
      [thin.channelRect, b.channelRect],
      [thin.bottomPocket.channel, b.bottomPocket.channel],
      ...thin.slotRects.map((rect, i) => [rect, b.slotRects[i]!] as const),
      ...thin.bottomPocket.slots.map((rect, i) => [rect, b.bottomPocket.slots[i]!] as const),
      [thin.packAt, b.packAt],
    ]) {
      q.forEach((v, i) => near(v, r[i]!));
    }
    near(thin.pack.rodLen, b.pack.rodLen);
    near(thin.pack.takeUp, b.pack.takeUp + g.stackCellCount / 2);
    // Its end plates where the built pack's are, and the whole pack in the built box's pockets.
    const ends = (parts: readonly BatteryBoxPart[]) => getBounds(all(parts.filter((part) => part.name.startsWith('end-plate-')).map((part) => part.shape)));
    const [q, r] = [ends(thin.seatedPack()), ends(seated)];
    for (const k of ['xMin', 'xMax', 'yMin', 'yMax', 'zMin', 'zMax'] as const) near(q[k], r[k]);
    const pack = all(thin.seatedPack().map((part) => part.shape));
    for (const plate of plates) empty(shared(plate.shape, pack), `${plate.name} into the shorter stack's pack`);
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
    const [n, nRod] = [g.stackCellCount, b.pack.rodCentres.length];
    assert.equal(qty('end-plate'), 2);
    assert.equal(qty('aluminium-end-plate'), undefined);
    assert.equal(qty('end-plate-cap'), undefined);
    assert.equal(qty('cassette'), n);
    assert.equal(qty('cell'), n);
    assert.equal(qty('separator'), n + 1);
    assert.ok(b.pack.takeUp > 0);
    assert.equal(qty('shim'), 2);
    assert.equal(qty('rod'), nRod);
    assert.equal(qty('rod-nut'), 2 * nRod);
    assert.equal(qty('disc-spring'), 2 * nRod * g.rodDiscCount);
    assert.equal(qty('cassette-pad'), 2 * n);
    assert.equal(qty('end-plate-pad'), 2);
    assert.equal(qty('busbar'), n - 1);
    assert.equal(qty('busbar-nut'), 2 * (n - 1));
  });

  test('gives both pads the foam to buy, packPocketPadFoamT thick, and packPocketPadT squeezed; the foam moves nothing in the box', () => {
    const mm = (v: number) => `${Number(v.toFixed(2))} mm`;
    const pads = ['cassette-pad', 'end-plate-pad'];
    const thicker = design({ packPocketPadFoamT: g.packPocketPadFoamT + 1 });
    for (const box of [b, thicker]) {
      const { packPocketPadFoamT: foam, packPocketPadT: squeezed } = box.params;
      for (const part of pads) {
        const { note } = box.bom().find((row) => row.part === part)!;
        assert.ok(note.startsWith('EPDM foam strip, ') && note.includes(`${mm(foam)} thick, squeezed to ${mm(squeezed)}`), note);
      }
    }
    assert.deepEqual([thicker.boxHeight, thicker.midZ, thicker.packAt], [b.boxHeight, b.midZ, b.packAt]);
    const others = (box: typeof b) => box.bom().filter((row) => !pads.includes(row.part));
    assert.deepEqual(others(thicker), others(b));
  });

  test('lists no shims where the stack is as long as it may be', () => {
    // Cells as thick as stackLenMax allows.
    const full = design({ cellThickness: g.cellThickness + (2 * b.pack.takeUp) / g.stackCellCount });
    assert.equal(full.pack.takeUp, 0);
    assert.equal(full.bom().find((row) => row.part === 'shim'), undefined);
  });

  test('lists aluminium end plates and their caps in place of the printed ones, the flat plate the better buy, the machined one stiffer', () => {
    for (const [v, note] of [
      [design({ epAluminium: true }), /the better buy/],
      [design({ epAluminium: true, epAluminiumThickness: 12 }), /stiffer than a flat plate, for the cost of the machining/],
    ] as const) {
      const vRows = v.bom();
      const vQty = (part: string) => vRows.find((row) => row.part === part)?.qty;
      assert.equal(vQty('end-plate'), undefined);
      assert.equal(vQty('aluminium-end-plate'), 2);
      assert.equal(vQty('end-plate-cap'), 2);
      assert.ok(note.test(vRows.find((row) => row.part === 'aluminium-end-plate')!.note), `${note}`);
    }
  });

  test('lists the covers, one a joiner, only with joiners narrower than their channel, and the joiners at their own size', () => {
    const joinerNote = (box = b) => box.bom().find((row) => row.part === 'joiner')!.note;
    assert.equal(qty('joiner-cover'), undefined);
    assert.ok(joinerNote().includes(`${p.joinerAcrossFlats} mm across the flats`), joinerNote());
    const covered = design({ joinerCover: true });
    assert.equal(covered.bom().find((row) => row.part === 'joiner-cover')?.qty, nCol);
    assert.equal(covered.bom().find((row) => row.part === 'joiner')?.qty, nCol);
    assert.ok(joinerNote(covered).includes(`${g.joinerCoveredAf} mm across the flats`), joinerNote(covered));
  });

  test('counts the frame from its layout', () => {
    assert.equal(nCol, 6);
    assert.equal(qty('post'), 4);
    assert.equal(qty('mid-post'), 2);
    assert.equal(qty('bms-post'), 4);
    assert.equal(qty('bms-mid-post'), 2);
    // The pack bay's: one end panel carrying the rating plate, under the SB175.
    assert.equal(qty('pack-rating-panel'), 1);
    assert.equal((qty('pack-end-panel') ?? 0) + (qty('pack-rating-panel') ?? 0) + (qty('pack-side-panel') ?? 0), b.frame.wallRects.length);
    // A lettering for each lettered panel, printed with it.
    assert.equal(qty('pack-rating-lettering'), 1);
    assert.equal(qty('bms-sb175-lettering'), 1);
    // The BMS bay's: one end panel notched for the SB175's nose.
    assert.equal(qty('bms-sb175-panel'), 1);
    assert.equal((qty('bms-end-panel') ?? 0) + (qty('bms-sb175-panel') ?? 0) + (qty('bms-side-panel') ?? 0), b.frame.wallRects.length);
    assert.equal(qty('column-bolt'), nCol);
    assert.equal(qty('bms-column-bolt'), nCol);
    assert.equal(qty('joiner'), nCol);
  });

  test('measures the rods and the column hardware from the geometry', () => {
    const length = (part: string) => rows.find((row) => row.part === part)!.length!;
    near(length('rod'), b.pack.rodLen);
    near(b.pack.rodLen, g.stackLenMax + 2 * b.pack.rodReach);
    // Each column, head seat to head seat: the bolts' tips apart, each a nut's thickness into the joiner.
    // The heads seat where the counterbores' full width stops, on their bridging layers.
    const run = b.boxHeight - 2 * (p.counterboreDepth - p.bridgeLayers * p.bridgeLayerHeight);
    const pair = length('column-bolt') + length('bms-column-bolt');
    const [shortest, longest] = [run - g.joinerLength + 2 * isoNut(p.boltDiameter).thickness, run];
    assert.ok(pair >= shortest && pair <= longest, `the column bolts are ${pair} together, outside ${shortest} to ${longest}`);
    // Each bolt's note gives the range a pair may take.
    const mm = (v: number) => `${Number(v.toFixed(2))} mm`;
    for (const part of ['column-bolt', 'bms-column-bolt']) assert.ok(rows.find((row) => row.part === part)!.note.includes(`${mm(shortest)} to ${mm(longest)} together`), part);
  });

  test("measures the BMS's bolts from its brackets, through the nuts in their pockets under the middle plate", () => {
    const row = rows.find((q) => q.part === 'bms-bolt')!;
    assert.equal(row.qty, b.bmsBoltHoles.length);
    near(row.length!, g.bmsBoltLength);
    for (const name of ['bms-bolt', 'bms-nut']) assert.equal(b.bmsHardware().filter((part) => part.name.startsWith(`${name}-`)).length, row.qty, name);
    const mm = (v: number) => `${Number(v.toFixed(2))} mm`;
    assert.ok(row.note.includes(`M3 cap screw, ${mm(g.bmsBoltLength)} under the head, and nut`), row.note);
    assert.ok(row.note.includes(`any from ${mm(b.bmsBoltLen[0])} to ${mm(b.bmsBoltLen[1])} passes the nut`), row.note);
  });

  test("measures the SB175's bolts from the top plate, through the nut under the housing and short of the BMS", () => {
    const row = rows.find((q) => q.part === 'sb175-bolt')!;
    assert.equal(row.qty, b.sb175Holes.length);
    near(row.length!, g.sb175BoltLength);
    for (const name of ['sb175-bolt', 'sb175-washer', 'sb175-nut']) assert.equal(b.sb175Hardware().filter((part) => part.name.startsWith(`${name}-`)).length, row.qty, name);
    // From its seat in its counterbore, the longest ends at the BMS's top; the note gives the range.
    near(b.boxHeight - b.sb175HeadSeat - b.sb175BoltLen[1], b.bmsFloorZ + g.bmsThickness);
    const mm = (v: number) => `${Number(v.toFixed(2))} mm`;
    assert.ok(row.note.includes(`any from ${mm(b.sb175BoltLen[0])} to ${mm(b.sb175BoltLen[1])} passes the nut`), row.note);
    // Where the nut goes is said: the hex pocket it would drop into holds nothing.
    assert.match(row.note, /nut and a washer under the housing against its web, not in its hex pocket/);
  });

  test("fastens every lug: a nut on each of the pack's two ends, a bolt through the fuse's far tab, and the BMS's P- and the SB175's - lug on lug", () => {
    const note = (part: string) => rows.find((row) => row.part === part)!.note;
    // The pack's ends are the terminals no busbar takes: the B-'s lug on the one, the fuse on the other.
    const ends = [b.wiring.negative, b.wiring.positive];
    assert.equal(qty('busbar-nut'), 2 * b.wiring.busbars.length);
    assert.equal(qty('terminal-nut'), ends.length);
    // A nut on every terminal's stud, done up no tighter than EVE allows.
    assert.equal(qty('busbar-nut')! + qty('terminal-nut')!, 2 * g.stackCellCount);
    for (const part of ['busbar-nut', 'terminal-nut']) assert.ok(note(part).includes(`no tighter than ${g.cellTerminalTorque} N·m`), part);
    // The SB175's + on the fuse.
    assert.equal(qty('fuse-bolt'), 1);
    near(rows.find((row) => row.part === 'fuse-bolt')!.length!, g.fuseBoltLength);
    // And a bolt where the two lugs meet.
    assert.ok(b.wiring.junction);
    assert.equal(qty('lug-bolt'), 1);
    assert.match(note('lug-bolt'), /insulate the joint/);
  });

  test('takes one fuse, its rating named, its spacer, and its holder and lid to print', () => {
    for (const part of ['fuse', 'fuse-spacer', 'fuse-holder', 'fuse-lid']) assert.equal(qty(part), 1, part);
    assert.match(rows.find((row) => row.part === 'fuse')!.note, new RegExp(`MEGA.* ${g.fuseRating} A.* M6 .*${g.fuseCurrent} A continuously`));
    // As many of each as the box draws.
    for (const part of b.fuseParts().filter((q) => !q.name.includes('nut'))) assert.ok(qty(part.name), part.name);
  });

  test("takes the Bluetooth adapter's cap, and nothing to fasten it", () => {
    assert.deepEqual(
      rows.filter((row) => row.part.startsWith('bt-')).map((row) => [row.part, row.qty]),
      [['bt-cap', 1]],
    );
  });

  test("measures the SB175's cables along their routes, housing to lug", () => {
    const length = (part: string) => rows.find((row) => row.part === part)!.length!;
    assert.equal(qty('sb175-plus-cable'), 1);
    assert.equal(qty('sb175-minus-cable'), 1);
    near(length('sb175-plus-cable'), cableLength(b.wiring.routes.bPlus));
    near(length('sb175-minus-cable'), cableLength(b.wiring.routes.sbMinus));
    // Each no shorter than straight from its housing's rear to its lug.
    for (const [part, c] of [['sb175-plus-cable', b.wiring.routes.bPlus], ['sb175-minus-cable', b.wiring.routes.sbMinus]] as const) {
      const [a, z] = [c.points[0]!, c.points[c.points.length - 1]!];
      assert.ok(length(part) >= Math.hypot(a[0] - z[0], a[1] - z[1], a[2] - z[2]), part);
    }
  });
});
