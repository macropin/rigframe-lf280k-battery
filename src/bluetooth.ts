/**
 * The BMS's Bluetooth adapter, and its holder in the BMS bay's end panel at the BMS's far end.
 *
 * The adapter is a puck, `d` across and `t` thick, with the BMS's thin lead plugged into its
 * rim: the plug `plugW` wide and `plugT` thick, standing `plugLen` out from the rim, its cable
 * on out of its end. Daly lists the adapter as 37 × 6.5; the plug is measured off a holder made
 * for it that fits, which seats the adapter in a round pocket with the plug in a channel off it.
 *
 * The holder is a pocket in from the panel's outer face: round for the adapter, with an arm
 * off it for the plug. Behind the panel a cup stands off its inner face to take the pocket's
 * depth, its wall `wall` thick. At the pocket's back a seat narrows it by `seat` at 45°, all
 * round the adapter and along both sides of the arm, and the adapter rests on its rim: pressed,
 * it bears on the seat. Past the plug's end the arm opens right through the cup's back, as long
 * as the plug is thick: the cable turns in through it into the bay, and the plug, end on, passes
 * through it. A cover over the pocket holds the adapter in, a window in it over the adapter's
 * face to press its button through, and two countersunk screws in opposite corners hold the
 * cover on, each cutting its own thread in a pilot hole through the panel into the cup.
 *
 * Laid on its outer face to print, the panel's pocket opens on the bed, and its seat, at 45°,
 * leaves nothing to bridge. The cover prints on its inner face, its countersinks up.
 *
 * Built in the holder's own frame: the adapter's centre at the origin on the panel's outer
 * face, z in from it, the arm along +x and y up the panel. The cover lies outside it, from
 * z = -`coverT` to 0.
 */
import { cone, cylinder, rotate, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, check, cutTools, fuseSolids, Outline, prism, type Rect, type Vec2 } from 'rigframe';

import { EPS } from './pack.js';
import { roundedRect } from './sb175.js';

/** The adapter, its plug, its pocket's fit and seat, the cup and the cover: the battery's `bt…` parameters. */
export interface BtSpec {
  /** The adapter: across, and thick. */
  readonly d: number;
  readonly t: number;
  /** Its plug: across, thick, and out from the adapter's rim to the end of its strain relief. */
  readonly plugW: number;
  readonly plugT: number;
  readonly plugLen: number;
  /** The fit round the adapter and its plug, each side. */
  readonly c: number;
  /** How far the seat narrows the pocket at its back, at 45°. */
  readonly seat: number;
  /** The cover: its thickness, and the window in it over the adapter's face. */
  readonly coverT: number;
  readonly windowD: number;
  /** The cup's wall round the pocket, and the cover's margin over it. */
  readonly wall: number;
  /** The panel's thickness. */
  readonly panelT: number;
}

/**
 * The cover's screws: M3 countersunk (ISO 10642), a 90° head. Each cuts its own thread in a pilot
 * hole, and bites at least `bite` into it; its hole in the cover is a clearance hole, countersunk
 * `sinkD` across at the cover's outer face.
 */
const SCREW = { d: 3, pilotD: 2.5, clearD: 3.4, sinkD: 6.4, bite: 6 } as const;
/** The cup's and the cover's corners, rounded about a screw's centre. */
const CORNER_R = 4.5;
/** The least plastic between a pilot hole and the pocket. */
const PILOT_WALL = 1;

/** The holder's layout, in its frame (see above). */
export function btLayout(s: BtSpec) {
  /** The pocket's radius, and its arm's width. */
  const r = s.d / 2 + s.c;
  const w = s.plugW + 2 * s.c;
  /** Along the arm: where its sides meet the round, where the plug ends and the exit starts, and the arm's end. */
  const a0 = Math.sqrt(r * r - (w / 2) ** 2);
  const exitAt = r + s.plugLen;
  const end = exitAt + s.plugT + 2 * s.c;
  /** In from the outer face: the seat, as deep as the adapter is thick; and the cup's back, where the seat ends. */
  const seatAt = s.t;
  const back = s.t + s.seat;
  /** The cup's and the cover's plan, the pocket and `wall` round it. */
  const outline: Rect = [-(r + s.wall), -(r + s.wall), end + s.wall, r + s.wall];
  /** The screws, in opposite corners: over the round's end, and under the arm's. */
  const screws: [Vec2, Vec2] = [
    [outline[0] + CORNER_R, outline[3] - CORNER_R],
    [outline[2] - CORNER_R, outline[1] + CORNER_R],
  ];
  return { r, w, a0, exitAt, end, seatAt, back, outline, screws, cornerR: CORNER_R, screw: SCREW };
}

/** The pocket's plan: round for the adapter, the arm off it for its plug, out to its end. */
export function btPocketOutline(s: BtSpec): Outline {
  const { w, a0, end } = btLayout(s);
  return new Outline([a0, -w / 2])
    .lineTo([end, -w / 2])
    .lineTo([end, w / 2])
    .lineTo([a0, w / 2])
    .arcTo([0, 0], [a0, -w / 2], 'ccw')
    .close();
}

