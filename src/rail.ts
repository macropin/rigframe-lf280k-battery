/**
 * The rails that hold the cells down in the pack and keep its rods off them: one along the stack
 * on each rod, between the end plates, its rod through it.
 *
 * The top rail lies on the cells' shoulder, its lip `railTopLip` thick over their top edge and
 * short of their terminals, and bears up on its rod through `railJaw` under it. Its leg,
 * `railLeg` thick, stands up from its outboard face to the end plates' tops, into a slot in the
 * middle plate's underside (./battery-box.ts), the body leaving it at 45°: no cell can rise
 * without lifting the rail onto the rod and into the middle plate, and the slot locks it across
 * the box. The middle and bottom rails are one plain rail, `railWall` over and under its rod,
 * that only covers it; the cells stand on the bottom plate. Each runs `railClearance` off the
 * cells beside it and `railEndClearance` off the end plates at its ends, so the end plates bear
 * on the cells however short the stack is clamped, and stands a little in from the end plates'
 * side edges.
 *
 * Each rod's hole is closed all round, so no rod can meet a cell: round, but flat toward the
 * cells, where 45° flanks off the round reach the hole's radius.
 *
 * A rail and its twin across the pack are one part, turned end for end. Each prints on its
 * outboard face, the wall over its hole's flat a short bridge, the top rail's leg flat on the
 * bed and its lip standing up from it. None needs supports.
 *
 * Built in the pack's frame (./pack.ts), on its -x side: x across from the end plates' side edge,
 * y along the stack, z up from the cells' feet.
 */
import { cylinder, getBounds, rotate, translate, type ValidSolid } from 'brepjs';
import { check, cutTools, Outline, prism } from 'rigframe';

import { EPS, type PackDims, type PackParams, type PackPart } from './pack.js';

/** How far past a terminal's boss the top rail's lip stops: a busbar may be wider than the boss. */
const PAST_TERMINAL = 1;
/** The rails' outboard faces, in from the end plates' side edges: clear of the posts even where the end plates may meet them. */
const SHY = 0.5;

type Point = [number, number];

/** A rail: on the top, middle or bottom rod. */
export type Rail = 'top' | 'middle' | 'bottom';
export const rails: readonly Rail[] = ['top', 'middle', 'bottom'];

/**
 * The rails' sections, their corners and heights: each rod's hole's radius, its centre across
 * and each rod's height; across, the outboard face, the face beside the cells, the top rail's
 * leg's inner face, and where its lip stops; up, the cells' top, the lip's, the top rail's foot
 * under its jaw, where its 45° meets its leg, and its leg's top, flush with the end plates'; the
 * plain rail's half height, about its rod; along, where each starts and its length.
 */
export function railLayout(g: PackParams, d: PackDims) {
  const r = d.rodHoleD / 2;
  const [[rodX, bottom], [, middle], [, top]] = d.rodCentres as [Point, Point, Point];
  const cellIn = d.epMargin - g.railClearance;
  const mid = d.epMargin + g.cellWidth / 2;
  const legIn = SHY + g.railLeg;
  const lipTop = g.cellHeightBody + g.railTopLip;
  return {
    r,
    rodX,
    rodZ: { top, middle, bottom } as Record<Rail, number>,
    out: SHY,
    cellIn,
    legIn,
    lipIn: mid - g.cellTabDistance / 2 - g.cellTerminalD / 2 - PAST_TERMINAL,
    cellTop: g.cellHeightBody,
    lipTop,
    topFoot: top - r - g.railJaw,
    knee: lipTop + (cellIn - legIn),
    legTop: d.epHeight,
    plain: r + g.railWall,
    y0: g.epThickness + g.railEndClearance,
    len: d.stackLen - 2 * g.railEndClearance,
  };
}

/**
 * Each rail's section, anticlockwise, on the pack's -x side. The top rail: its body round its
 * rod, its lip over the cells, and its leg up from the body's 45°. The middle and bottom rails:
 * the plain rail's body round its rod.
 */
export function railSection(g: PackParams, d: PackDims, rail: Rail): Point[] {
  const s = railLayout(g, d);
  if (rail === 'top') {
    return [
      [s.out, s.topFoot],
      [s.cellIn, s.topFoot],
      [s.cellIn, s.cellTop],
      [s.lipIn, s.cellTop],
      [s.lipIn, s.lipTop],
      [s.cellIn, s.lipTop],
      [s.legIn, s.knee],
      [s.legIn, s.legTop],
      [s.out, s.legTop],
    ];
  }
  const z = s.rodZ[rail];
  return [
    [s.out, z - s.plain],
    [s.cellIn, z - s.plain],
    [s.cellIn, z + s.plain],
    [s.out, z + s.plain],
  ];
}

