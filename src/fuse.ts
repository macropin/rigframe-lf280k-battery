/**
 * The pack's main fuse, a bolt-down MEGA, and its printed holder on the first cell's top, between
 * the pack's positive and the SB175's + cable, so the cable is fused from its first millimetre.
 *
 * One tab of the fuse is on the + terminal's stud, under a nut, on a copper spacer that stands on
 * the terminal's pole and lifts the fuse's body clear of the plastic round it. The other is on a
 * bolt, its head down in a pocket in the holder, with the cable's lug on the tab under a nut:
 * metal on metal at both ends, no plastic in either joint. The pocket is round, as the bolt is done
 * up off the holder, a spanner on its head: a printed one would not hold it. The fuse runs from the terminal across
 * the cell towards the end plate, `angle` off square across the box, as far from the cell's vent
 * as the end plate leaves it.
 *
 * The holder stands on the cell, bedded on thin tape. Its floor insulates the bolt's head from the
 * cell, with an opening round the whole terminal, and its walls stand round the fuse, all but
 * where the cable's lug leaves it. The fuse's tab lies over the boss the bolt's head is in, so
 * once the lug is bolted on the fuse holds it down; and it stops against the cassette's block and
 * the end plate before it can turn far. A lid drops into a rebate round the walls' tops. Over the
 * terminal it lies flat, under a BMS bolt's nut that hangs from the middle plate there; over the
 * taller bolt it has a hood, a cylinder bored to a steep cone; and the hood, and a peg at its other
 * end, reach up to `lidGap` under the middle plate, less than the rebate is deep, so the plate
 * keeps it on. The holder prints on its base and the lid on its underside, neither with supports.
 *
 * Everything is built in the terminal's frame: the stud's axis at the origin, x and y the box's,
 * z up from the pole's face. `FuseRoom` is what stands round the terminal in that frame.
 */
import { cone, cylinder, rotate, translate, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, check, cutTools, fuseSolids, hexagonOutline, isoNut, Outline, prism, type Rect, type Vec2 } from 'rigframe';

import { EPS, hexNut, isoWasher } from './pack.js';

/** The fuse, its spacer and bolt, and the holder and lid: the battery's `fuse…` parameters. */
export interface FuseSpec {
  /** The fuse: end to end, its holes' spacing and diameter, its tabs' width and thickness, and its body's length, width and thickness, the tabs halfway up it. */
  readonly len: number;
  readonly holeSpacing: number;
  readonly holeD: number;
  readonly tabW: number;
  readonly tabT: number;
  readonly bodyLen: number;
  readonly bodyW: number;
  readonly bodyT: number;
  /** The way it runs from the terminal: degrees off square across the box, towards the end plate. */
  readonly angle: number;
  /** The copper spacer's height; it is as wide as the pole. */
  readonly spacerT: number;
  /** The far tab's bolt, under its head. */
  readonly boltLen: number;
  /** The cable's lug on it: its palm's width and thickness. */
  readonly lugW: number;
  readonly lugT: number;
  /** The holder: the gap round what it holds and what it stands beside, its walls, its floor and the tape under it, and the gap it leaves the vent. */
  readonly c: number;
  readonly wall: number;
  readonly floor: number;
  readonly tapeT: number;
  readonly ventGap: number;
  /** The lid's thickness, the rebate's depth; and how far under the middle plate its hood and peg stop. */
  readonly lidT: number;
  readonly lidGap: number;
}

/** What is round the + terminal, in its frame. */
export interface FuseRoom {
  /** The terminal: its plastic foot across the box, and over its tips along it; its pole, its stud, and its height over the cell. */
  readonly terminalD: number;
  readonly terminalLen: number;
  readonly poleD: number;
  readonly studD: number;
  readonly studH: number;
  readonly terminalH: number;
  /** The cell's vent: its middle, its width across the box and its length along it. */
  readonly vent: { readonly at: Vec2; readonly w: number; readonly len: number };
  /** The inner face of the cassette's block beside the terminal, and the end plate's, under its cap if it has one. */
  readonly blockX: number;
  readonly endY: number;
  /** The middle plate over it, in its pocket; and the BMS's bolts through it: each nut, round its corners, and how far it hangs. */
  readonly ceiling: number;
  readonly nuts: readonly Vec2[];
  readonly nutR: number;
  readonly nutDrop: number;
  /** The least the lid must clear the middle plate by: how far the pack can rise in its pocket, its pads crushed flat. */
  readonly rise: number;
}