/** Throws a `DesignError` if the adapter, its pocket, the cup or the cover do not fit together. */
export function btChecks(s: BtSpec): void {
  check(
    [s.d, s.t, s.plugW, s.plugT, s.plugLen, s.coverT, s.wall].every((v) => v > 0) && s.c >= 0,
    "the Bluetooth adapter's sizes, its plug's, the cover's and the cup's wall must be positive, and its fit non-negative",
  );
  check(s.plugW < s.d && s.plugT <= s.t, "the Bluetooth adapter's plug is wider or thicker than the adapter (btPlugWidth, btPlugThickness)");
  const L = btLayout(s);
  check(
    s.seat > 0 && s.seat < L.w / 2,
    "the Bluetooth adapter's seat must narrow its pocket, and leave the arm open behind its plug (btSeat)",
  );
  check(L.back > s.panelT, "the Bluetooth adapter's pocket is no deeper than its panel is thick (btThickness, btSeat)");
  check(
    s.windowD > 0 && s.windowD < s.d,
    "the window in the Bluetooth adapter's cover is not narrower than the adapter, so the cover would not hold it in (btWindowD)",
  );
  // Each pilot hole clear of the pocket: the one over the round's end, off the round; the one
  // under the arm's end, off the arm.
  const [over, under] = L.screws;
  check(
    Math.hypot(...over) - SCREW.pilotD / 2 - PILOT_WALL >= L.r && -under[1] - SCREW.pilotD / 2 - PILOT_WALL >= L.w / 2,
    "the Bluetooth adapter's cover screws run into its pocket (btWall)",
  );
  check(
    Math.hypot(...over) - SCREW.sinkD / 2 >= s.windowD / 2,
    "a countersink for the Bluetooth adapter's cover screws runs into the cover's window (btWindowD, btWall)",
  );
  check(L.back >= SCREW.bite, "the Bluetooth adapter's cup is too shallow for the cover's screws to bite (btThickness, btSeat)");
}

/** An outline in the y-z plane (drawn as x-y), run along x from `x0` to `x1`. */
const alongX = (outline: Outline, x0: number, x1: number): Shape3D =>
  rotate(rotate(prism(outline.drawing(), x0, x1 - x0), 90, { axis: [1, 0, 0] }), 90, { axis: [0, 0, 1] });

/**
 * The holder in its panel, in its frame: the cup it adds behind the panel, from halfway into
 * the panel so nothing meets it face to face; and what is cut from the two: the pocket, its
 * seat, the exit and the cover's pilot holes.
 */
export function btTools(s: BtSpec): { body: Shape3D; cuts: Shape3D[] } {
  const L = btLayout(s);
  const [x0, y0, x1, y1] = L.outline;
  const body = prism(roundedRect(x0, y0, x1, y1, CORNER_R).drawing(), s.panelT / 2, L.back - s.panelT / 2);
  const pocket = prism(btPocketOutline(s).drawing(), -EPS, L.seatAt + EPS);
  // The seat round the adapter, a cone at 45°, run on past the cup's back at the same slope.
  const round = cone(L.r, L.r - s.seat - EPS, s.seat + EPS, { at: [0, 0, L.seatAt] });
  // Along the arm, both its sides at 45° the same, from where it leaves the round to the exit.
  const half = L.w / 2;
  const inset = half - s.seat - EPS;
  const arm = alongX(
    Outline.polygon([
      [-half, L.seatAt],
      [half, L.seatAt],
      [inset, L.back + EPS],
      [-inset, L.back + EPS],
    ]),
    L.a0,
    L.exitAt,
  );
  const exit = boxBetween(L.exitAt, -half, L.seatAt, L.end, half, L.back + EPS);
  const pilots = L.screws.map(([x, y]) => cylinder(SCREW.pilotD / 2, L.back + 2 * EPS, { at: [x, y, -EPS] }));
  return { body, cuts: [pocket, round, arm, exit, ...pilots] };
}

/**
 * The cover, in the holder's frame: outside the panel, its inner face on the panel's outer face;
 * the window over the adapter's face, and a countersunk hole for each screw.
 */
export function btCover(s: BtSpec): ValidSolid {
  const L = btLayout(s);
  const [x0, y0, x1, y1] = L.outline;
  const z0 = -s.coverT;
  const plate = prism(roundedRect(x0, y0, x1, y1, CORNER_R).drawing(), z0, s.coverT);
  const window = cylinder(s.windowD / 2, s.coverT + 2 * EPS, { at: [0, 0, z0 - EPS] });
  // Each countersink at 90°, from the outer face in to the clearance hole, run on a little each
  // way at the same slope so it breaks out of the face and ends inside the hole.
  const sink = (SCREW.sinkD - SCREW.clearD) / 2;
  const holes = L.screws.flatMap(([x, y]) => [
    cylinder(SCREW.clearD / 2, s.coverT + 2 * EPS, { at: [x, y, z0 - EPS] }),
    cone(SCREW.sinkD / 2 + EPS, SCREW.clearD / 2 - EPS, sink + 2 * EPS, { at: [x, y, z0 - EPS] }),
  ]);
  return cutTools(plate, [window, ...holes]);
}

/**
 * The adapter and its plug, in the holder's frame, resting on the seat: its rim on the seat's
 * slope, its face `c` in from the panel's outer face. The plug is centred on its thickness.
 */
export function btAdapter(s: BtSpec): ValidSolid {
  const back = s.t + s.c;
  const mid = back - s.t / 2;
  const puck = cylinder(s.d / 2, s.t, { at: [0, 0, back - s.t] });
  const plug = boxBetween(0, -s.plugW / 2, mid - s.plugT / 2, s.d / 2 + s.plugLen, s.plugW / 2, mid + s.plugT / 2);
  return fuseSolids([puck, plug]);
}
