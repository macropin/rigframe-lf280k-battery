/**
 * The pack's wiring: where its negative and positive are, its busbars, and the four heavy cables
 * through the box (./cables.ts):
 *
 *   - the BMS's B-, turned round in its boot, back along its side of the case and down through a
 *     slot in the middle plate beside it, then under the plate across the cells to the pack's
 *     negative;
 *   - its P-, turned round too, up beside the case and over onto its top, back towards its
 *     connector end;
 *   - the SB175's -, out of its housing's rear under the top plate and along the BMS's top to meet
 *     the P-, lug on lug;
 *   - the SB175's +, out of its housing's rear onto the BMS's top, turned back across it to the
 *     B- side and over its connector end, down through a hole in the middle plate, and across the
 *     first cell to the fuse on the pack's positive (./fuse.ts).
 *
 * The pack's negative is on its last cell, at the BMS's far end, on its P- side; its positive on
 * its first cell, at the connector end. The cells' terminals alternate, so in series the busbars
 * do too, and with an even number of cells both ends come out on the same side.
 *
 * A lead cannot be cut, so the B- and the P- each take a route as long as it is: the P- turns onto
 * the BMS's top as far back as its length takes it, and the B-'s lug turns on the pack's negative
 * until its route clears everything, up to `leadSlack` shorter than the lead. The SB175's two are
 * cut to their routes. Every check throws a `DesignError` naming what to change.
 */
import { check, type Rect } from 'rigframe';

import { bmsBlocks, bmsBootEnds, bmsCableLength, bmsCableZ, type BmsSpec } from './bms.js';
import { cableFits, cableGap, cableHits, cableLength, crossing, legSpare, solve, type Cable, type Obstacle, type Point } from './cables.js';
import { busbarSides } from './pack.js';

type Vec2 = readonly [number, number];

/** A hole through a plate, in plan: its centre, its width, and its length along the box (its width, if round). */
export interface PlateHole {
  readonly at: Vec2;
  readonly d: number;
  readonly len?: number;
}

/** Whether a point in plan is inside a hole, round or long. */
export function inHole(h: PlateHole, x: number, y: number): boolean {
  const half = Math.max(0, ((h.len ?? h.d) - h.d) / 2);
  const dy = Math.max(0, Math.abs(y - h.at[1]) - half);
  return Math.hypot(x - h.at[0], dy) < h.d / 2;
}

export interface WiringSpec {
  readonly bms: BmsSpec;
  /** The middle of the BMS's connector end, on the BMS bay's floor. */
  readonly bmsAt: Point;
  /** The BMS's B- and P- leads: their tightest bend at the centreline, each one's lug, and the most a lead may be longer than its route. */
  readonly leadBendR: number;
  readonly leadLug: number;
  readonly leadSlack: number;
  /** The SB175's cables: their diameter, tightest bend and lug, its palm's width and thickness, and where each comes out of its housing's rear, + then -. */
  readonly sbD: number;
  readonly sbBendR: number;
  readonly sbLug: number;
  readonly sbLugW: number;
  readonly sbLugT: number;
  readonly sbEntries: readonly [Point, Point];
  /** The SB175's housing, hung under the top plate: its block's two corners. */
  readonly sbHousing: readonly [Point, Point];
  /** The top plate's top face and underside; the middle plate's top face, its underside, and the pocket's ceiling in it. */
  readonly topFace: number;
  readonly topZ: number;
  readonly midTop: number;
  readonly midZ: number;
  readonly ceiling: number;
  /** Where the middle plate's underside is the pocket's ceiling, in plan. */
  readonly pocket: (x: number, y: number) => boolean;
  /** The middle plate's other holes: the B+ hole first. */
  readonly bPlusHole: PlateHole;
  readonly midHoles: readonly PlateHole[];
  /** The cells: their centres along the box, their terminals across it (B- side first), the terminals' radius and tops, and their bodies' block. */
  readonly cellYs: readonly number[];
  readonly terminalXs: readonly [number, number];
  readonly terminalR: number;
  readonly terminalTop: number;
  readonly cells: readonly [Point, Point];
  /** The busbars and the terminals' studs through them: their height over the terminals. */
  readonly stackBusbarHeight: number;
  /** The hole in each lug, over a stud. */
  readonly lugHole: number;
  /** The fuse on the pack's positive: where the SB175's + lug lies on it, under its hole; and the block its holder takes up. */
  readonly fuseLug: Point;
  readonly fuseHolder: readonly [Point, Point];
  /** Blocks every cable must clear: the end plates, the posts and the wall panels. */
  readonly blocks: readonly Obstacle[];
  /** The BMS's mounting bolts: the nut under each, round its corners, and how far it hangs under the pocket's ceiling; the head over each, and its reach up. */
  readonly bolts: readonly Vec2[];
  readonly nutR: number;
  readonly nutDrop: number;
  readonly headR: number;
}