/** The far bolt's hex head, ISO 4017 M6: its height, as wide as its nut; and the gap under it in the holder's pocket. */
const HEAD = { h: 4, under: 0.2 } as const;
/** The air over the stud and its nut, under the lid. */
const LID_AIR = 1;
/** How much of a wall stands up round the lid, its rebate taking the rest; and the lid's fit in it. */
const LIP = 1;
const LID_FIT = 0.2;
/** The wall of the lid's hood, and its bore's cone: how far it rises for what it closes in, steeper than 45°. The peg at the lid's other end, square. */
const HOOD_WALL = 1.6;
const CONE = 1.2;
const PEG = 8;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A straight edge of a plan: its outward normal, and how far along it from the origin the edge lies. */
interface Edge {
  readonly n: Vec2;
  readonly at: number;
}

/**
 * The plan whose edges these are, in order round it anticlockwise, each corner where two
 * neighbours meet. An edge its neighbours close over, so that it would run backwards, is dropped.
 */
function planOf(edges: readonly Edge[]): Vec2[] {
  const m = edges.length;
  const corner = (a: Edge, b: Edge): Vec2 => {
    const det = a.n[0] * b.n[1] - a.n[1] * b.n[0];
    return [(a.at * b.n[1] - b.at * a.n[1]) / det, (a.n[0] * b.at - b.n[0] * a.at) / det];
  };
  const pts = edges.map((e, i) => corner(edges[(i + m - 1) % m]!, e));
  // An edge runs anticlockwise: its normal turned a quarter turn left.
  const back = edges.findIndex((e, i) => {
    const [p, q] = [pts[i]!, pts[(i + 1) % m]!];
    return (q[0] - p[0]) * -e.n[1] + (q[1] - p[1]) * e.n[0] < -1e-9;
  });
  return back < 0 ? pts : planOf(edges.filter((_, i) => i !== back));
}

