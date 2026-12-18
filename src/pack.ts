/**
 * The pack: four EVE LF280K cells stood side by side along their thickness, each in a printed
 * cassette, a fibreglass separator between each pair and on both outer faces and a shim at each
 * end, clamped between two end plates by six M6 threaded rods. Each rod carries a washer, a
 * stack of disc springs and a nut at each end, the same at both; a flexible busbar is bolted
 * across each joint from one cell's terminal to the next's.
 *
 * The end plates are printed, or cut from aluminium (`epAluminium`), and the two are
 * interchangeable on the same rods, springs and nuts, in the same box: each rod lands
 * `epThickness` out from its plate's inner face, and each plate seats in the pockets the same,
 * `epThickness` thick along its bottom edge and as thick as the cap over an aluminium plate's top
 * band along its top. The printed plate ribs out beyond that, as far as the box leaves room.
 *
 * The stack is made up to `stackLenMax` by a shim at each end, so the pack is the same length,
 * and its rods the same, whatever the cells. The springs are pressed to `stackPreloadKgf`, and keep
 * it on as anything creeps and the cells breathe, until they go flat (`rodPreload`). The cassettes
 * ride on the rods and carry none of it: each is short of its cell's faces. Each stands its cell
 * on a floor, holds it down by a lip over each shoulder, and keeps the rods off it, a sleeve round
 * each. In the box the cassettes and end plates stand in the bottom plate's pocket, and the middle
 * plate bears down on their tops through rubber pads.
 *
 * Three frames, millimetres:
 *
 *   - The pack's, as it stands: x across the cells' width from the end plates' side edge, y along
 *     the stack from the first end plate's inner face to the second's at `stackLenMax`, z up from
 *     the pack's underside, the cassettes' and end plates' feet.
 *   - An end plate's own, as it prints or is cut: x across, y up its height, z out from its
 *     inner face.
 *   - A cassette's, the pack's at its own end: y = 0..its length.
 *
 * Every builder here is pure geometry from the parameters; the checks that they fit are in
 * `packChecks`, run by `design()` before anything is built.
 */
import { cone, cylinder, getBounds, rotate, translate, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, check, common, cutTools, fuseSolids, hexagonOutline, isoNut, isoSizes, Outline, prism, type Vec2 } from 'rigframe';

/** Overshoot, so a cut breaks cleanly out of the face it is made in. */
export const EPS = 0.01;

export interface PackParams {
  /** The cell, from EVE's LF280K specification: its width, across the terminals. */
  readonly cellWidth: number;
  /** Body height, and the height over the terminals. */
  readonly cellHeightBody: number;
  readonly cellHeightTotal: number;
  /** Thickness: each cell's share of the stack, as measured clamped. */
  readonly cellThickness: number;
  /** Terminal centre to terminal centre. */
  readonly cellTabDistance: number;
  /** Each terminal's plastic foot on the cell: across it, and over the two tips it has along the cell's thickness. */
  readonly cellTerminalD: number;
  readonly cellTerminalLen: number;
  /** Its pole, flat on top, standing through the plastic to cellHeightTotal: what a busbar or a lug bears on. */
  readonly cellPoleD: number;
  /**
   * ⚠ The stud on each pole, its thread and how far it stands over the pole: a nut on each holds a
   * busbar or a lug. EVE's cells have none: the seller welds it on. A tapped terminal takes one
   * screwed in.
   */
  readonly cellStudD: number;
  readonly cellStudHeight: number;
  /** The most each terminal may be tightened to, in N·m: EVE's. */
  readonly cellTerminalTorque: number;
  /** The vent, in the middle of its top: its width across the cell, and its length along its thickness. */
  readonly cellVentW: number;
  readonly cellVentLen: number;
  /** Mass, for the bill of materials. */
  readonly cellWeightKg: number;
  /** Its ratings, for the rating plate: its nominal voltage, its capacity, its charge cut-off and its discharge cut-off. */
  readonly cellVoltage: number;
  readonly cellCapacityAh: number;
  readonly cellChargeVoltage: number;
  readonly cellCutoffVoltage: number;
  /** The coldest it may be charged at, in °C: charged colder, a LiFePO4 cell plates lithium. */
  readonly cellChargeTempMin: number;

  /** Cells in the stack. */
  readonly stackCellCount: number;
  /** The yellow fibreglass separator, between each pair of cells and on both outer faces. */
  readonly stackSeparatorT: number;
  /**
   * The stack between the end plates, always: a shim at each end, a spare separator or as many as
   * it takes, makes up what the cells leave. The box and the rods are sized for it.
   */
  readonly stackLenMax: number;
  /**
   * The clamp on the stack, in kgf: EVE's, at which it measures a cell's thickness. The rods share
   * it, and their disc springs are its gauge: the bill of materials gives the height to tighten them to.
   */
  readonly stackPreloadKgf: number;
  /**
   * Each busbar's thickness: a flexible bar from one cell's terminal to the next's, as wide as the
   * terminals and rounded round them, on their studs, a nut on each.
   */
  readonly stackBusbarThickness: number;
  /** The loop each busbar stands up in over its joint, so it gives as the cells breathe: its inside radius. */
  readonly stackBusbarLoopR: number;

  /** Each cell's cassette, the printed tray it stands in on the rods: its floor under the cell. */
  readonly cassetteFloor: number;
  /** The cell's clearance in it, beside its walls and under its lips. */
  readonly cassetteClearance: number;
  /** Its lip over each of the cell's shoulders: how far in over the cell from its edge, short of the terminals. */
  readonly cassetteLip: number;
  /** Each cassette short of its cell's faces at each end, so it never takes the preload. */
  readonly cassetteEnd: number;

  /**
   * The end plate's thickness at its edges, the same printed or aluminium: each rod's landing,
   * and what seats in the bottom plate's pocket.
   */
  readonly epThickness: number;
  /** Plate above the cells' terminals, for the busbars and cables to clear. */
  readonly epTerminalClearance: number;
  /** Each corner of the end plate, rounded: its radius. */
  readonly epCornerRadius: number;
  /** The printed end plate's ribs on its outer face: evenly spaced vertical and horizontal ribs between its side bands. */
  readonly epRibCountV: number;
  readonly epRibCountH: number;
  /** Each rib's thickness, and its height off the slab: as far out as the box leaves room. */
  readonly epRibThickness: number;
  readonly epRibHeight: number;
  /**
   * Each rod's pocket in the printed end plate's side band, round its washer, springs and nut and
   * open to the side edge: its diameter, room for a socket on the nut. An aluminium plate thicker
   * than epThickness is milled back as far along its side edges.
   */
  readonly epPocketD: number;
  /**
   * The cap printed over an aluminium end plate's top band, the terminal band: its wall over both
   * faces and the top edge. The printed end plate's top band stands as far out, so the two seat in
   * the middle plate's pocket alike.
   */
  readonly epCapThickness: number;
  /** The hand slot through the end plate's top band, and its cap, to lift the pack by: its length and height. */
  readonly epSlotWidth: number;
  readonly epSlotHeight: number;
  /** Aluminium end plates, each under a printed cap, in place of the printed ones: on the same rods, in the same box. */
  readonly epAluminium: boolean;
  /**
   * The aluminium end plate's thickness: epThickness for a flat plate cut from sheet, the better
   * buy; thicker, milled back to epThickness round its edges, for its landings, the pockets and
   * its cap, it bends less, for the cost of the machining.
   */
  readonly epAluminiumThickness: number;

