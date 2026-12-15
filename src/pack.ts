/**
 * The pack: four EVE LF280K cells stood side by side along their thickness, a
 * fibreglass separator between each pair and on both outer faces, clamped between
 * two printed end plates by six M6 threaded rods, a busbar bolted across each joint
 * from one cell's terminal to the next's.
 *
 * The cell's terminals and vent are all on its top face, so the end plates clamp
 * plain faces and the only constraint on the rods is that each runs outside the
 * cell's footprint the whole length of the stack. Each rod sits exactly
 * `rodBatteryClearance` off the cell edge, and the end plate is exactly as wide as
 * that rod and its nut landing need: the plate's margin is derived, not set.
 *
 * Two frames, millimetres:
 *
 *   - The end plate's own, as it prints: x across the cell's width, y up the cell's
 *     height (the cell bottom-aligned at y = 0, `epTerminalClearance` of plate above
 *     it for the terminals), the slab z = 0..`epThickness`, its ribs and pads on the
 *     outer face above that.
 *   - The pack's, as it stands: x across the cell's width, y along the stack from
 *     the first end plate's outer face, z up. Its rods stand `rodProtrusion` proud
 *     of each end plate, its rib grids `epRibHeight`, and its pads `padHeight`.
 *
 * Every builder here is pure geometry from the parameters; the checks that they fit
 * are in `packChecks`, run by `design()` before anything is built.
 */
import {
  chamfer,
  cutAll,
  cylinder,
  fillet,
  fuseAll,
  getBounds,
  getEdges,
  getSolids,
  rotate,
  simplify,
  translate,
  unwrap,
  type Shape3D,
  type ValidSolid,
} from 'brepjs';
import {
  boxBetween,
  check,
  common,
  cutTools,
  fuseSolids,
  hexagonOutline,
  isoScrew,
  isoSizes,
  Outline,
  prism,
  single,
  type Vec2,
} from 'rigframe';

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
  /** Terminal centre to terminal centre, and each terminal boss's diameter. */
  readonly cellTabDistance: number;
  readonly cellTerminalD: number;
  /** The terminals' thread: each busbar is held on its two by a socket cap bolt this size. */
  readonly cellTerminalBolt: number;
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
  /** The longest stack between the end plates the box and its pocket are sized for: the end plates' pads take up what a shorter one leaves. */
  readonly stackLenMax: number;
  /**
   * Each busbar's thickness: a flat bar from one cell's terminal to the next's, as wide as the
   * terminals and rounded round them, a cap bolt's head on each.
   */
  readonly stackBusbarThickness: number;

  /** Plate above the cell (bottom-aligned on the plate) for the terminals and busbars to clear. */
  readonly epTerminalClearance: number;
  /** The end plate's slab, the chamfer across each of its corners in plan (its leg along each edge), and the chamfer on its outer edges. */
  readonly epThickness: number;
  readonly epCornerChamfer: number;
  readonly epEdgeChamfer: number;
  /** The stiffening rib grid on the outer face: evenly spaced vertical and horizontal ribs (0 = none). */
  readonly epRibCountV: number;
  readonly epRibCountH: number;
  /** Each rib's thickness, and its height off the outer face. */
  readonly epRibThickness: number;
  readonly epRibHeight: number;
  /** The chamfer along each rib's top edges, round its ends too. */
  readonly epRibChamfer: number;
  /** Each rib's end, rounded in plan: the radius at its two corners. */
  readonly epRibEndRadius: number;

  /** The M6 tie rods: nominal diameter. */
  readonly rodDiameter: number;
  /**
   * Rod surface to cell edge, exactly: the rod and the end plate's margin both derive from it, and
   * the rails' wall between them (./rail.ts) is this, less the hole's play and railClearance.
   */
  readonly rodBatteryClearance: number;
  /**
   * The three rods up each side, centred on the cell's height, this far apart: the top and bottom
   * ones near the cells' top and bottom, where the rails on them hold the cells.
   */
  readonly rodSpacing: number;
  /** Added to the rod for its hole through the end plates, across the diameter. */
  readonly rodHoleClearance: number;
  /** The rod's hex nut across the flats, with its fit: the flat, unribbed landing it seats on, and the nut as drawn. */
  readonly rodNutAf: number;
  /** Plate left round the nut landing, out to the end plate's side edge and clear of the ribs. */
  readonly rodNutWall: number;
  /** The nut's thickness. */
  readonly rodNutT: number;
  /** The washer under each nut: its outside diameter and its thickness. */
  readonly rodWasherD: number;
  readonly rodWasherT: number;
  /** Rod proud of each end plate's outer face: at least its washer and nut, so it reaches through the nut. */
  readonly rodProtrusion: number;

  /**
   * The rails that hold the cells down and keep the rods off them, one on each rod between the end
   * plates (./rail.ts): their clearance off the cells beside them.
   */
  readonly railClearance: number;
  /**
   * Their clearance off the end plates at their ends, the stack as modelled: so a stack clamped
   * shorter, the end plates bent in at the rods or a rail printed long still leaves the end plates
   * bearing on the cells, not on the rails.
   */
  readonly railEndClearance: number;
  /** The top rail's wall under its rod, which it bears on the rod through. */
  readonly railJaw: number;
  /** The plain rail's wall over and under its rod: the middle and bottom rails'. */
  readonly railWall: number;
  /** The top rail's lip over the cells' shoulder, short of their terminals: its thickness. */
  readonly railTopLip: number;
  /** The top rail's leg, up its outboard face to the end plates' tops and into a slot in the middle plate: its thickness. */
  readonly railLeg: number;
}

