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
import { chamferedSlabVolume, type Placement, type Rect, type Vec2 } from 'rigframe';

import type { BatteryBox } from './battery-box.js';
import { btLayout, type BtSpec } from './bluetooth.js';
import { COVER_CHAMFER, coverLayout, type CoverSpec } from './column.js';
import { fuseLayout, type FuseRoom, type FuseSpec } from './fuse.js';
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

/**
 * The mean over a thread's profile, a pitch along it, of `f` of its radius: on its two flats, at
 * `r0` and at `r1`, each `flat` long; and up and down its two 45° flanks between, over each of
 * which the radius runs from one to the other as far as it runs along the thread, so that the
 * flanks take twice `swept`, `f`'s integral from `r0` to `r1`. A thread's section turns a whole
 * turn a pitch as it runs, so over whole turns its area within any region, `f` of its radius,
 * averages to this.
 */
const threadMean = (pitch: number, flat: number, r0: number, r1: number, f: (r: number) => number, swept: number) =>
  (flat * (f(r0) + f(r1)) + 2 * swept) / pitch;

/**
 * What the Bluetooth adapter's holder adds to its panel (./bluetooth.ts): its plan beyond the
 * panel's inner face, the round of the cup and the slot's walls, less where they overlap, the
 * round's segment past the walls' width; less what is cut from the two. At each height in the
 * cup, the slot and the hole round its axis: within the slot's width, the hole is the slot, and
 * outside it, half the hole's round and the segment of it past the slot's side. The hole is the
 * thread, over whole turns its mean over its profile, then the lead-in. And the window through
 * the panel, and its chamfer at 45°.
 */
export function btVolume(s: BtSpec): number {
  const L = btLayout(s);
  const a = L.w / 2;
  const hole = (r: number) => (Math.PI * r * r) / 2 + segment(r, a);
  const swept = (r0: number, r1: number) => (Math.PI * (r1 ** 3 - r0 ** 3)) / 6 + segmentSwept(r1, a) - segmentSwept(r0, a);
  const plan = (Math.PI * L.outR ** 2) / 2 + L.armW * L.end + segment(L.outR, L.armW / 2);
  const slot = L.w * L.end;
  const thread = threadMean(s.pitch, L.flat, L.r, L.root, hole, swept(L.r, L.root));
  const [wr, ch] = [s.windowD / 2, L.windowChamfer];
  const window = circle(s.windowD) * s.panelT + frustum(ch, wr + ch, wr) - circle(s.windowD) * ch;
  return (
    plan * (L.back - s.panelT) - (slot + thread) * (L.threadTo - s.panelT) - (slot + hole(L.leadR)) * (L.back - L.threadTo) - window
  );
}

/**
 * The Bluetooth adapter's cap: its thread, its section's mean over its profile all the way up;
 * less, over its chamfer, what lies past it. The chamfer runs at 45° from capChamfer inside the
 * thread's root at the cap's bottom face to past its crest; at each height the section is cut to
 * its radius `c`, all round under the root, and over the profile where the thread stands past it:
 * on the crest's flat, and up each flank from where it passes `c`. Then the grip across its top.
 */
export function btCapVolume(s: BtSpec): number {
  const L = btLayout(s);
  const [r0, r1, flat] = [L.capRoot, L.capCrest, L.flat];
  const c0 = r0 - L.capChamfer;
  const section = Math.PI * threadMean(s.pitch, flat, r0, r1, (r) => r * r, (r1 ** 3 - r0 ** 3) / 3);
  // Over the chamfer from the root to the crest, ∫ of the mean of min(radius, c)² over c: the
  // root's flat a², the crest's c²; each flank ∫ r² from the root to c, then c² on to the crest.
  const d = r1 - r0;
  const flanks = (r1 ** 4 - r0 ** 4) / 12 - (r0 ** 3 * d) / 3 + (r1 * (r1 ** 3 - r0 ** 3)) / 3 - (r1 ** 4 - r0 ** 4) / 4;
  const chamfered = Math.PI * ((r0 ** 3 - c0 ** 3) / 3 + (flat * (r0 * r0 * d + (r1 ** 3 - r0 ** 3) / 3) + 2 * flanks) / s.pitch);
  const grip = L.grip.w * 2 * L.grip.half * L.grip.h;
  return section * (s.capH - (r1 - c0)) + chamfered + grip;
}

/** The area inside a polygon, by its corners. */
const polygon = (q: readonly Vec2[]) =>
  Math.abs(q.reduce((sum, [x, y], i) => sum + x * q[(i + 1) % q.length]![1] - q[(i + 1) % q.length]![0] * y, 0)) / 2;

