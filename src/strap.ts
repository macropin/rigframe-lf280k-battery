/**
 * The straps that hold the cells down in the pack: one across the stack at each joint between
 * two cells, lying on both cells' tops between their terminals and under the busbar there, its
 * legs down past the cells' sides to the top rods, which run through them, and up past the band
 * into rebates in the middle plate's underside (./battery-box.ts). A cell cannot rise without
 * lifting a strap off the rods and into the middle plate, and the rebates lock each strap in
 * place across the pack and along it.
 *
 * A strap is one section, x across the pack and z up, run `strapWidth` along the stack: a band
 * `strapThickness` deep over the cells, thinned to `strapUnderBusbar` over each row of
 * terminals, where a busbar crosses it; and at each end a leg `strapLegThickness` thick beside
 * the cells, `strapCellClearance` off them. Each leg runs up past the band, flush with the end
 * plates' tops, so it seats in its rebate as they do in their slots; and down the cells' side,
 * widening at 45° into a boss `strapRodWall` round the top rod's hole. The busbars alternate
 * sides, and the strap is thin under both rows, so one strap serves every joint.
 *
 * Each strap lies where its joint is with the longest stack the pack is sized for
 * (`stackLenMax`), as its rebates in the middle plate are, so the box is the same whatever the
 * cells; a shorter stack's joints are a little off it, toward the stack's middle, and the strap
 * still lies on both cells either side, clear of their terminals.
 *
 * It prints on its side, its section on the bed, so nothing overhangs.
 *
 * Built in the pack's frame (./pack.ts): x across the cells' width from the end plates' side
 * edge, y along the stack, z up from the cells' feet.
 */
import { cylinder, rotate, translate, type Shape3D, type ValidSolid } from 'brepjs';
import { check, cutTools, Outline, prism } from 'rigframe';

import { EPS, type PackDims, type PackParams, type PackPart } from './pack.js';

/** How far past a terminal's boss, either side, the strap stays thin: a busbar may be wider than the boss. */
const PAST_TERMINAL = 1;

type Point = [number, number];

/**
 * The strap's section, its corners and heights: the top rod's centre and its hole's radius;
 * across, the boss's outer face, the leg's outer and inner faces, and each row of terminals'
 * thin stretch; up, the boss's foot and top, where its 45° meets the leg, the cells' top, the
 * thin stretches' top, the band's, and the legs', flush with the end plates'.
 */
export function strapLayout(g: PackParams, d: PackDims) {
  const r = d.rodHoleD / 2;
  const rod: Point = [d.rodInset, d.rodCenterY + d.rodSpacing];
  const bossOut = rod[0] - r - g.strapRodWall;
  const legIn = d.epMargin - g.strapCellClearance;
  const legOut = legIn - g.strapLegThickness;
  const bossFoot = rod[1] - r - g.strapRodWall;
  const bossTop = rod[1] + r + g.strapRodWall;
  const mid = d.epMargin + g.cellWidth / 2;
  const half = g.cellTerminalD / 2 + PAST_TERMINAL;
  return {
    rod,
    r,
    bossOut,
    legOut,
    legIn,
    thin: [-1, 1].map((side): Point => [mid + (side * g.cellTabDistance) / 2 - half, mid + (side * g.cellTabDistance) / 2 + half]),
    bossFoot,
    bossTop,
    legFoot: bossTop + (legOut - bossOut),
    cellTop: g.cellHeightBody,
    thinTop: g.cellHeightBody + g.strapUnderBusbar,
    top: g.cellHeightBody + g.strapThickness,
    legTop: d.epHeight,
  };
}

/** The strap's section, anticlockwise: across the cells' top, down each leg and up it past the band, the band dipping over each row of terminals. */
export function strapSection(g: PackParams, d: PackDims): Point[] {
  const s = strapLayout(g, d);
  const X = (x: number) => d.epWidth - x;
  const [left, right] = s.thin as [Point, Point];
  return [
    [s.bossOut, s.bossFoot],
    [s.legIn, s.bossFoot],
    [s.legIn, s.cellTop],
    [X(s.legIn), s.cellTop],
    [X(s.legIn), s.bossFoot],
    [X(s.bossOut), s.bossFoot],
    [X(s.bossOut), s.bossTop],
    [X(s.legOut), s.legFoot],
    [X(s.legOut), s.legTop],
    [X(s.legIn), s.legTop],
    [X(s.legIn), s.top],
    [right[1], s.top],
    [right[1], s.thinTop],
    [right[0], s.thinTop],
    [right[0], s.top],
    [left[1], s.top],
    [left[1], s.thinTop],
    [left[0], s.thinTop],
    [left[0], s.top],
    [s.legIn, s.top],
    [s.legIn, s.legTop],
    [s.legOut, s.legTop],
    [s.legOut, s.legFoot],
    [s.bossOut, s.bossTop],
  ];
}

