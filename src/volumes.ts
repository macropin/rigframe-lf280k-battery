/**
 * The battery's printed parts in closed form: each one's volume worked out from its
 * parameters, apart from the geometry — what each model's `expected` block and the
 * fit tests hold the built part to. Exact areas throughout: a hole is a circle, a
 * corner a quarter circle, the hand slot a stadium.
 *
 * Every figure assumes the cuts it subtracts do not meet, which the battery's own
 * placement checks hold: on the end plates, that each rod's pocket lies within its side band and
 * the hand slot within the head band, and in the cassette that its sleeves clear its foot, each
 * other and its lips.
 */
import { chamferedSlabVolume, type Rect } from 'rigframe';

import type { BatteryBox } from './battery-box.js';
import { btLayout, type BtSpec } from './bluetooth.js';
import { ribBack, type GrabSpec } from './grab.js';
import { EPS, slotArea, type PackDims, type PackParams } from './pack.js';

const circle = (d: number) => (Math.PI * d * d) / 4;
const hex = (af: number) => (Math.sqrt(3) / 2) * af * af;
const area = (r: Rect) => (r[2] - r[0]) * (r[3] - r[1]);
/** The area two rects share. */
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/**
 * What a hand grab adds to its panel (./grab.ts): its cup and ribs beyond the panel's inner face,
 * less its pocket. The cup's section, from the inner face: under its top, level, to where its
 * roof starts, then under its roof to its ridge, a triangle; its underside the pocket floor's 45°
 * slope dropped by the wall square to it, its roof the pocket roof's raised by the same. Each
 * rib over the cup, from the panel's inner face to ribBack: over the cup's top, and past where
 * the roof starts, a triangle over the roof. The pocket's: under the ceiling, under the roof
 * past it, over the floor, and the chamfer's triangle over the ceiling's edge.
 */
export function grabVolume(s: GrabSpec): number {
  const { len, h, depth, edge, wall, panelT } = s;
  const w2 = wall * Math.SQRT2;
  // How far in the cup's roof starts, and the cup's height there.
  const roof = depth + w2 - wall;
  const atRoof = h - depth + 2 * wall;
  const cup = (h + wall + w2) * (roof - panelT) - (roof * roof - panelT * panelT) / 2 + (atRoof * atRoof) / 4;
  const back = ribBack(s);
  const ribs = s.ribCount * wall * ((s.ribTop - s.ceiling - wall) * (back - panelT) + (back - roof) ** 2 / 2);
  const pocket = h * depth - (depth * depth) / 2 + (h - depth) ** 2 / 4 + (edge * edge) / 2;
  return (len + 2 * wall) * cup + ribs - len * pocket;
}

/** A frustum `h` tall, its ends' radii `r0` and `r1`. */
const frustum = (h: number, r0: number, r1: number) => (Math.PI * h * (r0 * r0 + r0 * r1 + r1 * r1)) / 3;

/** A disc of radius `r` beyond a chord `a` from its centre. */
export const segment = (r: number, a: number) => (r <= a ? 0 : r * r * Math.acos(a / r) - a * Math.sqrt(r * r - a * a));

/** ∫ segment(r, a) dr, from `a` to `r`: what a disc beyond the chord sweeps as it grows from `a` to `r`. */
export function segmentSwept(r: number, a: number): number {
  if (r <= a) return 0;
  const q = Math.sqrt(r * r - a * a);
  return (r ** 3 / 3) * Math.acos(a / r) - ((2 * a * r) / 3) * q + (a ** 3 / 3) * Math.log((r + q) / a);
}

/** A rectangle's area, its corners rounded to `r`. */
const roundedRectArea = ([x0, y0, x1, y1]: Rect, r: number) => (x1 - x0) * (y1 - y0) - (4 - Math.PI) * r * r;

/**
 * What the Bluetooth adapter's holder adds to its panel (./bluetooth.ts): its cup beyond the
 * panel's inner face, less what is cut from the two. The pocket, its plan run as deep as the
 * adapter is thick: the round, the arm, less where they overlap, the round's segment past the
 * arm's start. The seat: a frustum round the adapter, and along the arm a trapezoid run from its
 * start to the exit, less where the two overlap, a slice of the frustum at each depth that is
 * the round's segment past the arm's start, within the arm's narrowing sides however deep, so
 * their overlap is the segment swept as the round narrows. The exit, the arm's width, through
 * the seat's depth; and the two pilot holes, through the panel and the cup.
 */