/** A convex polygon's part inside rect `q`. */
function clip(corners: readonly Vec2[], q: Rect): Vec2[] {
  // Inside each side of the rect in turn: how far a corner is past it.
  const sides: ((c: Vec2) => number)[] = [(c) => c[0] - q[0], (c) => c[1] - q[1], (c) => q[2] - c[0], (c) => q[3] - c[1]];
  return sides.reduce<readonly Vec2[]>(
    (poly, side) =>
      poly.flatMap((a, i): Vec2[] => {
        const c = poly[(i + 1) % poly.length]!;
        const [u, v] = [side(a), side(c)];
        const cross: Vec2[] = u * v < 0 ? [[a[0] + ((c[0] - a[0]) * u) / (u - v), a[1] + ((c[1] - a[1]) * u) / (u - v)]] : [];
        return u >= 0 ? [a, ...cross] : cross;
      }),
    corners,
  ) as Vec2[];
}

/**
 * A post's rebate in plan, inside the plate, its corner at the plate's own left square: the post's
 * footprint, `s` square, grown by `fit`, and for a corner post its inner corner's chamfer `ch`
 * moved out by the same, mitred.
 */
function rebatePlan(pl: Placement, s: number, ch: number, fit: number, w: number, d: number): Vec2[] {
  if (pl.kind !== 'corner') {
    const [x, y] = [(s * pl.spanX) / 2 + fit, (s * pl.spanY) / 2 + fit];
    return clip([[pl.x - x, pl.y - y], [pl.x + x, pl.y - y], [pl.x + x, pl.y + y], [pl.x - x, pl.y + y]], [0, 0, w, d]);
  }
  // From its corner of the plate, in along both edges.
  const a = s + fit;
  const k = s - ch + fit * (Math.SQRT2 - 1);
  const [x, y] = [pl.x < w / 2 ? (u: number) => u : (u: number) => w - u, pl.y < d / 2 ? (v: number) => v : (v: number) => d - v];
  return ([[0, 0], [a, 0], [a, k], [k, a], [0, a]] as Vec2[]).map(([u, v]): Vec2 => [x(u), y(v)]);
}

/**
 * The fuse holder (./fuse.ts): its plan run its height, less what is inside its walls over its
 * floor, its rebate and the opening through its floor round the terminal; and the boss on its
 * floor, less the round pocket in it.
 */
export function fuseHolderVolume(s: FuseSpec, r: FuseRoom): number {
  const L = fuseLayout(s, r);
  const shell =
    polygon(L.plans.holder) * (L.lidTop - L.z0) -
    polygon(L.plans.inside) * (L.lidZ - L.floorZ) -
    polygon(L.plans.rebate) * s.lidT -
    area(L.opening) * s.floor;
  return shell + polygon(L.plans.boss) * (L.bossZ - L.floorZ) - circle(2 * L.pocketR) * (L.bossZ - L.pocketZ);
}