  /** The M6 tie rods: nominal diameter. */
  readonly rodDiameter: number;
  /**
   * Rod surface to cell edge, exactly: the rod and the end plate's margin both derive from it, and
   * the cassettes' wall between them is this, less the hole's play and cassetteClearance.
   */
  readonly rodBatteryClearance: number;
  /** The three rods up each side, centred on the cells' height, this far apart. */
  readonly rodSpacing: number;
  /** Added to the rod for its hole through the end plates and the cassettes, across the diameter. */
  readonly rodHoleClearance: number;
  /** The rod's hex nut across the flats, with its fit. */
  readonly rodNutAf: number;
  /** Plate left round the nut's corners, out to the end plate's side edge. */
  readonly rodNutWall: number;
  /** The nut's thickness. */
  readonly rodNutT: number;
  /** The washer on each landing, under the springs: its outside diameter and its thickness. */
  readonly rodWasherD: number;
  readonly rodWasherT: number;
  /**
   * The disc springs (DIN 2093) under each nut, stacked alternately: how many at each end, their
   * outside diameter and bore, their thickness, and their height unloaded.
   */
  readonly rodDiscCount: number;
  readonly rodDiscD: number;
  readonly rodDiscBoreD: number;
  readonly rodDiscT: number;
  readonly rodDiscHeight: number;
  /** Rod proud of each landing: at least its washer, springs and nut, so it reaches through the nut. */
  readonly rodProtrusion: number;
}

export const packDefaults: PackParams = {
  cellWidth: 173.7,
  cellHeightBody: 204.6,
  cellHeightTotal: 207.5,
  cellThickness: 72,
  cellTabDistance: 123,
  cellTerminalD: 27.4,
  cellTerminalLen: 33.9,
  cellPoleD: 16,
  cellStudD: 6,
  cellStudHeight: 13,
  cellTerminalTorque: 6,
  cellVentW: 19,
  cellVentLen: 31,
  cellWeightKg: 5.42,
  cellVoltage: 3.2,
  cellCapacityAh: 280,
  cellChargeVoltage: 3.65,
  cellCutoffVoltage: 2.5,
  cellChargeTempMin: 0,
  stackCellCount: 4,
  stackSeparatorT: 0.5,
  stackLenMax: 291.5,
  stackPreloadKgf: 300,
  stackBusbarThickness: 2,
  stackBusbarLoopR: 5,
  cassetteFloor: 2.5,
  cassetteClearance: 0.4,
  cassetteLip: 8,
  cassetteEnd: 2,
  epThickness: 8,
  epTerminalClearance: 25,
  epCornerRadius: 3,
  epRibCountV: 3,
  epRibCountH: 7,
  epRibThickness: 4,
  epRibHeight: 10,
  epPocketD: 17,
  epCapThickness: 1.5,
  epSlotWidth: 90,
  epSlotHeight: 14,
  epAluminium: false,
  epAluminiumThickness: 8,
  rodDiameter: 6,
  rodBatteryClearance: 2.5,
  rodSpacing: 80,
  rodHoleClearance: 0.6,
  rodNutAf: 11,
  rodNutWall: 1,
  rodNutT: 5,
  rodWasherD: 12,
  rodWasherT: 1.6,
  rodDiscCount: 4,
  rodDiscD: 12.5,
  rodDiscBoreD: 6.2,
  rodDiscT: 0.7,
  rodDiscHeight: 1,
  rodProtrusion: 10.6,
};

/** What the pack takes from the pocket it stands in: its depth, its fit, and the pads the middle plate bears on, as squeezed. */
export interface PackPocket {
  readonly depth: number;
  readonly clearance: number;
  readonly padT: number;
}

const cos30 = Math.cos(Math.PI / 6);

/** ISO 7089 washers, by thread: each one's outside diameter and its thickness. */
const WASHERS: Readonly<Record<number, { readonly d: number; readonly t: number }>> = {
  5: { d: 10, t: 1 },
  6: { d: 12, t: 1.6 },
  8: { d: 16, t: 1.6 },
};
export const isoWasher = (thread: number) => {
  const washer = WASHERS[thread];
  if (washer === undefined) throw new RangeError(`no washer for M${thread}`);
  return washer;
};
/** A hole for a stud, a bolt or a rod of diameter `d` to pass through a busbar or a lug. */
export const clearHole = (d: number) => d + 0.6;
/**
 * The steps in the plastic round a pole, scaled off EVE's drawing: the top of the foot, and the
 * ring that stands on it, across and up. Drawn only: what clears a terminal clears all of it, as
 * wide as its foot and as tall as its pole.
 */
const TERMINAL_STEPS = { footH: 1.2, ringD: 24, ringH: 2.4 } as const;
/** How deep the vent is drawn, sunk in the cell's top. */
const VENT_DEPTH = 0.5;

/**
 * The pack's dimensions, derived from its parameters and its pocket.
 *
 * Across, from a cell's edge outwards: `rodBatteryClearance` of air, the rod to its centre, the
 * nut's corner radius, `rodNutWall` to the end plate's side edge. The plate's margin is the sum,
 * so it is exactly as wide as the rods need. The cassette's wall stands between the cell and the
 * rod's hole, its sleeve round the hole as thick again outside it.
 *
 * Up, from the pack's underside: the cassette's floor, the cell, `epTerminalClearance` to the
 * aluminium end plate's top, and its cap over that, the pack's top: the cassettes' and both end
 * plates'. The rods are centred on the cells' height.
 */