/**
 * A rod's hole through a rail, beyond its round: the flat toward the cells, a radius out from the
 * rod's centre, and the 45° flanks out to it from the round, which they meet square to it.
 */
export function holeFlat(r: number, [x, z]: Point): Point[] {
  const k = r / Math.SQRT2;
  const f = r * (Math.SQRT2 - 1);
  return [
    [x, z - k],
    [x + k, z - k],
    [x + r, z - f],
    [x + r, z + f],
    [x + k, z + k],
    [x, z + k],
  ];
}

/** A section in x–z, run along y from `y0` for `len`. */
function along(points: Point[], y0: number, len: number): ValidSolid {
  return translate(rotate(prism(Outline.polygon(points).drawing(), 0, len), 90, { axis: [1, 0, 0] }), [0, y0 + len, 0]);
}

/** A rail on the pack's -x side, in its place: its section run between the end plates, its rod's hole through it. */
export function rail(g: PackParams, d: PackDims, which: Rail): ValidSolid {
  const s = railLayout(g, d);
  const at: Point = [s.rodX, s.rodZ[which]];
  return cutTools(along(railSection(g, d, which), s.y0, s.len), [
    cylinder(s.r, s.len + 2 * EPS, { at: [at[0], s.y0 - EPS, at[1]], axis: [0, 1, 0] }),
    along(holeFlat(s.r, at), s.y0 - EPS, s.len + 2 * EPS),
  ]);
}

/** A rail as it prints, on its outboard face, its least corner at the origin. */
export function railPrinted(shape: ValidSolid): ValidSolid {
  const turned = rotate(shape, -90, { axis: [0, 1, 0] });
  const q = getBounds(turned);
  return translate(turned, [-q.xMin, -q.yMin, -q.zMin]);
}

/**
 * Every rail on the pack, `shapes` each rail on the -x side in its place: that one, and its twin
 * turned end for end onto the +x side. `gap` moves each along with the stack, as `stackLayout`
 * spreads it, and out across the pack that much off its rod.
 */
export function railParts(shapes: Record<Rail, ValidSolid>, d: PackDims, gap = 0): PackPart[] {
  return rails.flatMap((which): PackPart[] => {
    const left = shapes[which];
    const right = rotate(left, 180, { at: [d.epWidth / 2, d.assemblyLen / 2, 0], axis: [0, 0, 1] });
    return [
      { name: `${which}-rail-0`, kind: 'plate', shape: translate(left, [-gap, gap, 0]) },
      { name: `${which}-rail-1`, kind: 'plate', shape: translate(right, [gap, gap, 0]) },
    ];
  });
}

/** Throws a `DesignError` naming the first rail parameter out of range. */
export function railChecks(g: PackParams, d: PackDims): void {
  const s = railLayout(g, d);
  check(
    g.railJaw > 0 && g.railWall > 0 && g.railTopLip > 0 && g.railLeg > 0 && g.railEndClearance > 0 && g.railClearance >= 0,
    'railJaw, railWall, railTopLip, railLeg and railEndClearance must be positive, and railClearance non-negative',
  );
  check(s.rodX + s.r < s.cellIn, "the rods' holes break through the rails beside the cells (rodBatteryClearance, railClearance)");
  check(s.rodX - s.r > s.out, "the rods' holes break through the rails' outboard faces (rodNutWall)");
  check(s.legIn < s.cellIn, "the top rails' legs are as thick as the rails (railLeg)");
  check(s.cellIn < s.lipIn, "the rails' lips reach the terminals, where the busbars cross (railClearance, cellTabDistance)");
  check(s.rodZ.top + s.r < s.lipTop, "the top rods' holes break out of the top rails' tops (rodSpacing, railTopLip)");
  check(
    s.rodZ.bottom + s.plain < s.rodZ.middle - s.plain && s.rodZ.middle + s.plain < s.topFoot,
    'the rails run into each other (rodSpacing, railJaw, railWall)',
  );
  check(s.knee < s.legTop, "the top rails' 45° runs up past the end plates' tops, where their legs stop (railLeg, railTopLip, epTerminalClearance)");
}