/** Its lid: its plate; its hood and its peg, up from it; less the hood's bore, up from its underside, and the cone it closes to. */
export function fuseLidVolume(s: FuseSpec, r: FuseRoom): number {
  const { plans, hood, peg, ...L } = fuseLayout(s, r);
  const bore = circle(2 * hood.r) * (hood.coneZ - L.lidZ) + frustum(hood.apex - hood.coneZ, hood.r, 0);
  return polygon(plans.lid) * s.lidT + (circle(2 * hood.outR) + area(peg)) * (L.top - L.lidTop) - bore;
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

/**
 * A joiner's cover (./column.ts): its hex, the joiner's length and its cap's, less the chamfer round
 * the cap, the joiner's bore and the bolt's hole. The chamfer leaves a hex narrowing by twice its
 * depth: what it takes is the slab it is cut from, less that frustum.
 */
export function coverVolume(s: CoverSpec): number {
  const { outerAf, boreAf } = coverLayout(s);
  const c = COVER_CHAMFER;
  const frustum = (Math.sqrt(3) / 2) * ((outerAf ** 3 - (outerAf - 2 * c) ** 3) / 6);
  return hex(outerAf) * (s.len + s.cap - c) + frustum - hex(boreAf) * s.len - circle(s.holeD) * s.cap;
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
  // Both outer plates' counterbores print face down, so they are bridged.
  const bridging = p.bridgeLayers * p.bridgeLayerHeight;
  const cbore = (d: number, holeD: number, depth: number) => counterboreVolume(d, holeD, depth, p.bridgeLayers, p.bridgeLayerHeight);
  const columnCbore = cbore(p.counterboreDiameter, frame.dims.boltHoleD, p.counterboreDepth);
  const grooves = frame.wallRects.reduce((sum, r) => sum + area(r), 0) * p.panelGrooveDepth;
  // Each pocket's two slots and the channel between them.
  const pocketOf = (slots: readonly Rect[], channel: Rect) => [...slots, channel].reduce((sum, r) => sum + area(r), 0) * g.packPocketDepth;
  const bottomPocket = pocketOf(b.bottomPocket.slots, b.bottomPocket.channel);
  const pocket = pocketOf(b.slotRects, b.channelRect);
  // A hole through the middle plate opens into the pocket, so it runs only the plate left over it.
  const overPocket = t - g.packPocketDepth;
  // The posts' rebates in a face, beyond what its other cuts there take: each its post's outline
  // grown by the fit, inside the plate, less the bore at its column, the grooves and the pocket's
  // rects across it, all deeper; and less the edge's chamfer where the fit stands past the post.
  const { postRebateDepth: rd, postRebateClearance: fit } = p;
  const bevel = rd < ch ? rd * (ch - rd / 2) : (ch * ch) / 2;
  const rebates = (on: boolean, chamfered: boolean, boreArea: number, cuts: readonly Rect[]) =>
    !on
      ? 0
      : frame.placements.reduce((sum, pl) => {
          const plan = rebatePlan(pl, s, p.cornerInnerChamfer, fit, p.boxWidth, p.boxDepth);
          const open = cuts.reduce((a, q) => a + polygon(clip(plan, q)), 0);
          const rounded = pl.kind === 'corner' ? (1 - Math.PI / 4) * round ** 2 : 0;
          return sum + rd * (polygon(plan) - rounded - boreArea - open) - 2 * fit * Number(chamfered) * bevel;
        }, 0);
  const { rebateBase, rebateTip } = frame.flags;
  const [boltHole, joinerHole] = [circle(frame.dims.boltHoleD), hex(frame.dims.joinerHexAf)];
  const bottomPlate =
    slab +
    onTop -
    nCol * (hole + columnCbore) -
    grooves -
    bottomPocket -
    rebates(rebateBase, p.plateChamferTop, boltHole, [...frame.wallRects, ...b.bottomPocket.slots, b.bottomPocket.channel]);
  const middlePlate =
    slab +
    onTop +
    onBottom -
    nCol * joinerHole * t -
    2 * grooves -
    pocket -
    // In its underside only: its top face prints on the bed.
    rebates(rebateTip, p.plateChamferBottom, joinerHole, [...frame.wallRects, ...b.slotRects, b.channelRect]) -
    [...b.bmsBoltHoles, ...b.bmsCableHoles].reduce((sum, h) => sum + (circle(h.d) + h.d * ((h.len ?? h.d) - h.d)) * overPocket, 0) -
    b.bmsBoltHoles.reduce((sum, h) => sum + (hex(b.bmsNutPocketAf) - circle(h.d)) * g.bmsNutPocketDepth, 0);
  const topPlate =
    slab +
    onBottom -
    nCol * (hole + columnCbore) -
    grooves -
    rebates(rebateTip, p.plateChamferBottom, boltHole, frame.wallRects) -
    b.sb175Holes.reduce((sum, h) => sum + circle(h.d) * t, 0) -
    b.sb175Counterbores.reduce((sum, h, i) => sum + cbore(h.d, b.sb175Holes[i]!.d, g.sb175CounterboreDepth + bridging), 0);

  // --- the posts: a section run the part's height, less the joiner's hex cut, the grooves and the lip recesses ---
  const bore = hex(frame.dims.joinerHexAf);
  const grooveIn = (kind: 'corner' | 'edge') => {
    const pl = frame.placements.find((q) => q.kind === kind)!;
    const square: Rect = [pl.x - s / 2, pl.y - s / 2, pl.x + s / 2, pl.y + s / 2];
    return [...frame.wallRects, ...frame.wallLipRects].reduce((sum, r) => sum + overlap(r, square), 0);
  };
  const cornerArea = s * s - p.cornerInnerChamfer ** 2 / 2 - (1 - Math.PI / 4) * frame.dims.cornerRound ** 2 - bore - grooveIn('corner');
  const edgeArea = s * s - bore - grooveIn('edge');
  const post = (bay: 0 | 1) => cornerArea * b.postLength('corner', bay);
  const midPost = (bay: 0 | 1) => edgeArea * b.postLength('edge', bay);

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
    post: post(0),
    midPost: midPost(0),
    bmsPost: post(1),
    bmsMidPost: midPost(1),
    joinerCover: coverVolume(b.coverSpec),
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
    btCap: btCapVolume(b.btSpec),
    fuseHolder: fuseHolderVolume(b.fuseSpec, b.fuseRoom),
    fuseLid: fuseLidVolume(b.fuseSpec, b.fuseRoom),
    // the pieces, for the fit tests
    bottomPocket,
    pocket,
  };
}