export function packDims(g: PackParams, pocket: PackPocket) {
  const rodNutR = g.rodNutAf / 2 / cos30;
  /** A rod's centre, in from the end plate's side edge. */
  const rodInset = rodNutR + g.rodNutWall;
  /** The cell's edge, in from the end plate's side edge. */
  const epMargin = rodInset + g.rodDiameter / 2 + g.rodBatteryClearance;
  const epWidth = g.cellWidth + 2 * epMargin;
  const rodHoleD = g.rodDiameter + g.rodHoleClearance;
  const holeR = rodHoleD / 2;
  const n = g.stackCellCount;
  const stackLen = n * g.cellThickness + (n + 1) * g.stackSeparatorT;
  /** The cells' feet, and their terminals' tops. */
  const cellZ = g.cassetteFloor;
  const cellTop = cellZ + g.cellHeightTotal;
  /** The aluminium end plate's height; the pack's top, over its cap. */
  const epHeight = cellTop + g.epTerminalClearance;
  const top = epHeight + g.epCapThickness;
  const rodCentreZ = cellZ + g.cellHeightTotal / 2;
  /** The middle plate's underside, bearing on the pads on the pack's top. */
  const midUnder = top + pocket.padT - pocket.depth;
  // Where the end plates are thicker than epThickness: above the bottom plate's pocket, and under the middle plate.
  const footZ = pocket.depth + pocket.clearance;
  const bodyZ = midUnder - pocket.clearance;
  // The hand slot's middle: halfway between the cells' tops and the middle plate.
  const slotZ = (cellTop + midUnder) / 2;
  // The printed end plate's head band, solid round the hand slot, from a rib's thickness under it.
  const headZ = slotZ - g.epSlotHeight / 2 - g.epRibThickness;
  const epDepth = g.epThickness + g.epRibHeight;
  const rodReach = g.epThickness + g.rodProtrusion;
  const reach = Math.max(epDepth, g.epAluminiumThickness, g.epThickness + g.epCapThickness, rodReach);
  const wall = g.rodBatteryClearance - g.rodHoleClearance / 2 - g.cassetteClearance;
  return {
    rodNutR,
    rodInset,
    epMargin,
    epWidth,
    epHeight,
    rodHoleD,
    rodCentreZ,
    stackLen,
    /** What each shim takes up: half what the stack is short of stackLenMax. */
    takeUp: (g.stackLenMax - stackLen) / 2,
    cellZ,
    cellTop,
    top,
    padT: pocket.padT,
    midUnder,
    footZ,
    bodyZ,
    slotZ,
    headZ,
    /** Each of the printed end plate's side bands, from its side edge: the rods' pockets, and a rib's thickness inside them. */
    sideBand: rodInset + g.epPocketD / 2 + g.epRibThickness,
    /** The gap between each of its horizontal ribs: one on its foot, the gaps all alike, the last under its head band. */
    ribGap: (headZ - footZ - g.epRibCountH * g.epRibThickness) / Math.max(1, g.epRibCountH),
    /** The printed end plate, out from its inner face. */
    epDepth,
    /** An aluminium end plate milled back round its edges: as far in from each side edge as the printed plate's pockets. */
    aluminiumSide: rodInset + g.epPocketD / 2,
    /** How far beyond each end plate's inner face the pack reaches, printed or aluminium, its rods' tips and all. */
    reach,
    /** Each rod's tip, out from its end plate's inner face; the rod, tip to tip. */
    rodReach,
    rodLen: g.stackLenMax + 2 * rodReach,
    /** The pack, end to end. */
    packLen: g.stackLenMax + 2 * reach,
    /**
     * The cassette, across from the end plates' -x edge and up: its wall's thickness; the wall's
     * face beside the cell, and outside it, where the rods' holes meet it; the sleeves', foot's and
     * blocks' outer face; where each lip ends over the cell; the foot's top, in the bottom plate's
     * pocket; each sleeve's half height; the lips' underside; and its length.
     */
    cassette: {
      wall,
      inner: epMargin - g.cassetteClearance,
      outer: rodInset + holeR,
      flange: rodInset - holeR - wall,
      lip: epMargin + g.cassetteLip,
      footZ: pocket.depth,
      sleeve: holeR + wall,
      lipZ: cellZ + g.cellHeightBody + g.cassetteClearance,
      len: g.cellThickness - 2 * g.cassetteEnd,
    },
    rodCentres: rodLayout(epWidth, rodInset, rodCentreZ, g.rodSpacing),
  };
}

export type PackDims = ReturnType<typeof packDims>;

/** Standard gravity, N per kgf. */
export const KGF = 9.80665;
/** Spring steel's modulus, N/mm², and Poisson's ratio, as DIN EN 16983 (formerly DIN 2093) takes them. */
const SPRING_E = 206000;
const SPRING_NU = 0.3;

/**
 * One disc spring's load in N, pressed `s` from unloaded: Almen and László's formula, as
 * DIN EN 16983 (formerly DIN 2093) gives it for a disc without flats.
 */
export function discLoad(g: PackParams, s: number): number {
  const t = g.rodDiscT;
  const h0 = g.rodDiscHeight - t;
  const delta = g.rodDiscD / g.rodDiscBoreD;
  const k1 = ((delta - 1) / delta) ** 2 / (Math.PI * ((delta + 1) / (delta - 1) - 2 / Math.log(delta)));
  const stiffness = ((4 * SPRING_E) / (1 - SPRING_NU ** 2)) * (t ** 4 / (k1 * g.rodDiscD ** 2));
  return stiffness * (s / t) * ((h0 / t - s / t) * (h0 / t - s / (2 * t)) + 1);
}

/**
 * The preload on the rods, and what it does to their disc springs. Each rod takes its share of
 * `stackPreloadKgf`, the same through every spring on it, stacked alternately, at both its ends.
 *
 *   - `perRod`, in N, and `max`: a spring's load at three quarters flat, as far as DIN EN 16983
 *     holds its load to the formula;
 *   - `press`: how far each spring is pressed by it; `height`, the springs under each nut then,
 *     and `unloaded`, before;
 *   - `travel`: how much further the stack may grow before the springs go flat, and `flatKgf`, the
 *     clamp on it then. Past that, the end plates and the rods take the growth.
 */
export function rodPreload(g: PackParams, d: PackDims) {
  const nRod = d.rodCentres.length;
  const perRod = (g.stackPreloadKgf * KGF) / nRod;
  const h0 = g.rodDiscHeight - g.rodDiscT;
  const max = discLoad(g, 0.75 * h0);
  // The load rises with the press up to three quarters flat: halve the interval to the preload.
  let [lo, hi] = [0, 0.75 * h0];
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (discLoad(g, mid) < perRod) lo = mid;
    else hi = mid;
  }
  const press = (lo + hi) / 2;
  return {
    perRod,
    max,
    press,
    height: g.rodDiscCount * (g.rodDiscHeight - press),
    unloaded: g.rodDiscCount * g.rodDiscHeight,
    travel: 2 * g.rodDiscCount * (h0 - press),
    flatKgf: (nRod * discLoad(g, h0)) / KGF,
  };
}

/**
 * The six rod centres, across and up: a column of three down each side, `spacing` apart about
 * `centreZ`, `xInset` in from each side edge. A rod's x is the same whatever its height, so every
 * rod clears the cells on x alone.
 */
export function rodLayout(w: number, xInset: number, centreZ: number, spacing: number): Vec2[] {
  return [xInset, w - xInset].flatMap((x) => [-1, 0, 1].map((k): Vec2 => [x, centreZ + k * spacing]));
}

/** The hand slot's area: a stadium. */
export const slotArea = (g: PackParams) => (g.epSlotWidth - g.epSlotHeight) * g.epSlotHeight + (Math.PI * g.epSlotHeight ** 2) / 4;