/**
 * The section as convex pieces, each anticlockwise, for what must keep clear of it: the band,
 * and each side's boss, its 45° and its leg.
 */
export function strapPieces(g: PackParams, d: PackDims): Point[][] {
  const s = strapLayout(g, d);
  const box = (x0: number, z0: number, x1: number, z1: number): Point[] => [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  const left: Point[][] = [
    box(s.bossOut, s.bossFoot, s.legIn, s.bossTop),
    [
      [s.bossOut, s.bossTop],
      [s.legOut, s.bossTop],
      [s.legOut, s.legFoot],
    ],
    box(s.legOut, s.bossTop, s.legIn, s.legTop),
  ];
  // Mirrored across the pack, each piece's corners turned back to anticlockwise.
  const right = left.map((piece) => piece.map(([x, z]): Point => [d.epWidth - x, z]).reverse());
  return [box(s.legOut, s.cellTop, d.epWidth - s.legOut, s.top), ...left, ...right];
}

/** Throws a `DesignError` naming the first strap parameter out of range. */
export function strapChecks(g: PackParams, d: PackDims): void {
  const s = strapLayout(g, d);
  const pitch = g.cellThickness + g.stackSeparatorT;
  // The outermost straps are furthest off their joints: by the stack's shortfall on each pitch.
  const off = Math.max(0, g.stackCellCount / 2 - 1) * (longestPitch(g) - pitch);
  check(
    g.strapWidth / 2 > off + g.stackSeparatorT / 2 && g.strapWidth + 2 * off <= pitch - g.cellTerminalD - 2 * PAST_TERMINAL,
    "the straps miss their joints or run into the terminals either side (strapWidth must fit between the terminals, or the stack is too far short of stackLenMax)",
  );
  check(
    g.strapUnderBusbar > 0 && g.strapUnderBusbar < g.cellHeightTotal - g.cellHeightBody,
    "the straps do not pass under the busbars (strapUnderBusbar must be positive and less than the terminals stand off the cells' tops)",
  );
  check(
    g.strapThickness >= g.strapUnderBusbar && s.top < s.legTop,
    "strapThickness must be at least strapUnderBusbar, and the straps' band below the end plates' tops, where their legs stop",
  );
  check(
    g.strapLegThickness > 0 && g.strapRodWall > 0 && g.strapCellClearance >= 0,
    'strapLegThickness and strapRodWall must be positive and strapCellClearance non-negative',
  );
  check(s.bossOut >= 0, "the straps' walls round the top rods reach past the end plates' sides (strapRodWall)");
  check(s.legOut > s.bossOut && s.legFoot <= s.cellTop, "a strap's leg is thicker than its wall round the rod (strapLegThickness, strapRodWall)");
  check(s.rod[0] + s.r < s.legIn, "the top rods' holes break through the straps' legs beside the cells (strapCellClearance, rodBatteryClearance)");
  check(s.legIn < s.thin[0]![0], "the straps' legs rise beside the terminals, where the busbars cross (strapCellClearance, cellTabDistance)");
}

/** The strap as it prints, on its side: its section in the xy plane, run `strapWidth` up z, the top rods' holes through it. */
export function strap(g: PackParams, d: PackDims): ValidSolid {
  const { rod, r } = strapLayout(g, d);
  return cutTools(
    prism(Outline.polygon(strapSection(g, d)).drawing(), 0, g.strapWidth),
    [rod[0], d.epWidth - rod[0]].map((x) => cylinder(r, g.strapWidth + 2 * EPS, { at: [x, rod[1], -EPS] })),
  );
}

/** A cell and a separator with the longest stack the pack is sized for. */
const longestPitch = (g: PackParams) => (g.stackLenMax - g.stackSeparatorT) / g.stackCellCount;

/**
 * Where each strap starts along the stack: centred where its joint, the separator between two
 * cells, is with the longest stack, about the stack's middle; the stack spread `gap` as
 * `stackLayout` spreads it.
 */
export function strapYs(g: PackParams, d: PackDims, gap = 0): number[] {
  const n = g.stackCellCount;
  const middle = g.epThickness + gap + d.stackLen / 2;
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => middle + (i + 1 - n / 2) * longestPitch(g) - g.strapWidth / 2);
}

/** Each strap, `shape` as it prints, in its place on the pack; `gap` spreads them with the cells, and lifts them that much off them. */
export function strapParts(shape: ValidSolid, g: PackParams, d: PackDims, gap = 0): PackPart[] {
  const laid: Shape3D = rotate(shape, 90, { axis: [1, 0, 0] });
  return strapYs(g, d, gap).map((y, i) => ({ name: `strap-${i}`, kind: 'plate', shape: translate(laid, [0, y + g.strapWidth, gap]) }));
}
