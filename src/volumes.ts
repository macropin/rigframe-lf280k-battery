/**
 * The battery's printed parts in closed form: each one's volume worked out from its
 * parameters, apart from the geometry — what each model's `expected` block and the
 * fit tests hold the built part to. Exact areas throughout: a hole is a circle, a
 * corner a quarter circle, a nut landing's bite out of a rib a circle's band.
 *
 * Every figure assumes the cuts it subtracts do not meet, which the battery's own
 * placement checks hold; and on the end plate, as the rod layout holds as built, that
 * no nut landing reaches a vertical rib or a rib crossing, and that each horizontal
 * rib either clears a landing or ends wholly on it. The pads, as the pack's checks
 * hold, clear every landing and rib but the vertical ribs' lower ends, which the
 * bottom pad buries; the steps beside the cells clear the pads and every hole, and
 * take in the plate's whole corner chamfer.
 */
import { chamferedSlabVolume, type Rect, type Vec2 } from 'rigframe';

import type { BatteryBox } from './battery-box.js';
import { btLayout, type BtSpec } from './bluetooth.js';
import { ribBack, type GrabSpec } from './grab.js';
import { EPS, ribRects, type PackDims, type PackParams } from './pack.js';
import { railLayout } from './rail.js';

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

/** A disc of radius `r` across the band `a <= u <= b` of its diameter: ∫ 2√(r² − u²) du. */
export function discBand(r: number, a: number, b: number): number {
  const clamp = (u: number) => Math.min(r, Math.max(-r, u));
  const f = (u: number) => u * Math.sqrt(r * r - u * u) + r * r * Math.asin(u / r);
  return f(clamp(b)) - f(clamp(a));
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
 * A corner where a rib's side meets the nut landing it ends on, rounded to `r`: the
 * landing's centre at the origin, its radius `R`, the side the line y = `a` with the
 * rib at y >= a and x > 0. What the round takes off in plan, where its arc leaves the
 * side (x), its arc's angle, and the landing's angle where the arc meets it.
 */
export function landingCorner(R: number, r: number, a: number) {
  const px = Math.sqrt(R * R - a * a);
  const cx = Math.sqrt((R + r) ** 2 - (a + r) ** 2);
  const [tx, ty] = [(cx * R) / (R + r), ((a + r) * R) / (R + r)];
  // The round's centre, where it leaves the side, where it meets the landing, and the corner.
  const quad: Vec2[] = [
    [px, a],
    [cx, a],
    [cx, a + r],
    [tx, ty],
  ];
  const polygon = Math.abs(quad.reduce((sum, [x, y], i) => sum + x * quad[(i + 1) % 4]![1] - quad[(i + 1) % 4]![0] * y, 0)) / 2;
  const arc = Math.acos((a + r) / (R + r));
  const sweep = Math.atan2(ty, tx) - Math.atan2(a, px);
  const segment = ((R * R) / 2) * (sweep - Math.sin(sweep));
  return { area: polygon - (r * r * arc) / 2 - segment, x: cx, arc, at: Math.atan2(ty, tx) };
}

/**
 * What an edge chamfer of size e takes at each of the end plate's corners in plan, beyond
 * e²/2 per unit length of its outline: each corner chamfer turns the outline through two
 * 135° corners, where the chamfers either side mitre, and each gives back e³/3 · tan(π/8).
 */
const mitre = (e: number) => (e ** 3 / 3) * (Math.SQRT2 - 1);

/**
 * The end plate's slab less its rod holes: its outline in plan, `epCornerChamfer` off each
 * corner, run its thickness; less the edge chamfer round both faces.
 */
export function epSlab(g: PackParams, d: PackDims): number {
  const [w, h, c, e] = [d.epWidth, d.epHeight, g.epCornerChamfer, g.epEdgeChamfer];
  const plan = w * h - 2 * c * c;
  const perimeter = 2 * (w + h) - 8 * c + 4 * Math.SQRT2 * c;
  const face = ((e * e) / 2) * perimeter - 8 * mitre(e);
  return plan * g.epThickness - 2 * face - d.rodCentres.length * circle(d.rodHoleD) * g.epThickness;
}

/**
 * The end plate's two pads: each the plate's outline across `padSpan`, run `padHeight`
 * off the outer face, and the edge chamfer it fills — e²/2 per unit length along the
 * edge, across both corner chamfers and up each side to `padSpan`, less four mitres.
 */
export function padPair(g: PackParams, d: PackDims): number {
  if (!(d.padHeight > 0)) return 0;
  const [w, c, e, s] = [d.epWidth, g.epCornerChamfer, g.epEdgeChamfer, d.padSpan];
  const plan = w * s - c * c;
  const fill = ((e * e) / 2) * (w - 2 * c + 2 * Math.SQRT2 * c + 2 * (s - c)) - 4 * mitre(e);
  return 2 * (plan * d.padHeight + fill);
}

/**
 * What stepping the end plate's inner face back by `takeUp` takes, at each corner: the
 * slab `epMargin` wide and `padSpan` deep, `takeUp` into it. Under the inner face's
 * chamfer the slab at depth z is its outline inset by i = e − z: the corner chamfer moves
 * in by i√2, and the triangle it cuts off has legs c − (2 − √2)i.
 */
export function steps(g: PackParams, d: PackDims): number {
  const [m, s, c, e, u] = [d.epMargin, d.padSpan, g.epCornerChamfer, g.epEdgeChamfer, d.takeUp];
  if (!(u > 0)) return 0;
  const q = 2 - Math.SQRT2;
  // ∫ (m − i)(s − i) − (c − qi)²/2 di, the inset i running from e back to e − u, or 0.
  const F = (i: number) => m * s * i - ((m + s) * i * i) / 2 + i ** 3 / 3 + (c - q * i) ** 3 / (6 * q);
  const under = F(e) - F(e - Math.min(u, e));
  const past = Math.max(0, u - e) * (m * s - (c * c) / 2);
  return 4 * (under + past);
}

/**
 * The end plate's rib grid, as `endPlate` finishes it, clear of the bottom pad that
 * buries the vertical ribs' lower ends: its plan, each rib's ends rounded to
 * `epRibEndRadius` (cut plain at the pad), run its height; less the chamfer along its
 * top edges.
 * A chamfer of size c takes c²/2 per unit length of a straight edge, and round an arc
 * the same triangle swept about the arc's axis (Pappus): its centroid c/3 inside a
 * rounded end, c/3 outside a landing's arc. Where two ribs cross, each inside corner
 * takes a further c³/3, the four-sided pyramid the two chamfers' mitre leaves.
 */
export function ribGrid(g: PackParams, d: PackDims): number {
  const rects = ribRects(g, d);
  const vertical = rects.slice(0, g.epRibCountV);
  const horizontal = rects.slice(g.epRibCountV);
  const [w, h, r, c, R] = [g.epRibThickness, g.epRibHeight, g.epRibEndRadius, g.epRibChamfer, d.keepoutR];
  const round = (1 - Math.PI / 4) * r * r;
  let plan = 0;
  /** The top edge: its straight run, the rounded ends' angle, and the landings' angle. */
  let straight = 0;
  let rounded = 0;
  let landing = 0;

  for (const [, , , y1] of vertical) {
    // From the bottom pad, its one rounded end at the top.
    const y0 = d.padSpan;
    plan += w * (y1 - y0) - 2 * round;
    straight += 2 * (y1 - y0 - r) + (w - 2 * r);
    rounded += Math.PI;
  }
  for (const [x0, y0, x1, y1] of horizontal) {
    plan += w * (x1 - x0);
    let sides = 2 * (x1 - x0);
    // Each end at a rod column, either square or on the landing there.
    for (const x of [x0, x1]) {
      const rod = d.rodCentres.find(([rx, ry]) => Math.abs(rx - x) < 1e-9 && Math.abs(ry - (y0 + y1) / 2) < R + w / 2);
      if (!rod) {
        plan -= 2 * round;
        sides -= 2 * r;
        straight += w - 2 * r;
        rounded += Math.PI;
        continue;
      }
      const below = landingCorner(R, r, y0 - rod[1]);
      const above = landingCorner(R, r, rod[1] - y1);
      plan -= discBand(R, y0 - rod[1], y1 - rod[1]) / 2 + below.area + above.area;
      sides -= below.x + above.x;
      rounded += below.arc + above.arc;
      landing += -above.at - below.at;
    }
    straight += sides;
  }
  const crossings = vertical.flatMap((v) => horizontal.map((hz) => overlap(v, hz))).filter((a) => a > 0);
  plan -= crossings.reduce((sum, a) => sum + a, 0);
  straight -= crossings.length * 4 * w;

  const chamfer =
    (c * c) / 2 * (straight + (r - c / 3) * rounded + (R + c / 3) * landing) + crossings.length * 4 * (c ** 3 / 3);
  return plan * h - chamfer;
}

export function volumes(b: BatteryBox) {
  const g = b.params;
  const d = b.pack;
  const { frame } = b;
  const p = frame.params;
  const t = p.plateThickness;
  const s = p.postSize;

  // --- the end plate: the slab less its rod holes, and the rib grid's plan run its height ---
  const ribs = ribGrid(g, d);
  const endPlate = epSlab(g, d) - steps(g, d) + padPair(g, d) + (g.epRibHeight > 0 ? ribs : 0);
  // --- the rails: each one's section run its length, less its rod's hole ---
  const rl = railLayout(g, d);
  const wide = rl.cellIn - rl.out;
  // The hole: its round, and past the chord through the 45° flanks' feet the trapezoid out to the
  // flat in place of the round's segment there.
  const [r, k] = [rl.r, rl.r / Math.SQRT2];
  const rodHole = Math.PI * r * r + (r - k) * (k + r * (Math.SQRT2 - 1)) - segment(r, k);
  // The top rail: its body round its rod, beside the cells up to its lip's top; its lip; its leg
  // over that, up to the end plates' tops; and the body's 45° from the lip up to the leg.
  const leg = rl.legIn - rl.out;
  const slope = rl.cellIn - rl.legIn;
  const topRail = rl.len * (wide * (rl.lipTop - rl.topFoot) + (rl.lipIn - rl.cellIn) * g.railTopLip + leg * (rl.legTop - rl.lipTop) + (slope * slope) / 2 - rodHole);
  const plainRail = rl.len * (wide * 2 * rl.plain - rodHole);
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
  // Both slots and the channel between them.
  const pocket = [...b.slotRects, b.channelRect].reduce((sum, r) => sum + area(r), 0) * g.packPocketDepth;
  // A hole through the middle plate opens into the pocket, so it runs only the plate left over it.
  const overPocket = t - g.packPocketDepth;
  const bottomPlate = slab + onTop - nCol * (hole + cbore) - grooves - pocket;
  // The middle plate's pocket takes the top rails' legs too, each in a slot of its own.
  const legSlots = b.legSlots.reduce((sum, r) => sum + area(r), 0) * g.packPocketDepth;
  const middlePlate =
    slab +
    onTop +
    onBottom -
    nCol * hex(frame.dims.joinerHexAf) * t -
    2 * grooves -
    pocket -
    legSlots -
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
    endPlate,
    topRail,
    plainRail,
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
    endPlateRibs: ribs,
    pocket,
  };
}
