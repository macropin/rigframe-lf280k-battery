/**
 * The hand grab in each of the pack bay's side panels, to lift the battery by: a pocket in
 * from the panel's outer face, its ceiling what the fingers pull on.
 *
 * Behind the pocket the panel stands a cup off its inner face, its walls `wall` thick, and
 * across the cup's top `ribCount` ribs stand up to just short of the plate above: a lift
 * bears on that plate through them, not through the thin panel. The pocket's floor rises from
 * its opening at 45°, and past the ceiling a roof falls at 45° to meet it at a ridge, the
 * pocket's back. With the ceiling's edge on the outer face, where the fingers bear, chamfered
 * at 45°, the panel, laid on its outer face, prints without supports and nothing in it bridges.
 *
 * Built in a section across the panel, u in from its outer face and z up, run along the
 * panel centred on the grab.
 */
import type { Shape3D } from 'brepjs';
import { boxBetween, Outline } from 'rigframe';

import { EPS } from './pack.js';
import { alongY } from './sb175.js';

/** A grab's pocket, cup and ribs: the battery's `grab…` parameters, placed. */
export interface GrabSpec {
  /** The pocket's opening: its length along the panel, and its height. */
  readonly len: number;
  readonly h: number;
  /** How far in the pocket's ceiling runs, its height, and the chamfer along its edge. */
  readonly depth: number;
  readonly ceiling: number;
  readonly edge: number;
  /** The cup's walls and its ribs: their thickness, how many ribs, and the ribs' tops. */
  readonly wall: number;
  readonly ribCount: number;
  readonly ribTop: number;
  /** The panel's thickness. */
  readonly panelT: number;
}

type Section = [number, number][];

/** How far a 45° wall of the cup stands off the pocket, measured across the slope: `wall` square to it. */
const across45 = (s: GrabSpec) => s.wall * Math.SQRT2;

/** How far in the pocket's ridge is, where its floor, risen from the opening's foot, meets its roof, fallen from the ceiling's end. */
export const grabRidge = (s: GrabSpec) => (s.h + s.depth) / 2;

/** How far in the cup stands: its own ridge, `wall` beyond the pocket's square to both slopes. */
export const grabBack = (s: GrabSpec) => grabRidge(s) + across45(s);

/** How far in the ribs run: a wall beyond the ceiling's end. */
export const ribBack = (s: GrabSpec) => s.depth + s.wall;

/** The cup's lowest point, on the panel's outer face, where its underside's slope would meet it. */
export const grabBottom = (s: GrabSpec) => s.ceiling - s.h - across45(s);

/**
 * The cup's section, anticlockwise: from halfway into the panel, so nothing meets it face to
 * face; its underside the pocket's floor and its back the pocket's roof, each moved `wall` off
 * square to it, meeting at its ridge; its top level, `wall` over the ceiling.
 */
function cupSection(s: GrabSpec): Section {
  const { h, depth, ceiling, wall } = s;
  const floor = (u: number) => ceiling - h + u;
  const u0 = s.panelT / 2;
  return [
    [u0, floor(u0) - across45(s)],
    [grabBack(s), floor(grabRidge(s))],
    [depth + across45(s) - wall, ceiling + wall],
    [u0, ceiling + wall],
  ];
}

/** Whether a round bar along the grab, its centre at [u, z] in the section and radius `r`, keeps clear of the cup. */
export function cupClears(s: GrabSpec, [u, z]: readonly [number, number], r: number): boolean {
  const corners = cupSection(s);
  let inside = true;
  for (const [i, [u0, z0]] of corners.entries()) {
    const [u1, z1] = corners[(i + 1) % corners.length]!;
    const [du, dz] = [u1 - u0, z1 - z0];
    // The nearest point to the centre along this side, and the centre's side of it.
    const k = Math.min(1, Math.max(0, ((u - u0) * du + (z - z0) * dz) / (du * du + dz * dz)));
    if (Math.hypot(u - u0 - k * du, z - z0 - k * dz) < r) return false;
    if (du * (z - z0) - dz * (u - u0) < 0) inside = false;
  }
  return !inside;
}

/** Whether a convex shape in the section, its corners anticlockwise, keeps more than `r` clear of the cup. */
export function cupClearsShape(s: GrabSpec, shape: readonly (readonly [number, number])[], r: number): boolean {
  return convexGap(cupSection(s), shape) > r;
}

/** Two convex polygons' least distance apart: 0 if they meet, else the nearest corner of either to a side of the other. */
function convexGap(a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[]): number {
  type Side = readonly [readonly [number, number], readonly [number, number]];
  const sides = (p: readonly (readonly [number, number])[]) => p.map((q, i): Side => [q, p[(i + 1) % p.length]!]);
  // Apart if some side's normal parts their shadows.
  const apart = [a, b].some((p) =>
    sides(p).some(([[u0, z0], [u1, z1]]) => {
      const along = (q: readonly (readonly [number, number])[]) => q.map(([u, z]) => (z1 - z0) * u - (u1 - u0) * z);
      const [pa, pb] = [along(a), along(b)];
      return Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa);
    }),
  );
  if (!apart) return 0;
  const toSide = ([u, z]: readonly [number, number], [[u0, z0], [u1, z1]]: Side) => {
    const [du, dz] = [u1 - u0, z1 - z0];
    const k = Math.min(1, Math.max(0, ((u - u0) * du + (z - z0) * dz) / (du * du + dz * dz)));
    return Math.hypot(u - u0 - k * du, z - z0 - k * dz);
  };
  return Math.min(...a.flatMap((q) => sides(b).map((side) => toSide(q, side))), ...b.flatMap((q) => sides(a).map((side) => toSide(q, side))));
}

/**
 * The grab in a panel's frame: what it adds to the panel, and the pocket to cut from it. The
 * panel's outer face is at x = `outer`, its inner face toward `inward`; z is the section's less
 * `z0`, and y = 0 the grab's middle.
 */
export function grabTools(s: GrabSpec, outer: number, inward: 1 | -1, z0: number): { body: Shape3D[]; pocket: Shape3D } {
  const { len, h, depth, ceiling, edge, wall } = s;
  const section = (corners: Section, y0: number, y1: number) => {
    const points = corners.map(([u, z]): [number, number] => [outer + inward * u, z - z0]);
    return alongY(Outline.polygon(inward > 0 ? points : points.reverse()), y0, y1);
  };
  const half = len / 2 + wall;
  const floor = (u: number) => ceiling - h + u;
  const cup = section(cupSection(s), -half, half);
  // One at each end, flush with the cup's ends, and the rest evenly between; each from halfway
  // into the panel to ribBack, its foot down in the cup's wall: over the pocket's ceiling, and
  // under the roof's outside where the rib ends, halfway between.
  const pitch = (len + wall) / (s.ribCount - 1);
  const [x0, x1] = [outer + (inward * s.panelT) / 2, outer + inward * ribBack(s)].sort((a, b) => a - b) as [number, number];
  const foot = ceiling + (across45(s) - wall) / 2;
  const ribs = Array.from({ length: s.ribCount }, (_, i) =>
    boxBetween(x0, -half + i * pitch, foot - z0, x1, -half + i * pitch + wall, s.ribTop - z0),
  );
  const pocket = section(
    [
      [-EPS, floor(-EPS)],
      [grabRidge(s), floor(grabRidge(s))],
      [depth, ceiling],
      [edge, ceiling],
      [-EPS, ceiling + edge + EPS],
    ],
    -len / 2,
    len / 2,
  );
  return { body: [cup, ...ribs], pocket };
}