/** The holder's layout, in the terminal's frame. */
export function fuseLayout(s: FuseSpec, r: FuseRoom) {
  const [nut, washer] = [isoNut(r.studD), isoWasher(r.studD)];
  const nutR = nut.acrossFlats / Math.sqrt(3);
  const a = rad(s.angle);
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  /** Along the fuse from the stud, and where its far hole and bolt are. */
  const along: Vec2 = [-cos, -sin];
  const bolt: Vec2 = [s.holeSpacing * along[0], s.holeSpacing * along[1]];

  // Up: the fuse's tab on its spacer, the lug on its far tab; the stud's stack and the bolt's.
  const tabZ = s.spacerT;
  const lugZ = tabZ + s.tabT;
  const bodyZ = [tabZ + (s.tabT - s.bodyT) / 2, tabZ + (s.tabT + s.bodyT) / 2] as const;
  /** The stud's nut's top, and the bolt's nut's and its tip. */
  const studStack = lugZ + washer.t + nut.thickness;
  const boltStack = lugZ + s.lugT + washer.t + nut.thickness;
  const tip = tabZ + s.boltLen;
  // The holder: from the tape on the cell, its floor, the boss under the far tab, the lid's rebate.
  const z0 = -r.terminalH + s.tapeT;
  const floorZ = z0 + s.floor;
  const bossZ = tabZ - s.c;
  const pocketZ = tabZ - HEAD.h - HEAD.under;
  const lidZ = Math.max(r.studH, studStack, bodyZ[1]) + LID_AIR;
  const lidTop = lidZ + s.lidT;
  const top = r.ceiling - s.lidGap;

  // In plan. The opening is round the terminal, out to the wall that stops against the cassette's block.
  const [openX, openY] = [r.terminalD / 2 + s.c, r.terminalLen / 2 + s.c];
  const right = r.blockX - s.c - s.wall;
  const opening: Rect = [-openX, -openY, right, openY];
  /** Half the width the fuse and the lug take between the walls. */
  const half = Math.max(s.bodyW, s.tabW, s.lugW) / 2 + s.c;
  /** How far the far tab's corners reach past the bolt, across the box. */
  const tabOut = ((s.len - s.holeSpacing) / 2) * cos + (s.tabW / 2) * sin;
  /** The vent's end nearest the bolt, round, and the line the holder keeps to: square to 45° from its centre. */
  const ventEnd: Vec2 = [r.vent.at[0], r.vent.at[1] - (r.vent.len - r.vent.w) / 2];
  const ventLine: Edge = { n: [-Math.SQRT1_2, Math.SQRT1_2], at: (ventEnd[1] - ventEnd[0]) * Math.SQRT1_2 - r.vent.w / 2 - s.ventGap };
  const end: Edge = { n: [-1, 0], at: -bolt[0] + tabOut + s.c };
  const upper: Edge = { n: [-sin, cos], at: half };
  const lower: Edge = { n: [sin, -cos], at: half };
  const lugSide: Edge = { n: [0, 1], at: bolt[1] + s.lugW / 2 + s.c };
  const endPlate: Edge = { n: [0, -1], at: -(r.endY + s.c + s.wall) };
  const out = (e: Edge, k: number): Edge => ({ n: e.n, at: e.at + k });
  /**
   * The plan inside the walls, grown `k` into them, or, at `s.wall`, the whole holder's: round the
   * terminal, down the fuse and round the bolt. It ends, `open` further on, at a tab's corner and
   * short of the vent, with no wall there: the lug's way out.
   */
  const plan = (k: number, open = 0): Vec2[] =>
    planOf([
      out({ n: [1, 0], at: right }, k),
      out({ n: [0, 1], at: openY }, k),
      out({ n: [-1, 0], at: openX }, k),
      out(upper, k),
      out(lugSide, k),
      out(ventLine, open),
      out(end, open),
      out(endPlate, k),
      out(lower, k),
      out({ n: [0, -1], at: openY }, k),
    ]);
  /** The boss the bolt's head is in: the plan inside the walls from past the fuse's body. */
  const bossFrom = (s.holeSpacing + s.bodyLen) / 2 + s.c;
  const boss = planOf([{ n: [cos, sin], at: -bossFrom }, upper, lugSide, ventLine, end, endPlate, lower]);
  /** The lid: its plan in its rebate; its hood over the bolt, its bore's radius, its outside's, and its cone from `coneZ`, over the nut and the bolt's tip, up to its point; and its peg. */
  const lid = plan(s.wall - LIP - LID_FIT);
  const hoodR = nutR + s.c;
  const apex = Math.max(tip + (CONE * r.studD) / 2 + s.c * Math.hypot(1, CONE), boltStack + s.c + CONE * hoodR);
  const hood = { r: hoodR, outR: hoodR + HOOD_WALL, coneZ: apex - CONE * hoodR, apex };
  const peg: Rect = [right - PEG, -openY, right, -openY + PEG];
  const holder = plan(s.wall);
  const bounds: Rect = [
    Math.min(...holder.map((p) => p[0])),
    Math.min(...holder.map((p) => p[1])),
    Math.max(...holder.map((p) => p[0])),
    Math.max(...holder.map((p) => p[1])),
  ];
  return {
    ...{ along, bolt, nutR, tabZ, lugZ, bodyZ, studStack, boltStack, tip, z0, floorZ, bossZ, pocketZ, lidZ, lidTop, top },
    ...{ openX, openY, right, opening, half, bossFrom, hood, peg, bounds },
    /** The plans: the holder's, inside its walls, inside its rebate, its boss's and the lid's. */
    plans: { holder, inside: plan(0), rebate: plan(s.wall - LIP), boss, lid },
    plan,
    /** The radius of the pocket the bolt's head is in. */
    pocketR: nutR + s.c,
  };
}

export type FuseLayout = ReturnType<typeof fuseLayout>;