/** Throws a `DesignError` naming the first pack parameter out of range. */
export function packChecks(g: PackParams, d: PackDims): void {
  const whole = Number.isInteger;
  const c = d.cassette;
  const [bottomRod, , topRod] = d.rodCentres.map(([, z]) => z) as [number, number, number];
  check(g.cellWidth > 0 && g.cellHeightBody > 0 && g.cellThickness > 0, 'the cell dimensions must be positive');
  check(g.cellHeightTotal >= g.cellHeightBody, 'cellHeightTotal must be at least cellHeightBody (it includes the terminals)');
  check(
    g.cellTerminalD > 0 && g.cellTabDistance + g.cellTerminalD <= g.cellWidth,
    'the cell terminals must fit across its width (cellTabDistance + cellTerminalD <= cellWidth)',
  );
  check(g.stackCellCount >= 1 && whole(g.stackCellCount), 'stackCellCount must be a whole number, at least 1');
  check(g.stackSeparatorT >= 0, 'stackSeparatorT must be non-negative');
  check(g.stackBusbarThickness > 0 && g.stackBusbarLoopR > 0, 'stackBusbarThickness and stackBusbarLoopR must be positive');
  check(
    2 * (g.stackBusbarLoopR + g.stackBusbarThickness) < g.cellThickness + g.stackSeparatorT - g.cellTerminalD,
    "a busbar's loop runs into the terminals either side of its joint (stackBusbarLoopR)",
  );
  const studs = isoSizes.filter((size) => size in WASHERS);
  check(studs.includes(g.cellStudD), `cellStudD must be a metric size the ISO tables carry (${studs.join(', ')})`);
  check(
    g.cellStudD < g.cellPoleD && g.cellPoleD < TERMINAL_STEPS.ringD && TERMINAL_STEPS.ringD < g.cellTerminalD && g.cellTerminalD <= g.cellTerminalLen,
    "the terminal's stud, its pole, the plastic round it and its foot's tips must each be wider than the last (cellStudD, cellPoleD, cellTerminalD, cellTerminalLen)",
  );
  check(
    g.cellStudHeight >= g.stackBusbarThickness + isoWasher(g.cellStudD).t + isoNut(g.cellStudD).thickness,
    "the terminals' studs stop short of their nuts over the busbars (cellStudHeight, stackBusbarThickness)",
  );
  check(g.cellTerminalTorque > 0, 'cellTerminalTorque must be positive');
  check(
    g.cellVentW > 0 && g.cellVentLen > g.cellVentW && g.cellVentLen < g.cellThickness && g.cellVentW + g.cellTerminalD < g.cellTabDistance,
    "the cell's vent does not fit between its terminals (cellVentW, cellVentLen)",
  );
  check(
    d.stackLen <= g.stackLenMax,
    'the stack is longer than the pack is sized for (raise stackLenMax, or check cellThickness and stackCellCount)',
  );
  // The rods and what is on them.
  check(g.rodBatteryClearance > 0, 'rodBatteryClearance must be positive');
  check(g.rodSpacing > 0, 'rodSpacing must be positive');
  check(g.rodDiameter > 0 && g.rodHoleClearance >= 0, 'rodDiameter must be positive and rodHoleClearance non-negative');
  check(d.rodHoleD < g.rodNutAf, 'the rod hole must be smaller than the nut across its flats (rodNutAf)');
  check(g.rodNutWall >= 0, 'rodNutWall must be non-negative');
  check(
    g.rodNutT > 0 && g.rodWasherT > 0 && g.rodWasherD > d.rodHoleD,
    'the nut and washer must have a thickness, and the washer must be wider than the rod hole (rodNutT, rodWasherT, rodWasherD)',
  );
  check(
    g.rodDiscCount >= 0 &&
      whole(g.rodDiscCount) &&
      g.rodDiscT > 0 &&
      g.rodDiscHeight > g.rodDiscT &&
      g.rodDiscBoreD > g.rodDiameter &&
      g.rodDiscD > g.rodDiscBoreD,
    'rodDiscCount must be a whole number, and each disc spring taller than it is thick, its bore over the rod and its outside over its bore (rodDiscT, rodDiscHeight, rodDiscBoreD, rodDiscD)',
  );
  check(
    Math.max(g.rodWasherD, g.rodDiscD) / 2 <= d.rodInset,
    "a washer or a disc spring runs off its landing past the end plate's side edge (reduce rodWasherD or rodDiscD, or raise rodNutWall)",
  );
  check(
    g.rodProtrusion >= g.rodWasherT + g.rodDiscCount * g.rodDiscHeight + g.rodNutT,
    'the rods stop short of their nuts (rodProtrusion must be at least rodWasherT, the disc springs and rodNutT)',
  );
  check(g.stackPreloadKgf > 0, 'stackPreloadKgf must be positive');
  check(
    g.rodDiscCount === 0 || rodPreload(g, d).perRod <= rodPreload(g, d).max,
    'the preload presses the disc springs past three quarters flat, beyond where their load follows the formula (lower stackPreloadKgf, or fit stiffer springs: rodDiscT, rodDiscD)',
  );
  // The cassettes.
  check(g.cassetteFloor > 0 && g.cassetteClearance >= 0, 'cassetteFloor must be positive and cassetteClearance non-negative');
  check(
    c.wall > 0,
    'the cassettes have no wall between the rods and the cells (rodBatteryClearance must be more than half rodHoleClearance and cassetteClearance together)',
  );
  check(c.flange > 0, "the cassettes' sleeves stand out past the end plates' side edges (raise rodNutWall, or reduce rodHoleClearance)");
  check(
    g.cassetteLip > 0 && g.cassetteLip < (g.cellWidth - g.cellTabDistance - g.cellTerminalD) / 2,
    "the cassettes' lips must reach over the cells and stop short of their terminals (cassetteLip)",
  );
  check(g.cassetteEnd > 0 && c.len > 0, 'cassetteEnd must be positive and leave the cassette a length');
  check(c.footZ < bottomRod - c.sleeve, "the bottom rods' sleeves run into the cassettes' feet (rodSpacing, packPocketDepth)");
  check(g.rodSpacing > 2 * c.sleeve, "the cassettes' sleeves run into each other (rodSpacing)");
  check(topRod + c.sleeve < c.lipZ, "the top rods' sleeves run into the cassettes' lips (rodSpacing)");
  // The end plates.
  check(g.epThickness > 0 && g.epTerminalClearance >= 0, 'epThickness must be positive and epTerminalClearance non-negative');
  check(g.epCapThickness > 0, 'epCapThickness must be positive');
  check(
    g.epCornerRadius > 0 && g.epCornerRadius <= d.footZ && g.epCornerRadius <= d.top - d.bodyZ,
    "the end plate's rounded corners run past its bottom and top bands (epCornerRadius)",
  );
  check(
    g.epRibThickness > 0 &&
      g.epRibHeight > 0 &&
      g.epRibCountH >= 1 &&
      whole(g.epRibCountH) &&
      g.epRibCountV >= 0 &&
      whole(g.epRibCountV),
    'epRibThickness and epRibHeight must be positive, epRibCountH a whole number, at least 1, and epRibCountV a whole number',
  );
  check(
    g.epPocketD / 2 > Math.max(d.rodNutR, g.rodWasherD / 2, g.rodDiscD / 2),
    "a rod's pocket in the printed end plate is narrower than its nut, washer or disc springs (epPocketD)",
  );
  check(g.rodSpacing > g.epPocketD, "the rods' pockets in the printed end plate run into each other (rodSpacing, epPocketD)");
  check(
    bottomRod - g.epPocketD / 2 >= d.footZ && topRod + g.epPocketD / 2 <= d.headZ,
    "a rod's pocket runs out of the printed end plate's side band, into its foot or its head band (rodSpacing, epPocketD)",
  );
  check(
    g.epSlotHeight > 0 && g.epSlotWidth > g.epSlotHeight,
    'the hand slot must be longer than it is tall (epSlotWidth, epSlotHeight)',
  );
  check(
    d.slotZ - g.epSlotHeight / 2 > d.cellTop && d.slotZ + g.epSlotHeight / 2 < d.bodyZ,
    "the hand slot runs down past the cells' tops or up into the middle plate (epSlotHeight, epTerminalClearance)",
  );
  const between = d.epWidth - 2 * d.sideBand;
  check(between > g.epSlotWidth, "the printed end plate's side bands run into its hand slot (epSlotWidth, epPocketD)");
  check(
    g.epRibCountV === 0 || between / (g.epRibCountV + 1) > g.epRibThickness,
    'the vertical ribs would run into each other or the side bands (reduce epRibCountV or epRibThickness)',
  );
  check(d.ribGap > 0, 'the horizontal ribs would run into each other or the head band (reduce epRibCountH or epRibThickness)');
  check(
    g.epAluminiumThickness >= g.epThickness,
    'the aluminium end plate must be at least epThickness thick, the landing the rods and pockets are sized for (epAluminiumThickness)',
  );
  // The cap's wall over an aluminium plate's inner face stands into the stack's end, over the
  // shim and the end separator: the end cassettes start past it.
  check(
    d.takeUp + g.stackSeparatorT + g.cassetteEnd >= g.epCapThickness,
    "the end cassettes run into the aluminium end plates' caps (cassetteEnd, epCapThickness)",
  );
}