export const packDefaults: PackParams = {
  cellWidth: 173.7,
  cellHeightBody: 204.6,
  cellHeightTotal: 207.5,
  cellThickness: 72,
  cellTabDistance: 123,
  cellTerminalD: 27.4,
  cellTerminalBolt: 6,
  cellWeightKg: 5.42,
  cellVoltage: 3.2,
  cellCapacityAh: 280,
  cellChargeVoltage: 3.65,
  cellCutoffVoltage: 2.5,
  cellChargeTempMin: 0,
  stackCellCount: 4,
  stackSeparatorT: 0.5,
  stackLenMax: 291.5,
  stackBusbarThickness: 2,
  epTerminalClearance: 25,
  epThickness: 10,
  epCornerChamfer: 1.5,
  epEdgeChamfer: 1.5,
  epRibCountV: 3,
  epRibCountH: 7,
  epRibThickness: 4,
  epRibHeight: 6,
  epRibChamfer: 1,
  epRibEndRadius: 1.5,
  rodDiameter: 6,
  rodBatteryClearance: 2.5,
  rodSpacing: 80,
  rodHoleClearance: 0.6,
  rodNutAf: 11,
  rodNutWall: 1,
  rodNutT: 5,
  rodWasherD: 12,
  rodWasherT: 1.6,
  rodProtrusion: 6.6,
  railClearance: 0.25,
  railEndClearance: 2,
  railJaw: 5,
  railWall: 3,
  railTopLip: 5,
  railLeg: 5,
};

const cos30 = Math.cos(Math.PI / 6);

/**
 * The pack's dimensions, derived from its parameters. The rod train, inboard to
 * outboard: the cell edge, `rodBatteryClearance` of air, the rod to its centre, the
 * nut's corner radius, `rodNutWall` to the plate's side edge. The plate's margin is
 * the sum, so the plate is exactly as wide as the rods need. `padSpan` is how far
 * each end plate's pads run in from its bottom and top edges: as deep as the pocket
 * they seat in.
 */