export function btVolume(s: BtSpec): number {
  const L = btLayout(s);
  const { r, w, a0 } = L;
  const { seat } = s;
  const cup = roundedRectArea(L.outline, L.cornerR) * (L.back - s.panelT);
  const pocket = (Math.PI * r * r + w * (L.end - a0) - segment(r, a0)) * L.seatAt;
  const overlap = segmentSwept(r, a0) - segmentSwept(Math.max(a0, r - seat), a0);
  const seated = frustum(seat, r, r - seat) + (L.exitAt - a0) * seat * (w - seat) - overlap;
  const exit = w * (L.end - L.exitAt) * seat;
  const pilots = 2 * circle(L.screw.pilotD) * L.back;
  return cup - pocket - seated - exit - pilots;
}

/** The Bluetooth adapter's cover: its plan, less its window and each screw's clearance hole and the countersink round it. */
export function btCoverVolume(s: BtSpec): number {
  const L = btLayout(s);
  const { clearD, sinkD } = L.screw;
  const sink = (sinkD - clearD) / 2;
  const hole = circle(clearD) * s.coverT + frustum(sink, sinkD / 2, clearD / 2) - circle(clearD) * sink;
  return (roundedRectArea(L.outline, L.cornerR) - circle(s.windowD)) * s.coverT - 2 * hole;
}

/** The plan area of bridging step `i` of `layers`, as the library cuts it: the slot clipped by the recess, then polygons on the hole. */
export function stepArea(i: number, layers: number, cboreD: number, holeD: number): number {
  const r = cboreD / 2;
  const w = holeD / 2 + (layers - i) * EPS;
  if (i === 0) return 2 * (w * Math.sqrt(r * r - w * w) + r * r * Math.asin(w / r));
  const n = 2 ** (i + 1);
  return n * w * w * Math.tan(Math.PI / n);
}

/** What a bridged counterbore takes beyond the hole it is cut round: `depth` is the whole cut. */
export function counterboreVolume(cboreD: number, holeD: number, depth: number, layers: number, layerH: number): number {
  let v = (circle(cboreD) - circle(holeD)) * (depth - layers * layerH);
  for (let i = 0; i < layers; i++) v += (stepArea(i, layers, cboreD, holeD) - circle(holeD)) * layerH;
  return v;
}

/**
 * The printed end plate (./pack.ts): its slab, its outline less the rod holes and the hand slot,
 * run epThickness; out from it to epRibHeight, its side bands, head band and rib grid, each
 * vertical rib crossing each horizontal one, less each rod's pocket in its side band, a half disc
 * and the rectangle out to the edge, and the hand slot through the head band; and its top band,
 * the outline above the ribs, its two rounded corners, run epCapThickness.
 */
export function endPlateVolume(g: PackParams, d: PackDims): number {
  const [w, s, t] = [d.epWidth, d.sideBand, g.epRibThickness];
  const holes = d.rodCentres.length * circle(d.rodHoleD);
  const corner = (1 - Math.PI / 4) * g.epCornerRadius ** 2;
  const slab = (w * d.top - 4 * corner - holes - slotArea(g)) * g.epThickness;
  const r = g.epPocketD / 2;
  const pockets = d.rodCentres.length * (2 * r * d.rodInset + (Math.PI * r * r) / 2);
  const ribs =
    2 * s * (d.bodyZ - d.footZ) +
    (w - 2 * s) * (d.bodyZ - d.headZ + g.epRibCountH * t) +
    g.epRibCountV * t * (d.headZ - d.footZ - g.epRibCountH * t);
  const topBand = (w * (d.top - d.bodyZ) - 2 * corner) * g.epCapThickness;
  return slab + (ribs - pockets - slotArea(g)) * g.epRibHeight + topBand;
}

/**
 * The aluminium end plate (./pack.ts): its outline, epHeight tall, less the rod holes and the
 * hand slot, run epThickness; and, thicker than that, its middle, between its side bands and from
 * over the bottom pocket to the cells' tops, standing on to epAluminiumThickness.
 */