// ---------------------------------------------------------------------------
// The end plates and the cap
// ---------------------------------------------------------------------------

/** A rectangle's outline, its corners rounded to `r`. */
export function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): Outline {
  return new Outline([x0 + r, y0])
    .lineTo([x1 - r, y0])
    .arcTo([x1 - r, y0 + r], [x1, y0 + r], 'ccw')
    .lineTo([x1, y1 - r])
    .arcTo([x1 - r, y1 - r], [x1 - r, y1], 'ccw')
    .lineTo([x0 + r, y1])
    .arcTo([x0 + r, y1 - r], [x0, y1 - r], 'ccw')
    .lineTo([x0, y0 + r])
    .arcTo([x0 + r, y0 + r], [x0 + r, y0], 'ccw')
    .close();
}

/** The hand slot, in an end plate's frame: through it from `z0` for `h`. */
function handSlot(g: PackParams, d: PackDims, z0: number, h: number): ValidSolid {
  const r = g.epSlotHeight / 2;
  const [x0, x1] = [d.epWidth / 2 - g.epSlotWidth / 2 + r, d.epWidth / 2 + g.epSlotWidth / 2 - r];
  const y = d.slotZ;
  const stadium = new Outline([x0, y - r])
    .lineTo([x1, y - r])
    .arcTo([x1, y], [x1, y + r], 'ccw')
    .lineTo([x0, y + r])
    .arcTo([x0, y], [x0, y - r], 'ccw')
    .close();
  return prism(stadium.drawing(), z0, h);
}

/** Each rod's hole through an end plate, in its frame, from `z0` for `h`. */
const rodHoles = (d: PackDims, z0: number, h: number) => d.rodCentres.map(([x, y]) => cylinder(d.rodHoleD / 2, h, { at: [x, y, z0] }));

/**
 * The printed end plate, as it prints, inner face down: a slab `epThickness` thick, rounded at its
 * corners, a plain hole for each rod. On its outer face, between the bottom plate's pocket and the
 * middle plate, it stands out `epRibHeight` off the slab: a solid band down each side edge, a
 * pocket in it round each rod's landing, open to the edge, room for the springs and a socket on
 * the nut; a solid head band across its top, the hand slot through it; and between them a grid of
 * `epRibCountH` horizontal and `epRibCountV` vertical ribs. Above, in the middle plate's pocket,
 * its top band stands out only as far as the cap over an aluminium plate. Every face it stands on
 * is flat, so it prints without supports.
 */
export function endPlate(g: PackParams, d: PackDims): ValidSolid {
  const [w, T, D, t] = [d.epWidth, g.epThickness, d.epDepth, g.epRibThickness];
  const outline = roundedRect(0, 0, w, d.top, g.epCornerRadius);
  const slab = prism(outline.drawing(), 0, T);
  const out = (x0: number, y0: number, x1: number, y1: number) => boxBetween(x0, y0, T, x1, y1, D);
  const s = d.sideBand;
  const bands = [
    out(0, d.footZ, s, d.bodyZ),
    out(w - s, d.footZ, w, d.bodyZ),
    out(s, d.headZ, w - s, d.bodyZ),
    // The top band, rounded with the slab at its corners.
    common(prism(outline.drawing(), T, g.epCapThickness), boxBetween(-1, d.bodyZ, T - 1, w + 1, d.top + 1, T + g.epCapThickness + 1)),
  ];
  const ribs = [
    ...Array.from({ length: g.epRibCountH }, (_, k) => {
      const y = d.footZ + k * (t + d.ribGap);
      return out(s, y, w - s, y + t);
    }),
    ...Array.from({ length: g.epRibCountV }, (_, k) => {
      const x = s + ((k + 1) * (w - 2 * s)) / (g.epRibCountV + 1);
      return out(x - t / 2, d.footZ, x + t / 2, d.headZ);
    }),
  ];
  const r = g.epPocketD / 2;
  const pockets = d.rodCentres.map(([x, y]) => {
    const toEdge = x < w / 2 ? boxBetween(-1, y - r, T, x, y + r, D + 1) : boxBetween(x, y - r, T, w + 1, y + r, D + 1);
    return fuseSolids([cylinder(r, D + 1 - T, { at: [x, y, T] }), toEdge]);
  });
  return cutTools(fuseSolids([slab, ...bands, ...ribs]), [...pockets, ...rodHoles(d, -1, D + 2), handSlot(g, d, -1, D + 2)]);
}