export function packDims(g: PackParams, padSpan: number) {
  const rodNutR = g.rodNutAf / 2 / cos30;
  /** A rod's centre, in from the end plate's side edge. */
  const rodInset = rodNutR + g.rodNutWall;
  /** The cell's edge, in from the end plate's side edge. */
  const epMargin = rodInset + g.rodDiameter / 2 + g.rodBatteryClearance;
  const epWidth = g.cellWidth + 2 * epMargin;
  const epHeight = g.cellHeightTotal + g.epTerminalClearance;
  const rodHoleD = g.rodDiameter + g.rodHoleClearance;
  // Three rods a side, centred on the cell's height.
  const rodSpacing = g.rodSpacing;
  const rodCenterY = g.cellHeightTotal / 2;
  const n = g.stackCellCount;
  const stackLen = n * g.cellThickness + (n + 1) * g.stackSeparatorT;
  const assemblyLen = stackLen + 2 * g.epThickness;
  // Each end plate's pads take up half what the stack is short of the longest, so the pack is as
  // long in its pocket, pad to pad, whatever the cells.
  const takeUp = (g.stackLenMax - stackLen) / 2;
  return {
    rodNutR,
    rodInset,
    epMargin,
    epWidth,
    epHeight,
    rodHoleD,
    rodSpacing,
    rodCenterY,
    stackLen,
    /** End plate outer face to outer face. */
    assemblyLen,
    /** What each end plate's pads take up, and its inner face steps back beside the cells: half what the stack is short of `stackLenMax`. */
    takeUp,
    /** Each pad's height off the outer face: the rib grid's, and the take-up. */
    padHeight: g.epRibHeight + takeUp,
    padSpan,
    /** Rod end to rod end. */
    totalLen: assemblyLen + 2 * g.rodProtrusion,
    /** The rib grid covers the cell's height, leaving the terminal band flat. */
    ribSpan: epHeight - g.epTerminalClearance,
    /** The flat landing round each rod the ribs stop short of. */
    keepoutR: rodNutR + g.rodNutWall,
    rodCentres: rodLayout(epWidth, rodInset, rodCenterY, rodSpacing),
  };
}

export type PackDims = ReturnType<typeof packDims>;

/**
 * The six rod centres in the end plate's frame: a column of three down each side,
 * `spacing` apart about `centerY`, `xInset` in from each side edge. A rod's x is the
 * same whatever its y, so every rod clears the cell on x alone.
 */
export function rodLayout(w: number, xInset: number, centerY: number, spacing: number): Vec2[] {
  return [xInset, w - xInset].flatMap((x) => [-1, 0, 1].map((k): Vec2 => [x, centerY + k * spacing]));
}