export function aluminiumEndPlateVolume(g: PackParams, d: PackDims): number {
  const plan = d.epWidth * d.epHeight - 4 * (1 - Math.PI / 4) * g.epCornerRadius ** 2 - d.rodCentres.length * circle(d.rodHoleD) - slotArea(g);
  const middle = (d.epWidth - 2 * d.aluminiumSide) * (d.cellTop - d.footZ) * (g.epAluminiumThickness - g.epThickness);
  return plan * g.epThickness + middle;
}

/**
 * The cap over the aluminium end plate's top band (./pack.ts): a block over the band, less the
 * band, and less the hand slot's notch through both its walls: the slot's top half, and below it
 * the slot's length down to the cap's edge.
 */
export function capVolume(g: PackParams, d: PackDims): number {
  const [w, T, c, h] = [d.epWidth, g.epThickness, g.epCapThickness, g.epSlotHeight];
  const notch = g.epSlotWidth * (d.slotZ - d.cellTop) + ((g.epSlotWidth - h) * h) / 2 + (Math.PI * h * h) / 8;
  return w * (d.top - d.cellTop) * (T + 2 * c) - w * (d.epHeight - d.cellTop) * T - 2 * c * notch;
}

/**
 * The cassette (./pack.ts): its section, run its length, less its rods' holes. The section, each
 * side: the wall beside the cell, up to its lip; the foot and each sleeve outside it; and the block
 * over the cell's shoulder, from its lip up to the pack's top; and the floor between the walls.
 */
export function cassetteVolume(g: PackParams, d: PackDims): number {
  const c = d.cassette;
  const side = (c.inner - c.outer) * c.lipZ + (c.outer - c.flange) * (c.footZ + 6 * c.sleeve) + (c.lip - c.flange) * (d.top - c.lipZ);
  const section = 2 * side + (d.epWidth - 2 * c.inner) * g.cassetteFloor;
  return (section - d.rodCentres.length * circle(d.rodHoleD)) * c.len;
}