/**
 * The aluminium end plate, as it is cut, inner face down: a plate `epHeight` tall, rounded at its
 * corners, a plain hole for each rod and the hand slot. Thicker than `epThickness`, it is milled
 * back to that round its edges: down each side as far in as the printed plate's pockets, along its
 * bottom out of the bottom plate's pocket, and along its top under its cap.
 */
export function aluminiumEndPlate(g: PackParams, d: PackDims): ValidSolid {
  const [w, T, A] = [d.epWidth, g.epThickness, g.epAluminiumThickness];
  const slab = prism(roundedRect(0, 0, w, d.epHeight, g.epCornerRadius).drawing(), 0, T);
  const body = A > T ? fuseSolids([slab, boxBetween(d.aluminiumSide, d.footZ, T, w - d.aluminiumSide, d.cellTop, A)]) : slab;
  return cutTools(body, [...rodHoles(d, -1, A + 2), handSlot(g, d, -1, A + 2)]);
}

/**
 * The cap over the aluminium end plate's top band, in the plate's frame: a channel over its top
 * edge and down both faces to the cells' tops, `epCapThickness` thick. Over the plate's rounded
 * corners it is left square. The hand slot's notch is through both its walls: the slot's top half,
 * and below it the slot's length down to the walls' edges, so printed on its top, its walls
 * standing up, nothing bridges.
 */
export function endPlateCap(g: PackParams, d: PackDims): ValidSolid {
  const [w, T, c] = [d.epWidth, g.epThickness, g.epCapThickness];
  const outer = boxBetween(0, d.cellTop, -c, w, d.top, T + c);
  const [z0, z1] = [-c - 1, T + c + 1];
  const below = boxBetween(w / 2 - g.epSlotWidth / 2, d.cellTop - 1, z0, w / 2 + g.epSlotWidth / 2, d.slotZ, z1);
  return cutTools(outer, [boxBetween(-1, d.cellTop - 1, 0, w + 1, d.epHeight, T), handSlot(g, d, z0, z1 - z0), below]);
}

/** The cap as it prints: on its top, its two walls standing up. */
export function capPrinted(cap: ValidSolid): ValidSolid {
  const turned = rotate(cap, -90, { axis: [1, 0, 0] });
  const q = getBounds(turned);
  return translate(turned, [-q.xMin, -q.yMin, -q.zMin]);
}

/**
 * An end plate from its own frame into the pack's: its inner face on the stack's end, its outer
 * face away from it. `second` stands it at the far end, turned to face the other way.
 */
export function placeEndPlate(shape: Shape3D, g: PackParams, d: PackDims, second = false): Shape3D {
  const first = rotate(shape, 90, { axis: [1, 0, 0] });
  return second ? rotate(first, 180, { at: [d.epWidth / 2, g.stackLenMax / 2, 0], axis: [0, 0, 1] }) : first;
}

// ---------------------------------------------------------------------------
// The cassette
// ---------------------------------------------------------------------------

/**
 * The cassette's section, across the pack, anticlockwise: its floor; up each side its wall, and
 * outside it a foot in the bottom plate's pocket and a sleeve round each rod; and over each of
 * the cell's shoulders a lip, up to the pack's top as a block the middle plate bears on.
 */
export function cassetteSection(g: PackParams, d: PackDims): Vec2[] {
  const c = d.cassette;
  const w = d.epWidth;
  const zs = d.rodCentres.slice(0, 3).map(([, z]) => z);
  // Up the right side, out to the flange round each sleeve and back; down the left, mirrored.
  const right: Vec2[] = [
    [w - c.flange, 0],
    [w - c.flange, c.footZ],
    [w - c.outer, c.footZ],
    ...zs.flatMap((z): Vec2[] => [
      [w - c.outer, z - c.sleeve],
      [w - c.flange, z - c.sleeve],
      [w - c.flange, z + c.sleeve],
      [w - c.outer, z + c.sleeve],
    ]),
    [w - c.outer, c.lipZ],
    [w - c.flange, c.lipZ],
    [w - c.flange, d.top],
    [w - c.lip, d.top],
    [w - c.lip, c.lipZ],
    [w - c.inner, c.lipZ],
    [w - c.inner, g.cassetteFloor],
  ];
  const left = right.map(([x, z]): Vec2 => [w - x, z]).reverse();
  return [[c.flange, 0], ...right, ...left.slice(0, -1)];
}

/** One cassette, in the pack's frame, y = 0..its length: its section run along the stack, its rods' holes through it. */
export function cassette(g: PackParams, d: PackDims): ValidSolid {
  const len = d.cassette.len;
  const body = translate(rotate(prism(Outline.polygon(cassetteSection(g, d)).drawing(), 0, len), 90, { axis: [1, 0, 0] }), [0, len, 0]);
  return cutTools(
    body,
    d.rodCentres.map(([x, z]) => cylinder(d.rodHoleD / 2, len + 2, { at: [x, -1, z], axis: [0, 1, 0] })),
  );
}

/** A cassette as it prints, on its end, its section on the bed: nothing in it overhangs. */
export function cassettePrinted(shape: ValidSolid): ValidSolid {
  const turned = rotate(shape, -90, { axis: [1, 0, 0] });
  const q = getBounds(turned);
  return translate(turned, [-q.xMin, -q.yMin, -q.zMin]);
}

// ---------------------------------------------------------------------------
// The cells, separators, rods and their hardware (bought in, not printed)
// ---------------------------------------------------------------------------

/**
 * One cell, standing on z = 0 at the origin: its body, its vent sunk in the middle of its top, and
 * each side a terminal: a plastic foot with a tip each way along the cell, a ring on it, the pole
 * up through them to cellHeightTotal, and the stud on the pole.
 */
export function cell(g: PackParams): ValidSolid {
  const top = g.cellHeightBody;
  const boss = g.cellHeightTotal - top;
  const [mx, my] = [g.cellWidth / 2, g.cellThickness / 2];
  const body = boxBetween(0, 0, 0, g.cellWidth, g.cellThickness, top);
  const [vr, run] = [g.cellVentW / 2, (g.cellVentLen - g.cellVentW) / 2];
  const vent = new Outline([mx + vr, my - run])
    .lineTo([mx + vr, my + run])
    .arcTo([mx, my + run], [mx - vr, my + run], 'ccw')
    .lineTo([mx - vr, my - run])
    .arcTo([mx, my - run], [mx + vr, my - run], 'ccw');
  const { footH, ringD, ringH } = TERMINAL_STEPS;
  const steps = (x: number, y: number) => {
    const [r, tip] = [g.cellTerminalD / 2, g.cellTerminalLen / 2];
    const up = (d: number, h: number) => cylinder(d / 2, h + EPS, { at: [x, y, top - EPS] });
    // Each tip runs out from the foot's round along its tangents.
    const [u, v] = [(r * Math.sqrt(tip * tip - r * r)) / tip, (r * r) / tip];
    const tips = Outline.polygon([
      [x, y - tip],
      [x + u, y - v],
      [x + u, y + v],
      [x, y + tip],
      [x - u, y + v],
      [x - u, y - v],
    ]);
    const plastic = boss > ringH ? [up(2 * r, footH), prism(tips.drawing(), top - EPS, footH + EPS), up(ringD, ringH)] : [];
    return [...plastic, up(g.cellPoleD, boss), up(g.cellStudD, boss + g.cellStudHeight)];
  };
  const terminals = [-1, 1].flatMap((side) => steps(mx + (side * g.cellTabDistance) / 2, my));
  return fuseSolids([cutTools(body, [prism(vent.drawing(), top - VENT_DEPTH, VENT_DEPTH + EPS)]), ...terminals]);
}