/** Throws a `DesignError` naming the first pack parameter out of range. */
export function packChecks(g: PackParams, d: PackDims): void {
  const whole = Number.isInteger;
  check(g.cellWidth > 0 && g.cellHeightBody > 0 && g.cellThickness > 0, 'the cell dimensions must be positive');
  check(g.cellHeightTotal >= g.cellHeightBody, 'cellHeightTotal must be at least cellHeightBody (it includes the terminals)');
  check(
    g.cellTerminalD > 0 && g.cellTabDistance + g.cellTerminalD <= g.cellWidth,
    'the cell terminals must fit across its width (cellTabDistance + cellTerminalD <= cellWidth)',
  );
  check(g.stackCellCount >= 1 && whole(g.stackCellCount), 'stackCellCount must be a whole number, at least 1');
  check(g.stackSeparatorT >= 0, 'stackSeparatorT must be non-negative');
  check(g.stackBusbarThickness > 0, 'stackBusbarThickness must be positive');
  check(isoSizes.includes(g.cellTerminalBolt), `cellTerminalBolt must be a metric size the ISO tables carry (${isoSizes.join(', ')})`);
  check(
    d.stackLen <= g.stackLenMax,
    'the stack is longer than the pack is sized for (raise stackLenMax, or check cellThickness and stackCellCount)',
  );
  check(g.rodBatteryClearance > 0, 'rodBatteryClearance must be positive');
  check(g.rodSpacing > 0, 'rodSpacing must be positive');
  check(g.rodDiameter > 0 && g.rodHoleClearance >= 0, 'rodDiameter must be positive and rodHoleClearance non-negative');
  check(d.rodHoleD < g.rodNutAf, 'the rod hole must be smaller than the nut across its flats (rodNutAf)');
  check(g.rodNutWall >= 0, 'rodNutWall must be non-negative');
  check(
    g.rodNutT > 0 && g.rodWasherT > 0 && g.rodWasherD > d.rodHoleD,
    'the nut and washer must have a thickness, and the washer must be wider than the rod hole (rodNutT, rodWasherT, rodWasherD)',
  );
  check(g.rodWasherD / 2 <= d.keepoutR, 'the washer runs off its nut landing (reduce rodWasherD or raise rodNutWall)');
  check(
    g.rodProtrusion >= g.rodWasherT + g.rodNutT,
    'the rods stop short of their nuts (rodProtrusion must be at least rodWasherT + rodNutT)',
  );
  check(g.epTerminalClearance >= 0, 'epTerminalClearance must be non-negative');
  // The rods are centred on the cell, which the plate only extends above: the top rod's landing
  // has at least as much plate round it as the bottom one's.
  check(
    d.rodCenterY - d.rodSpacing - d.keepoutR >= 0,
    "the bottom rod's nut landing runs off the end plate's bottom edge (reduce rodNutAf or rodNutWall)",
  );
  check(g.epThickness > 0, 'epThickness must be positive');
  check(
    g.epCornerChamfer > 0 && g.epCornerChamfer < Math.min(d.epWidth, d.epHeight) / 2,
    'epCornerChamfer must be positive and fit the end plate',
  );
  check(g.epEdgeChamfer >= 0 && g.epEdgeChamfer < g.epThickness / 2, 'epEdgeChamfer must be between 0 and half epThickness');
  check(
    g.epEdgeChamfer <= g.epCornerChamfer,
    'epEdgeChamfer must not exceed epCornerChamfer (the edge chamfer runs round the corner chamfers)',
  );
  // A corner chamfer, with the edge chamfer round it, stops short of the cells.
  check(
    d.epMargin >= g.epCornerChamfer + g.epEdgeChamfer,
    "the end plate's corner chamfers run in past the cells' edge (reduce epCornerChamfer or epEdgeChamfer)",
  );
  check(
    g.epRibCountV >= 0 && whole(g.epRibCountV) && g.epRibCountH >= 0 && whole(g.epRibCountH),
    'epRibCountV and epRibCountH must be non-negative whole numbers',
  );
  check(g.epRibThickness > 0 && g.epRibHeight >= 0, 'epRibThickness must be positive and epRibHeight non-negative');
  check(
    g.epRibEndRadius > 0 && g.epRibEndRadius < g.epRibThickness / 2,
    'epRibEndRadius must be positive and less than half epRibThickness',
  );
  // Inside the rounded end, so the chamfer can follow it round; short of the plate.
  check(
    g.epRibChamfer >= 0 && (g.epRibHeight === 0 || (g.epRibChamfer < g.epRibEndRadius && g.epRibChamfer < g.epRibHeight)),
    'epRibChamfer must be non-negative and less than epRibEndRadius and epRibHeight',
  );
  check(
    g.epRibCountV === 0 || d.epWidth / (g.epRibCountV + 1) > g.epRibThickness,
    'the vertical ribs would run into each other (reduce epRibCountV or epRibThickness)',
  );
  check(
    g.epRibCountH === 0 || d.ribSpan / (g.epRibCountH + 1) > g.epRibThickness,
    'the horizontal ribs would run into each other (reduce epRibCountH or epRibThickness)',
  );
  // Each pad runs past the plate's corner chamfers, and the edge chamfer round them; it buries the
  // vertical ribs' lower ends, and stops short of every nut landing and the rest of the rib grid.
  check(
    d.padSpan >= g.epCornerChamfer + g.epEdgeChamfer,
    "the end plate's pads stop inside its corner chamfers (packPocketDepth must be at least epCornerChamfer + epEdgeChamfer)",
  );
  check(
    d.rodCenterY - d.rodSpacing - d.keepoutR >= d.padSpan &&
      (g.epRibCountH === 0 || d.ribSpan / (g.epRibCountH + 1) - g.epRibThickness / 2 >= d.padSpan),
    'the bottom pad runs into the bottom nut landings or the lowest horizontal rib (reduce packPocketDepth)',
  );
  check(d.padSpan <= g.epTerminalClearance, 'the top pad runs into the rib grid (packPocketDepth must not exceed epTerminalClearance)');
  // The step back beside the cells stops short of the pads' fill under the outer face's chamfer.
  check(
    d.takeUp < g.epThickness - g.epEdgeChamfer,
    'the stack is too far short of stackLenMax for the end plates to step back beside the cells (lower stackLenMax)',
  );
}

