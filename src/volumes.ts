/**
 * The battery's printed parts in closed form: each one's volume worked out from its
 * parameters, apart from the geometry — what each model's `expected` block and the
 * fit tests hold the built part to. Exact areas throughout: a hole is a circle, a
 * corner a quarter circle, a nut landing's bite out of a rib a circle's band.
 *
 * Every figure assumes the cuts it subtracts do not meet, which the battery's own
 * placement checks hold; and on the end plate, that no nut landing reaches a rib
 * crossing, which the rod layout holds as built.
 */
import { chamferedSlabVolume, type Rect } from 'rigframe';

import type { BatteryBox } from './battery-box.js';
import { EPS, ribRects } from './pack.js';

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
  const ribs = ribRects(g, d);
  const vertical = ribs.slice(0, g.epRibCountV);
  const horizontal = ribs.slice(g.epRibCountV);
  const crossings = vertical.reduce((sum, v) => sum + horizontal.reduce((acc, h) => acc + overlap(v, h), 0), 0);
  // Each landing bites a band out of every vertical rib it reaches, and half a band out of each
  // horizontal rib, which ends at the rod's centre.
  const bites = d.rodCentres.reduce(
    (sum, [x, y]) =>
      sum +
      vertical.reduce((acc, v) => acc + discBand(d.keepoutR, v[0] - x, v[2] - x), 0) +
      horizontal.reduce((acc, h) => acc + discBand(d.keepoutR, h[1] - y, h[3] - y) / 2, 0),
    0,
  );
  const ribArea = ribs.reduce((sum, r) => sum + area(r), 0) - crossings - bites;
  const endPlate = epSlab + (g.epRibHeight > 0 ? ribArea * g.epRibHeight : 0);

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
    endPlateRibs: ribArea * g.epRibHeight,
    pocket,
  };
}