/** A fibreglass sheet over a cell's face, `t` thick, standing on z = 0 at the origin: a separator, or a shim. */
export function separator(g: PackParams, t = g.stackSeparatorT): ValidSolid {
  return boxBetween(0, 0, 0, g.cellWidth, t, g.cellHeightBody);
}

/** Where each shim, separator and cell starts along the stack, from the first end plate's inner face. */
export function stackLayout(g: PackParams) {
  const n = g.stackCellCount;
  const pitch = g.cellThickness + g.stackSeparatorT;
  const takeUp = (g.stackLenMax - (n * g.cellThickness + (n + 1) * g.stackSeparatorT)) / 2;
  return {
    takeUp,
    shims: takeUp > 0 ? [0, g.stackLenMax - takeUp] : [],
    separators: Array.from({ length: n + 1 }, (_, i) => takeUp + i * pitch),
    cells: Array.from({ length: n }, (_, i) => takeUp + g.stackSeparatorT + i * pitch),
  };
}

/**
 * Which side each busbar is on, one to each joint in series, cell `i`'s terminal to cell
 * `i + 1`'s: 1 at +x, -1 at -x. They alternate, the last on -x, so with an even count the
 * pack's negative, on its last cell, and its positive, on its first, both come out at +x.
 */
export const busbarSides = (n: number): (1 | -1)[] =>
  Array.from({ length: Math.max(0, n - 1) }, (_, i): 1 | -1 => ((n - 2 - i) % 2 === 1 ? 1 : -1));

/**
 * One busbar from (x, y0) to (x, y1), lying on terminals whose tops are at z: flat on each
 * terminal, rounded round it, a hole over its stud, and between them standing up in a loop over the
 * joint, a half ring `stackBusbarLoopR` inside, so it gives as the cells breathe without pulling at
 * their terminals.
 */
export function busbar(g: PackParams, x: number, y0: number, y1: number, z: number): ValidSolid {
  const r = g.cellTerminalD / 2;
  const t = g.stackBusbarThickness;
  const yj = (y0 + y1) / 2;
  const [ri, ro] = [g.stackBusbarLoopR, g.stackBusbarLoopR + t];
  const loop = cutTools(cylinder(ro, 2 * r, { at: [x - r, yj, z], axis: [1, 0, 0] }), [
    cylinder(ri, 2 * r + 2, { at: [x - r - 1, yj, z], axis: [1, 0, 0] }),
    boxBetween(x - r - 1, yj - ro - 1, z - ro - 1, x + r + 1, yj + ro + 1, z),
  ]);
  const bar = fuseSolids([
    cylinder(r, t, { at: [x, y0, z] }),
    cylinder(r, t, { at: [x, y1, z] }),
    boxBetween(x - r, y0, z, x + r, yj - ri, z + t),
    boxBetween(x - r, yj + ri, z, x + r, y1, z + t),
    loop,
  ]);
  return cutTools(
    bar,
    [y0, y1].map((y) => cylinder(clearHole(g.cellStudD) / 2, t + 2, { at: [x, y, z - 1] })),
  );
}

/** A rod, `len` long, along y from y = 0, centred on (x, z). */
export function rod(g: PackParams, x: number, z: number, len: number): ValidSolid {
  return cylinder(g.rodDiameter / 2, len, { at: [x, 0, z], axis: [0, 1, 0] });
}

/** A washer on the axis z, z = 0..`rodWasherT`, drawn round the rod's hole. */
export function washer(g: PackParams, d: PackDims): ValidSolid {
  return cutTools(cylinder(g.rodWasherD / 2, g.rodWasherT), [cylinder(d.rodHoleD / 2, g.rodWasherT + 2, { at: [0, 0, -1] })]);
}

/** A hex nut on the axis z, z = 0..`rodNutT`, `rodNutAf` across the flats, drawn round the rod. */
export function nut(g: PackParams): ValidSolid {
  return cutTools(prism(hexagonOutline(g.rodNutAf).drawing(), 0, g.rodNutT), [
    cylinder(g.rodDiameter / 2, g.rodNutT + 2, { at: [0, 0, -1] }),
  ]);
}

/** An ISO hex nut on its washer on the axis z, the washer's underside at z = 0, for a stud or bolt of diameter `d`. */
export function hexNut(d: number): ValidSolid {
  const [washer, { acrossFlats, thickness }] = [isoWasher(d), isoNut(d)];
  return cutTools(fuseSolids([cylinder(washer.d / 2, washer.t), prism(hexagonOutline(acrossFlats).drawing(), washer.t - EPS, thickness + EPS)]), [
    cylinder(d / 2, washer.t + thickness + 2, { at: [0, 0, -1] }),
  ]);
}

/** A disc spring on the axis z, z = 0..`rodDiscHeight`, unloaded: a cone shell `rodDiscT` thick, its outer rim down and its inner rim up. */
export function disc(g: PackParams): ValidSolid {
  const [R, r] = [g.rodDiscD / 2, g.rodDiscBoreD / 2];
  // The cones its faces lie on, through its rims, meet the axis this high over each.
  const apex = ((g.rodDiscHeight - g.rodDiscT) * R) / (R - r);
  const upper = fuseSolids([cylinder(R, g.rodDiscT), cone(R, 0, apex, { at: [0, 0, g.rodDiscT] })]);
  return cutTools(upper, [cone(R, 0, apex, { at: [0, 0, 0] }), cylinder(r, apex + g.rodDiscT + 2, { at: [0, 0, -1] })]);
}

/** A pack part placed in the pack's frame. */
export interface PackPart {
  readonly name: string;
  readonly kind: 'plate' | 'aluminium' | 'cell' | 'separator' | 'rod' | 'fastener' | 'busbar' | 'pad';
  readonly shape: Shape3D;
}

/** The pack's own shapes, built once by `design()`: an end plate in its own frame and its cap, if it has one; a cassette in the pack's frame. */
export interface PackShapes {
  readonly endPlate: Shape3D;
  readonly cap?: Shape3D;
  readonly cassette: Shape3D;
}