// ---------------------------------------------------------------------------
// The end plate
// ---------------------------------------------------------------------------

/**
 * The rib grid's boxes in the end plate's frame, before the nut landings are cut
 * from them: `epRibCountV` vertical ribs across the plate, from inside the bottom pad,
 * which buries their lower ends, and `epRibCountH` horizontal ribs between the two rod
 * columns (not out to the edges, where they would leave a sliver beside each landing),
 * all over the cell's height only.
 */
export function ribRects(g: PackParams, d: PackDims): [number, number, number, number][] {
  const xs = d.rodCentres.map(([x]) => x);
  const [hx0, hx1] = [Math.min(...xs), Math.max(...xs)];
  const half = g.epRibThickness / 2;
  return [
    ...Array.from({ length: g.epRibCountV }, (_, k): [number, number, number, number] => {
      const x = ((k + 1) * d.epWidth) / (g.epRibCountV + 1);
      return [x - half, d.padSpan / 2, x + half, d.ribSpan];
    }),
    ...Array.from({ length: g.epRibCountH }, (_, k): [number, number, number, number] => {
      const y = ((k + 1) * d.ribSpan) / (g.epRibCountH + 1);
      return [hx0, y - half, hx1, y + half];
    }),
  ];
}

/**
 * The end plate, as it prints: a slab chamfered across its corners and along its edges,
 * with a plain clearance hole for each rod (no counterbore or nut pocket: the nut seats
 * on a washer on the flat outer face), the rib grid standing on that face, cut back
 * round every nut landing, each rib's end rounded in plan and its top edges chamfered;
 * and a pad along its bottom and top edges, where it seats in the pockets, `padHeight`
 * off that face.
 * There, beside the cells, its inner face is stepped back by `takeUp`, to where it
 * would stand with the longest stack. So in the pockets each end plate is the same
 * whatever its stack, pad face to stepped face: the slot it seats in holds it at both.
 * Print it as modelled, ribs up: they and the pads are plain walls off a flat face.
 */
