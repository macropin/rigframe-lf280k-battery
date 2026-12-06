/**
 * The battery's printed parts in closed form: each one's volume worked out from its
 * parameters, apart from the geometry — what each model's `expected` block and the
 * fit tests hold the built part to. Exact areas throughout: a hole is a circle, a
 * corner a quarter circle, a nut landing's bite out of a rib a circle's band.
 *
 * Every figure assumes the cuts it subtracts do not meet, which the battery's own
 * placement checks hold; and on the end plate, as the rod layout holds as built, that
 * no nut landing reaches a vertical rib or a rib crossing, and that each horizontal
 * rib either clears a landing or ends wholly on it.
 */
import { chamferedSlabVolume, type Rect, type Vec2 } from 'rigframe';

import type { BatteryBox } from './battery-box.js';
import { EPS, ribRects, type PackDims, type PackParams } from './pack.js';

const circle = (d: number) => (Math.PI * d * d) / 4;
const hex = (af: number) => (Math.sqrt(3) / 2) * af * af;
const area = (r: Rect) => (r[2] - r[0]) * (r[3] - r[1]);
/** The area two rects share. */
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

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
 * What fills the plate's edge chamfer under a rib running out to the edge: the 45°
 * chamfer's void, `e` deep at the edge and gone `e` in, under the rib's plan — `w`
 * wide, its two corners at the edge rounded to `r`. The void under a strip `dy` from
 * the edge is (e − y) deep; each rounded corner leaves out, `s` along the edge from
 * its centre, the strip the round stands off the edge, y = r − √(r² − s²), clipped to
 * the chamfer.
 */
export function edgeFill(w: number, e: number, r: number): number {
  const depth = (y: number) => e * y - (y * y) / 2; // the void from the edge out to y
  const q = (s: number) => (s * Math.sqrt(r * r - s * s) + r * r * Math.asin(s / r)) / 2; // ∫ √(r² − s²)
  // Out to S the round stands off the edge by less than e; past it, by more, clipped at e.
  const S = r <= e ? r : Math.sqrt(r * r - (r - e) ** 2);
  const off = r * S - q(S); // ∫ y ds
  const offSquared = 2 * r * r * S - S ** 3 / 3 - 2 * r * q(S); // ∫ y² ds
  const corner = e * off - offSquared / 2 + (r - S) * depth(e);
  return w * depth(e) - 2 * corner;
}

/**
 * The end plate's rib grid, as `endPlate` finishes it: its plan, each rib's ends
 * rounded to `epRibEndRadius`, run its height; less the chamfer along its top edges.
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

  for (const [, y0, , y1] of vertical) {
    plan += w * (y1 - y0) - 4 * round;
    straight += 2 * (y1 - y0 - 2 * r) + 2 * (w - 2 * r);
    rounded += 2 * Math.PI;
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
  const epSlab =
    chamferedSlabVolume({
      width: d.epWidth,
      depth: d.epHeight,
      thickness: g.epThickness,
      cornerRadius: g.epCornerRadius,
      edgeChamfer: g.epEdgeChamfer,
    }) -
    d.rodCentres.length * circle(d.rodHoleD) * g.epThickness;
  const ribs = ribGrid(g, d);
  // The vertical ribs run out to the plate's bottom edge, its chamfer filled under each.
  const fills = g.epRibCountV * edgeFill(g.epRibThickness, g.epEdgeChamfer, g.epRibEndRadius);
  const endPlate = epSlab + (g.epRibHeight > 0 ? ribs + fills : 0);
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
  const nCol = frame.fastenerCenters.length;
  const hole = circle(frame.dims.boltHoleD) * t;
  const cbore = counterboreVolume(p.counterboreDiameter, frame.dims.boltHoleD, p.counterboreDepth, p.bridgeLayers, p.bridgeLayerHeight);
  const grooves = frame.wallRects.reduce((sum, r) => sum + area(r), 0) * p.panelGrooveDepth;
  const pocket = area(b.pocketRect) * g.packPocketDepth;
  // A hole through the middle plate opens into the pocket, so it runs only the plate left over it.
  const overPocket = t - g.packPocketDepth;
  const bottomPlate = slab - nCol * (hole + cbore) - grooves - pocket;
  const middlePlate =
    slab -
    nCol * hole -
    2 * grooves -
    pocket -
    [...b.bmsBoltHoles, ...b.bmsCableHoles].reduce((sum, h) => sum + circle(h.d) * overPocket, 0);
  const topPlate =
    slab - nCol * (hole + cbore) - grooves - [...b.sb175Holes, b.sb175CableHole].reduce((sum, h) => sum + circle(h.d) * t, 0);

  // --- the posts: a section run the part's height, less the joiner's hex cut and the grooves ---
  const bore = hex(frame.dims.joinerHexAf);
  const grooveIn = (kind: 'corner' | 'edge') => {
    const pl = frame.placements.find((q) => q.kind === kind)!;
    const square: Rect = [pl.x - s / 2, pl.y - s / 2, pl.x + s / 2, pl.y + s / 2];
    return frame.wallRects.reduce((sum, r) => sum + overlap(r, square), 0);
  };
  const cornerArea = s * s - p.cornerInnerChamfer ** 2 / 2 - (1 - Math.PI / 4) * frame.dims.cornerRound ** 2 - bore - grooveIn('corner');
  const edgeArea = s * s - bore - grooveIn('edge');
  const post = (h: number) => cornerArea * frame.postPartHeight(true, h);
  const midPost = (h: number) => edgeArea * frame.postPartHeight(false, h);

  // --- the panels: a sheet each ---
  const panel = (bay: 0 | 1, end: boolean) => {
    const [x, y, z] = b.bayPanels(bay).find((q) => q.alongX === end)!.size;
    return x * y * z;
  };

  return {
    endPlate,
    bottomPlate,
    middlePlate,
    topPlate,
    post: post(b.packBayHeight),
    midPost: midPost(b.packBayHeight),
    bmsPost: post(g.bmsBayHeight),
    bmsMidPost: midPost(g.bmsBayHeight),
    packEndPanel: panel(0, true),
    packSidePanel: panel(0, false),
    bmsEndPanel: panel(1, true),
    bmsSidePanel: panel(1, false),
    // the pieces, for the fit tests
    endPlateRibs: ribs,
    pocket,
  };
}