/**
 * The pack in its own frame: both end plates (and their caps), the stack between them — a shim at
 * each end, the separators, and each cell in its cassette — the six rods, and at each end of each
 * rod its washer, disc springs and nut; the busbars, and the pads on the pack's top. `gap` spreads
 * it along the stack for an exploded view: the first end plate stays put, the stack moves one gap
 * and the second end plate two, the rods growing to reach; each washer comes a gap off its plate,
 * its springs two and its nut three; each busbar and pad rises a gap, each busbar's nuts two.
 */
export function packParts(shapes: PackShapes, g: PackParams, d: PackDims, gap = 0): PackPart[] {
  const { shims, separators, cells, takeUp } = stackLayout(g);
  const along = (shape: Shape3D, y: number) => translate(shape, [0, y + gap, 0]);
  const stood = (shape: Shape3D) => translate(shape, [d.epMargin, 0, d.cellZ]);
  const [oneCell, oneSeparator] = [stood(cell(g)), stood(separator(g))];
  const ends = (shape: Shape3D) => [placeEndPlate(shape, g, d), translate(placeEndPlate(shape, g, d, true), [0, 2 * gap, 0])];
  const shimParts = takeUp > 0 ? shims.map((y, i): PackPart => ({ name: `shim-${i}`, kind: 'separator', shape: along(stood(separator(g, takeUp)), y) })) : [];
  return [
    ...ends(shapes.endPlate).map((shape, i): PackPart => ({ name: `end-plate-${i}`, kind: g.epAluminium ? 'aluminium' : 'plate', shape })),
    ...(shapes.cap === undefined ? [] : ends(shapes.cap).map((shape, i): PackPart => ({ name: `cap-${i}`, kind: 'plate', shape }))),
    ...shimParts,
    ...separators.map((y, i): PackPart => ({ name: `separator-${i}`, kind: 'separator', shape: along(oneSeparator, y) })),
    ...cells.map((y, i): PackPart => ({ name: `cell-${i}`, kind: 'cell', shape: along(oneCell, y) })),
    ...cells.map((y, i): PackPart => ({ name: `cassette-${i}`, kind: 'plate', shape: along(shapes.cassette, y + g.cassetteEnd) })),
    ...d.rodCentres.map(([x, z], i): PackPart => ({
      name: `rod-${i}`,
      kind: 'rod',
      shape: translate(rod(g, x, z, d.rodLen + 8 * gap), [0, -d.rodReach - 3 * gap, 0]),
    })),
    ...rodHardware(g, d, gap),
    ...busbarParts(g, d, gap),
    ...padParts(g, d, gap),
  ];
}

/**
 * Each rod's washer, disc springs and nut at each end, out from its landing: built on the axis z,
 * turned to the rod's axis y, out from the first end plate towards -y and from the second towards
 * +y. The springs alternate: outer rim on the washer, then inner rim to inner rim, and so on.
 */
function rodHardware(g: PackParams, d: PackDims, gap: number): PackPart[] {
  const one = disc(g);
  const flipped = translate(rotate(one, 180, { axis: [1, 0, 0] }), [0, 0, g.rodDiscHeight]);
  const pieces: { name: (end: number, i: number) => string; shape: Shape3D; at: number; out: number }[] = [
    { name: (end, i) => `washer-${end}-${i}`, shape: washer(g, d), at: 0, out: 1 },
    ...Array.from({ length: g.rodDiscCount }, (_, k) => ({
      name: (end: number, i: number) => `disc-${end}-${i}-${k}`,
      shape: k % 2 === 0 ? one : flipped,
      at: g.rodWasherT + k * g.rodDiscHeight,
      out: 2,
    })),
    { name: (end, i) => `nut-${end}-${i}`, shape: nut(g), at: g.rodWasherT + g.rodDiscCount * g.rodDiscHeight, out: 3 },
  ];
  return [0, 1].flatMap((end) =>
    pieces.flatMap(({ name, shape, at, out }) =>
      d.rodCentres.map(([x, z], i): PackPart => {
        const u = g.epThickness + at + out * gap;
        return {
          name: name(end, i),
          kind: 'fastener',
          shape:
            end === 0
              ? translate(rotate(shape, 90, { axis: [1, 0, 0] }), [x, -u, z])
              : translate(rotate(shape, -90, { axis: [1, 0, 0] }), [x, g.stackLenMax + 2 * gap + u, z]),
        };
      }),
    ),
  );
}

/**
 * Each busbar and the two nuts that hold it, on the stack as `packParts` spreads it: the busbar on
 * its two terminals, their studs up through it, and a nut on its washer on each. Spread, each
 * busbar rises a gap off its terminals, and each nut two.
 */
export function busbarParts(g: PackParams, d: PackDims, gap = 0): PackPart[] {
  const one = hexNut(g.cellStudD);
  const ys = stackLayout(g).cells.map((y) => y + gap + g.cellThickness / 2);
  const [barZ, nutZ] = [d.cellTop + gap, d.cellTop + g.stackBusbarThickness + 2 * gap];
  return busbarSides(g.stackCellCount).flatMap((side, i): PackPart[] => {
    const x = d.epMargin + g.cellWidth / 2 + (side * g.cellTabDistance) / 2;
    const ends = [ys[i]!, ys[i + 1]!];
    return [
      { name: `busbar-${i}`, kind: 'busbar', shape: busbar(g, x, ends[0]!, ends[1]!, barZ) },
      ...ends.map((y, j): PackPart => ({ name: `busbar-nut-${i}-${j}`, kind: 'fastener', shape: translate(one, [x, y, nutZ]) })),
    ];
  });
}

/**
 * The rubber pads on the pack's top, which the middle plate bears down on, `padT` thick as it
 * squeezes them: one along each cassette's block over each shoulder, its whole top, and one across
 * each end plate's top band, short of its rounded corners. Spread, each rides with what it is on
 * and rises a gap.
 */
export function padParts(g: PackParams, d: PackDims, gap = 0): PackPart[] {
  const c = d.cassette;
  const w = d.epWidth;
  const [z0, z1] = [d.top + gap, d.top + d.padT + gap];
  const cassettes = stackLayout(g).cells.flatMap((y, i): PackPart[] =>
    [
      [c.flange, c.lip],
      [w - c.lip, w - c.flange],
    ].map(([x0, x1], s): PackPart => ({
      name: `pad-${i}-${s}`,
      kind: 'pad',
      shape: boxBetween(x0!, y + g.cassetteEnd + gap, z0, x1!, y + g.cassetteEnd + c.len + gap, z1),
    })),
  );
  const [r, band] = [g.epCornerRadius, g.epThickness + g.epCapThickness];
  return [
    ...cassettes,
    { name: 'end-pad-0', kind: 'pad', shape: boxBetween(r, -band, z0, w - r, 0, z1) },
    { name: 'end-pad-1', kind: 'pad', shape: boxBetween(r, g.stackLenMax + 2 * gap, z0, w - r, g.stackLenMax + band + 2 * gap, z1) },
  ];
}