export function endPlate(g: PackParams, d: PackDims): ValidSolid {
  const t = g.epThickness;
  const bands = [
    [-1, d.padSpan],
    [d.epHeight - d.padSpan, d.epHeight + 1],
  ] as const;
  // Each band's inner face beside the cells, stepped back.
  const u = d.takeUp;
  const steps =
    u > 0
      ? bands.flatMap(([y0, y1]) =>
          [
            [-1, d.epMargin],
            [d.epWidth - d.epMargin, d.epWidth + 1],
          ].map(([x0, x1]) => boxBetween(x0!, y0, -1, x1!, y1, u)),
        )
      : [];
  const e = g.epEdgeChamfer;
  const plan = epOutline(g, d).drawing();
  // The perimeter edges of both faces: everything that lies in z = 0 or z = t.
  const inFace = (b: ReturnType<typeof getBounds>) => [0, t].some((z) => Math.abs(b.zMin - z) < TOL && Math.abs(b.zMax - z) < TOL);
  const blank = prism(plan, 0, t);
  const chamfered = e > 0 ? single(unwrap(chamfer(blank, edges(blank, inFace), e))) : blank;
  const holes = d.rodCentres.map(([x, y]) => cylinder(d.rodHoleD / 2, t + 2 * EPS, { at: [x, y, -EPS] }));
  const slab = cutTools(chamfered, [...holes, ...steps]);
  // Each pad: the plate's outline across its band, from under the edge chamfer, which it fills,
  // out to padHeight.
  const s = d.padHeight;
  const outline = prism(plan, t - e, e + s);
  const pads = s > 0 ? bands.map(([y0, y1]) => single(common(outline, boxBetween(-1, y0, t - e - 1, d.epWidth + 1, y1, t + s + 1)))) : [];
  const rects = ribRects(g, d);
  if (rects.length === 0 || !(g.epRibHeight > 0)) return tidy(fuseSolids([slab, ...pads]));
  const top = t + g.epRibHeight;
  const landings = d.rodCentres.map(([x, y]) => cylinder(d.keepoutR, g.epRibHeight + 2, { at: [x, y, t - 1] }));
  // Each rib is finished on its own, then the grid fused: where two cross, their chamfers
  // meet in the mitre a chamfer of the fused grid would have. The vertical ribs' lower ends,
  // buried in the bottom pad, are left square.
  const finished = rects.flatMap(([x0, y0, x1, y1]) =>
    getSolids(unwrap(cutAll(boxBetween(x0, y0, t, x1, y1, top), landings, { unsafe: true }))).map((rib) => {
      // Its ends: every vertical edge of a rib on its own is a corner of one, clear of the pad.
      const corners = edges(rib, (b) => b.xMax - b.xMin < TOL && b.yMax - b.yMin < TOL && b.yMin > d.padSpan);
      const rounded = unwrap(fillet(rib as ValidSolid, corners, g.epRibEndRadius));
      if (!(g.epRibChamfer > 0)) return rounded;
      const topEdges = edges(rounded, (b) => Math.abs(b.zMin - top) < TOL && Math.abs(b.zMax - top) < TOL);
      return unwrap(chamfer(rounded, topEdges, g.epRibChamfer));
    }),
  );
  const grid = finished.length > 1 ? unwrap(fuseAll(finished, { unsafe: true })) : finished[0]!;
  return tidy(fuseSolids([slab, ...pads, ...getSolids(grid)]));
}

/** How near an edge's bounds must come to a face to lie in it. */
const TOL = 1e-4;

/** A shape's edges whose bounds `keep` takes. */
const edges = (shape: Shape3D, keep: (b: ReturnType<typeof getBounds>) => boolean) =>
  getEdges(shape).filter((edge) => keep(getBounds(edge)));

/** The end plate's outline in plan, `epWidth` by `epHeight`, each corner chamfered `epCornerChamfer` along both edges. */
function epOutline(g: PackParams, d: PackDims): Outline {
  const [w, h, c] = [d.epWidth, d.epHeight, g.epCornerChamfer];
  return Outline.polygon([
    [c, 0],
    [w - c, 0],
    [w, c],
    [w, h - c],
    [w - c, h],
    [c, h],
    [0, h - c],
    [0, c],
  ]);
}

/** The faces a fuse leaves split along a seam, where the pads run on from the slab's, merged. */
const tidy = (shape: ValidSolid): ValidSolid => single(unwrap(simplify(shape)));

/**
 * The end plate from its own frame into the pack's: stood up, its outer face on
 * y = 0 and its ribs and pads beyond it. `second` stands it at the far end of the stack, turned
 * to face the other way.
 */