/** A terminal on the pack: its cell and its place. */
export interface Terminal {
  readonly cell: number;
  readonly at: Point;
}

/**
 * The pack's two ends: its negative on its last of `n` cells, its positive on its first. The P- is
 * at +x, and the terminals on that side are the second of `terminalXs`.
 */
export function packEnds(n: number, terminalXs: readonly [number, number], cellYs: readonly number[], top: number) {
  const terminal = (cell: number, pSide: boolean): Terminal => ({ cell, at: [terminalXs[pSide ? 1 : 0], cellYs[cell]!, top] });
  const negative = terminal(n - 1, true);
  const positive = terminal(0, n % 2 === 0);
  check(
    positive.at[0] === negative.at[0],
    "the pack's positive comes out on the BMS's B- side, where the SB175's + cable cannot reach it: the BMS is 4S (stackCellCount)",
  );
  return { terminal, negative, positive };
}

/** A BMS lead's lug's palm, drawn as thick as this and as wide as its cable. */
const LEAD_PALM_T = 3;

const rad = (deg: number) => (deg * Math.PI) / 180;

/**
 * The two corners of a bend from level `from`, heading along `dir` (level and of unit length), to
 * level again `dz` higher: an S of two arcs of radius `r`, or, if it drops further than they can,
 * two quarter turns with a plumb run between.
 */
function sBend(from: Point, dir: Vec2, dz: number, r: number): [Point, Point] {
  const step = (p: Point, k: number, z: number): Point => [p[0] + dir[0] * k, p[1] + dir[1] * k, z];
  if (Math.abs(dz) >= 2 * r) {
    const a = step(from, r, from[2]);
    return [a, [a[0], a[1], from[2] + dz]];
  }
  const beta = Math.acos(1 - Math.abs(dz) / (2 * r));
  const t = r * Math.tan(beta / 2);
  const a = step(from, t, from[2]);
  return [a, step(a, 2 * t * Math.cos(beta), from[2] + dz)];
}