/** Throws a `DesignError` if the fuse does not go on the terminal, or the holder has no room round it. */
export function fuseChecks(s: FuseSpec, r: FuseRoom): void {
  check(
    [s.holeD, s.tabT, s.spacerT, s.boltLen, s.lugW, s.lugT, s.c, s.floor, s.tapeT, s.lidT, s.ventGap].every((v) => v > 0) && s.wall > LIP + LID_FIT,
    `the fuse's and its holder's sizes must be positive, and fuseWall more than the lid's rebate takes (${LIP + LID_FIT} mm)`,
  );
  check(
    s.len > s.holeSpacing + s.holeD && s.holeSpacing > s.bodyLen + r.poleD && s.tabW > s.holeD && s.bodyW >= s.tabW && s.bodyT > s.tabT,
    "the fuse's holes run off its tabs or under its body (fuseLength, fuseHoleSpacing, fuseHoleD, fuseBodyLength)",
  );
  check(s.holeD >= r.studD, "the fuse's holes do not go over the terminal's stud (fuseHoleD, cellStudD)");
  check(s.angle > 0 && s.angle < 45, 'fuseAngle must be between 0 and 45 degrees');
  const L = fuseLayout(s, r);
  check(s.lugW / 2 <= (s.holeSpacing - s.bodyLen) / 2, "the SB175's + cable's lug is too wide to lie on the fuse's tab beside its body (sb175LugWidth)");
  check(
    r.studH >= L.studStack,
    "the terminal's stud stops short of its nut over the fuse: it needs fuseSpacerT, fuseTabT, a washer and a nut (cellStudHeight)",
  );
  check(L.tip >= L.boltStack, "the fuse's bolt stops short of its nut over the lug (fuseBoltLength, sb175LugThickness)");
  check(L.bodyZ[0] >= Math.max(0, L.floorZ), "the fuse's body comes down onto the terminal's plastic or the holder's floor (raise fuseSpacerT)");
  check(L.pocketZ - L.z0 >= s.floor, "the fuse holder has less than its floor under the bolt's head (raise fuseSpacerT)");
  check(
    L.right >= r.terminalD / 2 + s.c && -L.openY - s.wall >= r.endY + s.c,
    "the fuse holder has no room for its walls between the terminal and the cassette's block or the end plate (fuseWall, fuseClearance)",
  );
  // The far tab's corners: towards the end plate, inside the wall there; towards the vent, short of where the holder ends.
  const past = (s.len - s.holeSpacing) / 2;
  const [dx, dy] = L.along;
  const tab = ([-1, 1] as const).map((side): Vec2 => [L.bolt[0] + past * dx - side * (s.tabW / 2) * dy, L.bolt[1] + past * dy + side * (s.tabW / 2) * dx]);
  check(
    Math.min(...tab.map((q) => q[1]), L.bolt[1] - s.lugW / 2) >= r.endY + s.c + s.wall + s.c - 1e-9,
    "the fuse's far tab or the lug on it runs into the holder's wall beside the end plate (reduce fuseAngle)",
  );
  const ventEnd: Vec2 = [r.vent.at[0], r.vent.at[1] - (r.vent.len - r.vent.w) / 2];
  check(
    tab.every((q) => Math.hypot(q[0] - ventEnd[0], Math.max(0, ventEnd[1] - q[1])) >= r.vent.w / 2 + s.ventGap),
    "the fuse's far tab comes within fuseVentGap of the cell's vent (raise fuseAngle)",
  );
  // The lid, under the middle plate and the BMS's nuts through it.
  const over = r.nuts.filter(([x, y]) => x > L.bounds[0] - r.nutR && x < L.bounds[2] + r.nutR && y > L.bounds[1] - r.nutR && y < L.bounds[3] + r.nutR);
  check(
    over.length === 0 || L.lidTop + s.c <= r.ceiling - r.nutDrop,
    "the fuse holder's lid runs into the nut of a BMS bolt over it (cellStudHeight, fuseSpacerT, fuseLidT, epTerminalClearance)",
  );
  const clearOf = (x: number, y: number, dist: number) => over.every((q) => Math.hypot(q[0] - x, q[1] - y) >= dist + r.nutR + s.c);
  check(
    clearOf(L.bolt[0], L.bolt[1], L.hood.outR) && clearOf((L.peg[0] + L.peg[2]) / 2, (L.peg[1] + L.peg[3]) / 2, PEG * Math.SQRT1_2),
    "the fuse holder's lid's hood or peg runs into the nut of a BMS bolt over it (fuseAngle)",
  );
  check(L.top >= L.hood.apex + s.lidT, "the fuse's bolt has no room for the lid's hood over it under the middle plate (fuseBoltLength, epTerminalClearance)");
  check(
    s.lidGap > r.rise && s.lidGap < s.lidT,
    'fuseLidGap must be more than packPocketClearance, so the middle plate never bears on the lid, and less than fuseLidT, so it cannot lift out of its rebate',
  );
}

const drawn = (plan: readonly Vec2[]) => Outline.polygon([...plan]).drawing();