export function placeEndPlate(plateShape: ValidSolid, g: PackParams, d: PackDims, second = false): ValidSolid {
  const first = translate(rotate(plateShape, 90, { axis: [1, 0, 0] }), [0, g.epThickness, 0]);
  return second ? rotate(first, 180, { at: [d.epWidth / 2, d.assemblyLen / 2, 0], axis: [0, 0, 1] }) : first;
}

// ---------------------------------------------------------------------------
// The cells, separators and rods (reference geometry: bought in, not printed)
// ---------------------------------------------------------------------------

/** One cell, standing on z = 0 at the origin: its body, and a terminal boss each side on its top face. */
export function cell(g: PackParams): ValidSolid {
  const body = boxBetween(0, 0, 0, g.cellWidth, g.cellThickness, g.cellHeightBody);
  const boss = g.cellHeightTotal - g.cellHeightBody;
  if (!(boss > 0)) return body;
  const terminals = [-1, 1].map((side) =>
    cylinder(g.cellTerminalD / 2, boss + EPS, {
      at: [g.cellWidth / 2 + (side * g.cellTabDistance) / 2, g.cellThickness / 2, g.cellHeightBody - EPS],
    }),
  );
  return fuseSolids([body, ...terminals]);
}

/** One separator sheet over a cell's face, standing on z = 0 at the origin. */
export function separator(g: PackParams): ValidSolid {
  return boxBetween(0, 0, 0, g.cellWidth, g.stackSeparatorT, g.cellHeightBody);
}