export function wiring(w: WiringSpec) {
  const s = w.bms;
  const n = w.cellYs.length;
  const [bx, by, bz] = w.bmsAt;
  const { terminal, negative, positive } = packEnds(n, w.terminalXs, w.cellYs, w.terminalTop);
  /** Each busbar, cell `i` to `i + 1`, on the side the series takes it (./pack.ts). */
  const busbars = busbarSides(n).map((side, i) => terminal(i, side > 0));

  // --- what the cables must clear ---------------------------------------------------------------

  const r = w.terminalR;
  const box = (name: string, a: Point, b: Point, lugOn = false): Obstacle => ({ name, block: [a, b], lugOn });
  const bmsParts: Obstacle[] = bmsBlocks(s).map((b) =>
    box(`the BMS's ${b.name}`, [bx + b.from[0], by + b.from[1], bz + b.from[2]], [bx + b.to[0], by + b.to[1], bz + b.to[2]]),
  );
  const hardware: Obstacle[] = w.bolts.flatMap((at): Obstacle[] => [
    { name: "a BMS bolt's nut", upright: { at, r: w.nutR, z: [w.ceiling - w.nutDrop, w.ceiling] } },
    { name: "a BMS bolt's head", upright: { at, r: w.headR, z: [bz, bz + s.h] } },
  ]);
  const pack: Obstacle[] = [
    box('the cells', w.cells[0], w.cells[1]),
    ...w.cellYs.flatMap((y) =>
      w.terminalXs.map((x): Obstacle => ({ name: 'a terminal', upright: { at: [x, y], r, z: [w.cells[1][2], w.terminalTop] }, lugOn: true })),
    ),
    ...busbars.map((q) =>
      box('a busbar', [q.at[0] - r, q.at[1] - r, w.terminalTop], [q.at[0] + r, w.cellYs[q.cell + 1]! + r, w.terminalTop + w.stackBusbarHeight]),
    ),
    ...[negative, positive].map(
      (q): Obstacle => ({ name: 'a terminal', upright: { at: [q.at[0], q.at[1]], r, z: [w.terminalTop, w.terminalTop + w.stackBusbarHeight] }, lugOn: true }),
    ),
    box('the fuse holder', w.fuseHolder[0], w.fuseHolder[1], true),
  ];
  /** The middle plate with its holes, the B-'s slot among them once its route has made it. */
  const middle = (holes: readonly PlateHole[]): Obstacle[] => [
    { name: 'the middle plate', slab: { z: [w.midZ, w.ceiling], solid: (x, y) => !w.pocket(x, y) && !holes.some((h) => inHole(h, x, y)) } },
    { name: 'the middle plate', slab: { z: [w.ceiling, w.midTop], solid: (x, y) => !holes.some((h) => inHole(h, x, y)) } },
  ];
  const top: Obstacle = { name: 'the top plate', slab: { z: [w.topZ, w.topFace], solid: () => true } };
  const around = [...bmsParts, ...hardware, ...pack, ...w.blocks, top, { name: "the SB175's housing", block: w.sbHousing }];

  // --- the BMS's B-: back along the case, down beside it, under the plate to the pack's negative ---

  const lead = bmsCableLength(s).back;
  const [, bootFar] = bmsBootEnds();
  const zLead = bz + bmsCableZ(s);
  const leadOf = (points: Point[]): Cable => ({
    d: s.cableD,
    bendR: w.leadBendR,
    lug: w.leadLug,
    palm: { w: s.cableD, t: LEAD_PALM_T, hole: w.lugHole },
    points,
  });
  /** Under the middle plate, the cable along its underside; on the terminals, its lug flat on them. */
  const zUnder = w.ceiling - s.cableD / 2;
  const zOn = w.terminalTop + s.cableD / 2;
  const xMinus = bx - s.cableXOff;
  const out: Point = [xMinus, by + bootFar, zLead];
  const down = sBend(out, [0, 1], zUnder - zLead, w.leadBendR);
  /** The B-, its lug turned `phi` degrees from across the box towards its far end. */
  const bMinusAt = (phi: number): Cable => {
    const h = negative.at;
    const dir: Vec2 = [Math.cos(rad(phi)), Math.sin(rad(phi))];
    const end: Point = [h[0], h[1], zOn];
    // Up off the terminal behind its lug, to the plate's underside.
    const [foot, top] = sBend(end, [-dir[0], -dir[1]], zUnder - zOn, w.leadBendR).map(
      (p): Point => [p[0] - dir[0] * w.leadLug, p[1] - dir[1] * w.leadLug, p[2]],
    );
    // The corner under the plate, where its run along the case meets the line to its lug.
    const corner: Point = [xMinus, top![1] - (top![0] - xMinus) * Math.tan(rad(phi)), zUnder];
    return leadOf([out, ...down, corner, top!, foot!, end]);
  };
  const lengthAt = (phi: number) => cableLength(bMinusAt(phi));
  // The further its lug turns, the shorter its route, until its run along the case is too short
  // for the bends at its ends: short of where its corner comes back to where it is down.
  const back = solve((phi) => bMinusAt(phi).points[3]![1] - down[1][1], 0, 0, 89);
  const widest = back === undefined ? undefined : solve((phi) => legSpare(bMinusAt(phi))[2]!, 0, 0, back);
  check(widest !== undefined, "the BMS's B- has no room to drop under the middle plate before it turns to the pack's negative");
  check(lengthAt(widest!) <= lead, "the BMS's B- does not reach the pack's negative (bmsCableReachBack)");
  check(lengthAt(0) >= lead - w.leadSlack, "the BMS's B- is longer than any route to the pack's negative (bmsCableReachBack, bmsCableSlack)");
  // Its lug turned on the terminal as far as the lead's length takes it, then on until its route clears.
  const exact = solve(lengthAt, lead, 0, widest!) ?? 0;
  const tries = Array.from({ length: Math.ceil(2 * (widest! - exact)) + 1 }, (_, k) => exact + k / 2).filter(
    (phi) => phi <= widest! && lengthAt(phi) >= lead - w.leadSlack,
  );
  const under: Obstacle = { name: 'the middle plate', slab: { z: [w.midZ, w.ceiling], solid: (x, y) => !w.pocket(x, y) } };
  const phi = tries.find((p) => cableFits(bMinusAt(p)) && cableHits(bMinusAt(p), [...around, under]).length === 0);
  if (phi === undefined) {
    const hit = [...new Set(tries.flatMap((p) => cableHits(bMinusAt(p), [...around, under])))];
    check(
      false,
      `the BMS's B- finds no way to the pack's negative that bends no tighter than it may and clears ${hit.join(', ') || 'what is round it'} (bmsCableReachBack, bmsCableSlack, bmsCableBendR, stackBusbarHeight)`,
    );
  }
  const bMinus = bMinusAt(phi!);
  // Its slot in the middle plate: as wide as the power holes, and as long as its slant through the plate needs.
  const pass = crossing(bMinus, w.ceiling, w.midTop);
  check(pass !== undefined, "the BMS's B- does not pass through the middle plate");
  const [x0, y0, x1, y1] = pass!;
  const width = w.bPlusHole.d;
  const room = width - (x1 - x0);
  check(room > 0, "the BMS's power holes are narrower than its B- (bmsPowerHoleD)");
  const bMinusSlot: PlateHole = { at: [(x0 + x1) / 2, (y0 + y1) / 2], d: width, len: y1 - y0 + room };

  // --- its P-: up beside the case and over onto its top, back towards its connector end ---------

  const xPlus = bx + s.cableXOff;
  const zTop = bz + s.h + s.cableD / 2;
  const up = sBend([xPlus, by + bootFar, zLead], [0, 1], zTop - zLead, w.leadBendR);
  const pMinusAt = (yTurn: number): Cable => {
    const inward = xPlus - 2 * w.leadBendR;
    return leadOf([[xPlus, by + bootFar, zLead], ...up, [xPlus, yTurn, zTop], [inward, yTurn, zTop], [inward, yTurn - w.leadBendR - w.leadLug, zTop]]);
  };
  // Every millimetre further back it turns takes two of its length.
  const yTurn = solve((y) => cableLength(pMinusAt(y)), lead, up[1][1] + w.leadBendR, by + 2 * s.len) ?? up[1][1];
  const pMinus = pMinusAt(yTurn);
  check(cableFits(pMinus), "the BMS's P- is too short to turn onto its top (bmsCableReachBack, bmsCableBendR)");
  const junction = pMinus.points[pMinus.points.length - 1]!;

  // --- the SB175's two, out of its housing's rear ----------------------------------------------

  const zSb = bz + s.h + w.sbD / 2;
  const R = w.sbBendR;
  const sbOf = (points: Point[]): Cable => ({ d: w.sbD, bendR: R, lug: w.sbLug, palm: { w: w.sbLugW, t: w.sbLugT, hole: w.lugHole }, points });
  /** Out of its entry along the box, down onto the BMS's top: the S-bend's two corners, none if it comes out lying on it. */
  const settle = (at: Point): Point[] => (Math.abs(zSb - at[2]) < 1e-6 ? [] : sBend(at, [0, 1], zSb - at[2], R));
  /** How far along the box the S-bend's last corner takes to straighten out. */
  const settleTan = (at: Point) =>
    Math.abs(zSb - at[2]) < 1e-6 ? 0 : R * Math.tan(Math.acos(1 - Math.min(1, Math.abs(zSb - at[2]) / (2 * R))) / 2);
  const [plusAt, minusAt] = w.sbEntries;

  // Its -: along the BMS's top towards the P-, turned in to meet it lug on lug.
  const mSet = settle(minusAt);
  const mFrom = mSet.length > 0 ? mSet[1]! : minusAt;
  const across = junction[0] - minusAt[0];
  const meet: Point = [junction[0], junction[1], zSb];
  /** Where it turns in, the turn `eps` from along the box. */
  const turnAt = (eps: number) => mFrom[1] + settleTan(minusAt) + R * Math.tan(eps / 2) + 1;
  const eps = Math.abs(across) < 1e-6 ? 0 : solve((e) => (junction[1] - turnAt(e)) * Math.tan(e) - Math.abs(across), 0, 1e-6, rad(80));
  check(eps !== undefined, "the SB175's - cannot reach the BMS's P- on its top (sb175BodyLen, sb175EdgeMargin, bmsCableReachBack)");
  const sbMinus = sbOf([minusAt, ...mSet, ...(eps === 0 ? [] : [[minusAt[0], turnAt(eps!), zSb] as Point]), meet]);

  // Its +: along the BMS's top, turned back across it to the B+ hole's side, a bend each way,
  // then over its connector end and down through the B+ hole, and across under the plate to the fuse.
  const pSet = settle(plusAt);
  const pFrom = pSet.length > 0 ? pSet[1]! : plusAt;
  const [xBack, yBack] = w.bPlusHole.at;
  /** Where it turns back across the BMS: past its S-bend, and far enough along for the two bends back. */
  const yAcross = Math.max(pFrom[1] + settleTan(plusAt) + R + 1, yBack + 2 * R + 1);
  const zOnFuse = w.fuseLug[2] + w.sbD / 2;
  const bPlus = sbOf([
    plusAt,
    ...pSet,
    [plusAt[0], yAcross, zSb],
    [xBack, yAcross, zSb],
    [xBack, yBack, zSb],
    [xBack, yBack, zOnFuse],
    [w.fuseLug[0], w.fuseLug[1], zOnFuse],
  ]);

  // --- every route bends no tighter than it may, and clears the box, the BMS, the pack and the others ---

  const holes = [w.bPlusHole, bMinusSlot, ...w.midHoles];
  const routes = { bMinus, pMinus, sbMinus, bPlus };
  const names = { bMinus: "the BMS's B-", pMinus: "the BMS's P-", sbMinus: "the SB175's -", bPlus: "the SB175's +" };
  const fixes = {
    bMinus: 'bmsCableReachBack, bmsCableBendR, stackBusbarHeight',
    pMinus: 'bmsCableReachBack, bmsCableBendR, bmsBayHeight',
    sbMinus: 'sb175CableBendR, sb175EdgeMargin',
    bPlus: 'bmsPowerHoleSetback, sb175CableBendR, sb175LugLen, fuseAngle',
  };
  for (const [key, c] of Object.entries(routes) as [keyof typeof routes, Cable][]) {
    check(cableFits(c), `${names[key]} bends tighter than it may on its route (${fixes[key]})`);
    const hits = cableHits(c, [...around, ...middle(holes)]);
    check(hits.length === 0, `${names[key]} runs into ${hits.join(', ')} (${fixes[key]})`);
  }
  const keys = Object.keys(routes) as (keyof typeof routes)[];
  keys.forEach((a, i) =>
    keys.slice(i + 1).forEach((b) => check(cableGap(routes[a], routes[b]) >= -1e-6, `${names[a]} runs into ${names[b]} (${fixes[a]})`)),
  );

  return {
    negative,
    positive,
    busbars,
    /** Each cable's route. */
    routes,
    /** Its lug's angle on the pack's negative, from across the box; how much shorter than the lead its route is. */
    bMinusLugAngle: phi!,
    bMinusSlack: lead - cableLength(bMinus),
    bMinusSlot,
    /** Where the P- and the SB175's - meet, lug on lug. */
    junction,
    /** The block each busbar takes up over its terminals. */
    busbarRects: busbars.map((q): Rect => [q.at[0] - r, q.at[1] - r, q.at[0] + r, w.cellYs[q.cell + 1]! + r]),
  };
}

export type Wiring = ReturnType<typeof wiring>;