/** The holder: its floor and walls round the terminal and the fuse, the boss with the pocket for the bolt's head, and the lid's rebate. */
export function fuseHolder(s: FuseSpec, r: FuseRoom): ValidSolid {
  const L = fuseLayout(s, r);
  const inside = (k: number, z: number) => prism(drawn(L.plan(k, 1)), z, L.lidTop + 1 - z);
  const shell = cutTools(prism(drawn(L.plans.holder), L.z0, L.lidTop - L.z0), [
    inside(0, L.floorZ),
    inside(s.wall - LIP, L.lidZ),
    boxBetween(L.opening[0], L.opening[1], L.z0 - 1, L.opening[2], L.opening[3], L.floorZ + EPS),
  ]);
  const boss = prism(drawn(L.plans.boss), L.floorZ - s.floor / 2, L.bossZ - L.floorZ + s.floor / 2);
  return cutTools(fuseSolids([shell, boss]), [cylinder(L.pocketR, L.tabZ - L.pocketZ, { at: [...L.bolt, L.pocketZ] })]);
}

/** The lid, where it lies in its rebate: its plate, its hood over the bolt and its peg. */
export function fuseLid(s: FuseSpec, r: FuseRoom): ValidSolid {
  const L = fuseLayout(s, r);
  const [x, y] = L.bolt;
  const { hood, peg } = L;
  const up = L.top - L.lidZ - s.lidT / 2;
  const solid = fuseSolids([
    prism(drawn(L.plans.lid), L.lidZ, s.lidT),
    cylinder(hood.outR, up, { at: [x, y, L.lidZ + s.lidT / 2] }),
    boxBetween(peg[0], peg[1], L.lidZ + s.lidT / 2, peg[2], peg[3], L.top),
  ]);
  const bore = fuseSolids([
    cylinder(hood.r, hood.coneZ - L.lidZ + EPS, { at: [x, y, L.lidZ - EPS] }),
    cone(hood.r, 0, hood.apex - hood.coneZ, { at: [x, y, hood.coneZ] }),
  ]);
  return cutTools(solid, [bore]);
}

/** The fuse in place: its body, and a tab out of each end, a hole through each. */
export function fuseSolid(s: FuseSpec, r: FuseRoom): ValidSolid {
  const L = fuseLayout(s, r);
  const past = (s.len - s.holeSpacing) / 2;
  const mid = s.holeSpacing / 2;
  const hole = (x: number) => cylinder(s.holeD / 2, s.tabT + 2, { at: [x, 0, L.tabZ - 1] });
  const body = cutTools(
    fuseSolids([
      boxBetween(-past, -s.tabW / 2, L.tabZ, s.holeSpacing + past, s.tabW / 2, L.lugZ),
      boxBetween(mid - s.bodyLen / 2, -s.bodyW / 2, L.bodyZ[0], mid + s.bodyLen / 2, s.bodyW / 2, L.bodyZ[1]),
    ]),
    [hole(0), hole(s.holeSpacing)],
  );
  return rotate(body, 180 + s.angle, { axis: [0, 0, 1] });
}

/** The copper spacer on the pole, bored as the fuse is. */
export const fuseSpacer = (s: FuseSpec, r: FuseRoom): ValidSolid =>
  cutTools(cylinder(r.poleD / 2, s.spacerT), [cylinder(s.holeD / 2, s.spacerT + 2, { at: [0, 0, -1] })]);

/** The far tab's bolt, its head under the tab in the holder's pocket, its shank up through it. */
export function fuseBolt(s: FuseSpec, r: FuseRoom): Shape3D {
  const L = fuseLayout(s, r);
  const head = prism(hexagonOutline(isoNut(r.studD).acrossFlats).drawing(), L.tabZ - HEAD.h, HEAD.h);
  return translate(fuseSolids([head, cylinder(r.studD / 2, s.boltLen, { at: [0, 0, L.tabZ] })]), [...L.bolt, 0]);
}

/** A nut on its washer: on the stud over the fuse's near tab, and on the bolt over the lug on its far one. */
export function fuseNuts(s: FuseSpec, r: FuseRoom): { stud: Shape3D; bolt: Shape3D } {
  const L = fuseLayout(s, r);
  const one = hexNut(r.studD);
  return { stud: translate(one, [0, 0, L.lugZ]), bolt: translate(one, [L.bolt[0], L.bolt[1], L.lugZ + s.lugT]) };
}