export function volumes(b: BatteryBox) {
  const g = b.params;
  const d = b.pack;
  const { frame } = b;
  const p = frame.params;
  const t = p.plateThickness;
  const s = p.postSize;

  // --- the box's plates: the stock slab, its columns, its grooves, and each plate's own cuts ---
  const slab = chamferedSlabVolume({
    width: p.boxWidth,
    depth: p.boxDepth,
    thickness: t,
    cornerRadius: p.plateCornerRadius,
    edgeChamfer: p.plateEdgeChamfer,
    chamferTop: p.plateChamferTop,
    chamferBottom: p.plateChamferBottom,
  });
  // Each face the posts meet keeps its edge square under them (plateChamferAtPosts off): the
  // chamfer's c²/2 put back per unit length of edge each post covers, and round the plate's
  // corner under a corner post, its centroid sweeping r - c/3 there (Pappus). The posts stand
  // flush with the edges; an edge post covers s along its edge for each footprint it spans.
  const ch = p.plateEdgeChamfer;
  const round = p.plateCornerRadius;
  const covered = frame.placements.reduce(
    (sum, pl) => sum + (pl.kind === 'corner' ? 2 * (s - round) + (Math.PI / 2) * (round - ch / 3) : s * pl.spanX * pl.spanY),
    0,
  );
  const underPosts = p.plateChamferAtPosts ? 0 : ((ch * ch) / 2) * covered;
  // The faces the posts meet: the top of the bottom plate, the underside of the top one.
  const [onTop, onBottom] = [Number(p.plateChamferTop) * underPosts, Number(p.plateChamferBottom) * underPosts];
  const nCol = frame.fastenerCenters.length;
  const hole = circle(frame.dims.boltHoleD) * t;
  const cbore = counterboreVolume(p.counterboreDiameter, frame.dims.boltHoleD, p.counterboreDepth, p.bridgeLayers, p.bridgeLayerHeight);
  const grooves = frame.wallRects.reduce((sum, r) => sum + area(r), 0) * p.panelGrooveDepth;
  // Each pocket's two slots and the channel between them.
  const pocketOf = (slots: readonly Rect[], channel: Rect) => [...slots, channel].reduce((sum, r) => sum + area(r), 0) * g.packPocketDepth;
  const bottomPocket = pocketOf(b.bottomPocket.slots, b.bottomPocket.channel);
  const pocket = pocketOf(b.slotRects, b.channelRect);
  // A hole through the middle plate opens into the pocket, so it runs only the plate left over it.
  const overPocket = t - g.packPocketDepth;
  const bottomPlate = slab + onTop - nCol * (hole + cbore) - grooves - bottomPocket;
  const middlePlate =
    slab +
    onTop +
    onBottom -
    nCol * hex(frame.dims.joinerHexAf) * t -
    2 * grooves -
    pocket -
    [...b.bmsBoltHoles, ...b.bmsCableHoles].reduce((sum, h) => sum + (circle(h.d) + h.d * ((h.len ?? h.d) - h.d)) * overPocket, 0);
  const topPlate =
    slab + onBottom - nCol * (hole + cbore) - grooves - b.sb175Holes.reduce((sum, h) => sum + circle(h.d) * t, 0);

  // --- the posts: a section run the part's height, less the joiner's hex cut, the grooves and the lip recesses ---
  const bore = hex(frame.dims.joinerHexAf);
  const grooveIn = (kind: 'corner' | 'edge') => {
    const pl = frame.placements.find((q) => q.kind === kind)!;
    const square: Rect = [pl.x - s / 2, pl.y - s / 2, pl.x + s / 2, pl.y + s / 2];
    return [...frame.wallRects, ...frame.wallLipRects].reduce((sum, r) => sum + overlap(r, square), 0);
  };
  const cornerArea = s * s - p.cornerInnerChamfer ** 2 / 2 - (1 - Math.PI / 4) * frame.dims.cornerRound ** 2 - bore - grooveIn('corner');
  const edgeArea = s * s - bore - grooveIn('edge');
  const post = (h: number) => cornerArea * frame.postPartHeight(true, h);
  const midPost = (h: number) => edgeArea * frame.postPartHeight(false, h);

  // --- the panels: a sheet each, and its two lips; the BMS bay's side panels their hand grabs ---
  const box = ([x, y, z]: readonly [number, number, number]) => x * y * z;
  const panel = (bay: 0 | 1, end: boolean) => {
    const { tongue, lips = [] } = b.bayPanels(bay).find((q) => q.tongue.alongX === end)!;
    return box(tongue.size) + lips.reduce((sum, lip) => sum + box(lip.size), 0);
  };
  // The BMS bay's end panel the SB175 faces, less the notch through its tongue from its top edge
  // down past the nose.
  const sb175Tongue = b.bayPanels(1).find((q) => q.tongue.alongX && q.tongue.centre[1] < b.frame.params.boxDepth / 2)!.tongue;
  const notchDepth = sb175Tongue.centre[2] + sb175Tongue.size[2] / 2 - (b.topZ - g.sb175NoseH - g.sb175PanelClearance);
  const lettered = (which: 'rating' | 'sb175') => b.lettering(which).area * g.letteringDepth;
  const bmsSb175Panel = panel(1, true) - (g.sb175BodyW + 2 * g.sb175PanelClearance) * sb175Tongue.size[1] * notchDepth;

  return {
    endPlate: endPlateVolume(g, d),
    aluminiumEndPlate: aluminiumEndPlateVolume(g, d),
    endPlateCap: capVolume(g, d),
    cassette: cassetteVolume(g, d),
    bottomPlate,
    middlePlate,
    topPlate,
    post: post(b.packBayHeight),
    midPost: midPost(b.packBayHeight),
    bmsPost: post(g.bmsBayHeight),
    bmsMidPost: midPost(g.bmsBayHeight),
    packEndPanel: panel(0, true),
    // The lettered panels less their lettering's pocket, and the lettering that fills it: its
    // outlines' area (./typeset.ts, measured apart from the kernel) run letteringDepth. Asked for
    // only when wanted, as it needs the fonts loaded.
    get packRatingPanel() {
      return panel(0, true) - lettered('rating');
    },
    get packRatingLettering() {
      return lettered('rating');
    },
    packSidePanel: panel(0, false),
    bmsEndPanel: panel(1, true) + btVolume(b.btSpec),
    get bmsSb175Panel() {
      return bmsSb175Panel - lettered('sb175');
    },
    get bmsSb175Lettering() {
      return lettered('sb175');
    },
    bmsSidePanel: panel(1, false) + grabVolume(b.grab),
    btCover: btCoverVolume(b.btSpec),
    // the pieces, for the fit tests
    bottomPocket,
    pocket,
  };
}