/** Where each cell and separator stands in the pack, its y along the stack; `gap` spreads them from the first end plate. */
export function stackLayout(g: PackParams, gap = 0) {
  const pitch = g.cellThickness + g.stackSeparatorT;
  const y0 = g.epThickness + gap;
  return {
    separators: Array.from({ length: g.stackCellCount + 1 }, (_, i) => y0 + i * pitch),
    cells: Array.from({ length: g.stackCellCount }, (_, i) => y0 + g.stackSeparatorT + i * pitch),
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
 * Each busbar and the heads of the two cap bolts that hold it, on the stack as `stackLayout`
 * spreads it `gap`: the bar lying on its two terminals, as wide as them and rounded round each,
 * and a head on each terminal over it, its shank not drawn. Spread, each bar lifts a gap off its
 * terminals, and each head two.
 */
export function busbarParts(g: PackParams, d: PackDims, gap = 0): PackPart[] {
  const r = g.cellTerminalD / 2;
  const t = g.stackBusbarThickness;
  const head = isoScrew(g.cellTerminalBolt);
  const ys = stackLayout(g, gap).cells.map((y) => y + g.cellThickness / 2);
  const [barZ, headZ] = [g.cellHeightTotal + gap, g.cellHeightTotal + t + 2 * gap];
  return busbarSides(g.stackCellCount).flatMap((side, i): PackPart[] => {
    const x = d.epMargin + g.cellWidth / 2 + (side * g.cellTabDistance) / 2;
    const ends = [ys[i]!, ys[i + 1]!];
    const bar = fuseSolids([
      ...ends.map((y) => cylinder(r, t, { at: [x, y, barZ] })),
      boxBetween(x - r, ends[0]!, barZ, x + r, ends[1]!, barZ + t),
    ]);
    return [
      { name: `busbar-${i}`, kind: 'busbar', shape: bar },
      ...ends.map((y, j): PackPart => ({
        name: `busbar-bolt-${i}-${j}`,
        kind: 'fastener',
        shape: cylinder(head.headDiameter / 2, head.headHeight, { at: [x, y, headZ] }),
      })),
    ];
  });
}

/** A rod, `len` long, along y from y = 0, centred on (x, z). */
export function rod(g: PackParams, x: number, z: number, len: number): ValidSolid {
  return cylinder(g.rodDiameter / 2, len, { at: [x, 0, z], axis: [0, 1, 0] });
}

/**
 * A washer and a hex nut, drawn round the rod's hole rather than threaded onto it, on
 * the axis z: the washer z = 0..`rodWasherT`, the nut on it. The nut is `rodNutAf`
 * across the flats, as its landing is sized.
 */
export function washer(g: PackParams, d: PackDims): ValidSolid {
  return cutTools(cylinder(g.rodWasherD / 2, g.rodWasherT), [cylinder(d.rodHoleD / 2, g.rodWasherT + 2 * EPS, { at: [0, 0, -EPS] })]);
}

export function nut(g: PackParams, d: PackDims): ValidSolid {
  return cutTools(prism(hexagonOutline(g.rodNutAf).drawing(), g.rodWasherT, g.rodNutT), [
    cylinder(d.rodHoleD / 2, g.rodNutT + 2 * EPS, { at: [0, 0, g.rodWasherT - EPS] }),
  ]);
}

/** A pack part placed in the pack's frame. */
export interface PackPart {
  readonly name: string;
  readonly kind: 'plate' | 'cell' | 'separator' | 'rod' | 'fastener' | 'busbar';
  readonly shape: Shape3D;
}

/**
 * The pack in its own frame: both end plates, the cells and separators between
 * them, the six rods, and a washer and a nut on each rod's end at each plate. `gap`
 * spreads it along the stack for an exploded view: the first end plate stays put,
 * the stack moves one gap, the second plate two, and the rods grow to reach; each
 * washer comes a gap off its plate, and each nut two.
 */
export function packParts(plateShape: ValidSolid, g: PackParams, d: PackDims, gap = 0): PackPart[] {
  const at = (shape: ValidSolid, y: number) => translate(shape, [d.epMargin, y, 0]);
  const { separators, cells } = stackLayout(g, gap);
  const oneCell = cell(g);
  const oneSeparator = separator(g);
  const len = d.totalLen + 2 * gap;
  return [
    { name: 'end-plate-0', kind: 'plate', shape: placeEndPlate(plateShape, g, d) },
    ...cells.map((y, i): PackPart => ({ name: `cell-${i}`, kind: 'cell', shape: at(oneCell, y) })),
    ...separators.map((y, i): PackPart => ({ name: `separator-${i}`, kind: 'separator', shape: at(oneSeparator, y) })),
    {
      name: 'end-plate-1',
      kind: 'plate',
      shape: translate(placeEndPlate(plateShape, g, d, true), [0, 2 * gap, 0]),
    },
    ...d.rodCentres.map(([x, y], i): PackPart => ({
      name: `rod-${i}`,
      kind: 'rod',
      shape: translate(rod(g, x, y, len), [0, -g.rodProtrusion, 0]),
    })),
    ...fasteners(g, d, gap),
    ...busbarParts(g, d, gap),
  ];
}

/**
 * Each rod's washer and nut at each end plate, on its outer face: built on the axis z,
 * turned to the rod's axis y, out from the first plate towards -y and from the
 * second towards +y.
 */
function fasteners(g: PackParams, d: PackDims, gap: number): PackPart[] {
  const parts = [
    { kind: 'washer', shape: washer(g, d), out: gap },
    { kind: 'nut', shape: nut(g, d), out: 2 * gap },
  ];
  return [0, 1].flatMap((end) =>
    parts.flatMap(({ kind, shape, out }) =>
      d.rodCentres.map(([x, z], i): PackPart => ({
        name: `${kind}-${end}-${i}`,
        kind: 'fastener',
        shape:
          end === 0
            ? translate(rotate(shape, 90, { axis: [1, 0, 0] }), [x, -out, z])
            : translate(rotate(shape, -90, { axis: [1, 0, 0] }), [x, d.assemblyLen + 2 * gap + out, z]),
      })),
    ),
  );
}
