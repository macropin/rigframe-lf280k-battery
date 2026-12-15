/**
 * The BMS's Bluetooth adapter, and its holder in the BMS bay's end panel at the BMS's far end.
 *
 * The adapter is a puck, `d` across and `t` thick, with the BMS's thin lead plugged into its
 * rim: the plug `plugW` wide and `plugT` thick, standing `plugLen` out from the rim, its cable
 * on out of its end. Daly lists the adapter as 37 × 6.5; the plug is measured off a holder made
 * for it that fits.
 *
 * It is fitted from inside the bay, and held without screws. A window through the panel lies
 * over the adapter's face, to press its button through, and the adapter's face rests on the
 * panel's inner face round it. Behind the panel a cup stands into the bay round the adapter,
 * threaded inside, and a cap screws down into it onto the adapter's back. A push on the button
 * bears on the cap's thread, whose lead is far under its friction angle, so the push cannot turn
 * it. A slot through the cup's wall, between two walls out to the plug's end, takes the plug: the
 * adapter, its lead plugged in, drops into the cup with its plug down the slot, which stops it
 * turning as the cap is screwed down. Past the plug's end the slot is open, for the lead.
 *
 * The thread's flanks are at 45° and its crest and root flat. The cup's thread runs from the
 * panel's inner face, whole turns up, at least to the cap's top, so the cap screws down onto an
 * adapter of any thickness; over it, a lead-in a little wider than the thread's root takes the
 * cap before its thread starts. Laid on its outer face to print, the panel and its cup need no
 * supports: whatever in them faces down is at 45°. The cap prints on its bottom face, its grip
 * up, the edge round its bottom chamfered at 45°, so its thread starts from nothing.
 *
 * Built in the holder's own frame: the adapter's centre at the origin on the panel's outer
 * face, z in from it, the slot along +x and y up the panel.
 */
import { cone, cylinder, drawParametricFunction, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, check, cutTools, fuseSolids, Outline, prism, type Rect } from 'rigframe';

import { EPS } from './pack.js';

/** The adapter, its plug and their fit, the window, the cup's wall, the thread and the cap: the battery's `bt…` parameters. */
export interface BtSpec {
  /** The adapter: across, and thick. */
  readonly d: number;
  readonly t: number;
  /** Its plug: across, thick, and out from the adapter's rim to the end of its strain relief. */
  readonly plugW: number;
  readonly plugT: number;
  readonly plugLen: number;
  /** The fit round the adapter, to the crest of the cup's thread, and round its plug in the slot, each side. */
  readonly c: number;
  /** The window through the panel over the adapter's face. */
  readonly windowD: number;
  /** The cup's wall outside its thread's root, and the walls either side of the slot. */
  readonly wall: number;
  /** The thread: its pitch, its depth, and the clearance between the cap's and the cup's, each side. */
  readonly pitch: number;
  readonly depth: number;
  readonly threadC: number;
  /** The cap's thread's length. */
  readonly capH: number;
  /** The panel's thickness. */
  readonly panelT: number;
}

/** The chamfer round the window's edge in the panel's outer face, at 45°. */
const WINDOW_CHAMFER = 1;
/** How far the lead-in over the cup's thread runs. */
const LEAD_IN = 1;
/** How far inside its thread's root the chamfer round the cap's bottom edge starts, at 45°. */
const CAP_CHAMFER = 0.5;
/** The bar across the cap's top to turn it by: wide, tall, and in from its thread's root at each end. */
const GRIP = { w: 3, h: 4, inset: 3 } as const;
/**
 * The least friction coefficient between the cap's thread and the cup's, printed plastic on
 * plastic: on 45° flanks, the thread holds while its lead's tangent is under this over cos 45°.
 */
const FRICTION = 0.2;
/**
 * The points the thread's section is drawn through, all round: enough that the panel's volume and
 * the cap's come within 1e-6 of their closed forms. More only make their meshes larger.
 */
const SECTION_POINTS = 120;
/** How far the spline through them may stray from the thread's profile, either way. */
const THREAD_FIT = 0.01;

/** The holder's layout, in its frame (see above). */
export function btLayout(s: BtSpec) {
  /** The cup's thread: its crest, the adapter's fit; its root; and the lead-in, wider than the root by the thread's clearance. */
  const r = s.d / 2 + s.c;
  const root = r + s.depth;
  const leadR = root + s.threadC;
  /** The cap's thread, the cup's less its clearance: its root and its crest. */
  const capRoot = r - s.threadC;
  const capCrest = root - s.threadC;
  /** Along the thread, each of its flats: its flanks at 45° run as far along it as its depth. */
  const flat = s.pitch / 2 - s.depth;
  /** The thread's lead angle, at the middle of its flanks. */
  const lead = Math.atan(s.pitch / (Math.PI * (r + root - s.threadC)));
  /** The cup's outside; the slot, out to the plug's end and its fit; and the walls either side of it. */
  const outR = root + s.wall;
  const w = s.plugW + 2 * s.c;
  const end = s.d / 2 + s.plugLen + s.c;
  const armW = w + 2 * s.wall;
  /**
   * In from the outer face: the adapter's back; the cap's top; the cup's thread, from the panel's
   * inner face up whole turns, at least to the cap's top; the cup's back, over the lead-in; and
   * how far in the cap's grip stands.
   */
  const adapterBack = s.panelT + s.t;
  const capTop = adapterBack + s.capH;
  const turns = Math.ceil((capTop - s.panelT) / s.pitch - 1e-9);
  const threadTo = s.panelT + turns * s.pitch;
  const back = threadTo + LEAD_IN;
  const reach = Math.max(back, capTop + GRIP.h);
  /** The holder's plan behind the panel: round the cup, and out along the slot's walls. */
  const outline: Rect = [-outR, -outR, end, outR];
  /** The cap's grip, the bar across its top, and half the bar's length. */
  const grip = { ...GRIP, half: capRoot - GRIP.inset };
  return {
    ...{ r, root, leadR, capRoot, capCrest, flat, lead, outR, w, end, armW },
    ...{ adapterBack, capTop, turns, threadTo, back, reach, outline, grip },
    ...{ windowChamfer: WINDOW_CHAMFER, capChamfer: CAP_CHAMFER, threadFit: THREAD_FIT },
  };
}

/** Throws a `DesignError` if the adapter, the cup, its thread and the cap do not fit together. */
export function btChecks(s: BtSpec): void {
  check(
    [s.d, s.t, s.plugW, s.plugT, s.plugLen, s.windowD, s.wall, s.pitch, s.depth, s.capH].every((v) => v > 0) && s.c >= 0 && s.threadC >= 0,
    "the Bluetooth adapter's sizes, its plug's, the window, the cup's wall, its thread and the cap must be positive, and their fits non-negative",
  );
  check(s.plugW < s.d && s.plugT <= s.t, "the Bluetooth adapter's plug is wider or thicker than the adapter (btPlugWidth, btPlugThickness)");
  const L = btLayout(s);
  check(L.flat > 0, "the Bluetooth adapter's thread is too deep for its pitch: its 45° flanks leave no flat (btThreadDepth, btThreadPitch)");
  check(s.threadC < s.depth, "the Bluetooth adapter's cap's thread does not reach into the cup's (btThreadClearance, btThreadDepth)");
  check(s.windowD < s.d, "the window over the Bluetooth adapter is not narrower than the adapter, so the panel would not hold it (btWindowD)");
  check(
    Math.tan(L.lead) < FRICTION / Math.SQRT1_2,
    "the Bluetooth adapter's thread is too steep to hold: a push on its button could turn the cap (btThreadPitch)",
  );
  check(s.capH >= s.pitch, "the Bluetooth adapter's cap must take at least a turn of its thread (btCapHeight, btThreadPitch)");
  check(L.end > L.outR, "the Bluetooth adapter's plug ends inside its cup's wall, so the slot does not open through it (btPlugLength, btWall)");
}

/**
 * The thread's rise at `u` along it, over a pitch: 0 on the flat at the cup's crest and the cap's
 * root, then up a 45° flank to 1 on the flat at the cup's root and the cap's crest, and down.
 */
function rise(s: BtSpec, u: number): number {
  const flat = s.pitch / 2 - s.depth;
  const v = ((u % s.pitch) + s.pitch) % s.pitch;
  if (v < flat) return 0;
  if (v < flat + s.depth) return (v - flat) / s.depth;
  if (v < 2 * flat + s.depth) return 1;
  return 1 - (v - 2 * flat - s.depth) / s.depth;
}

/**
 * Everything inside the thread from `z0` up `h`, its radius `inner` where it rises 0: its section
 * at `z0`, a spline through the thread's radius all round, twisted a turn a pitch as it runs up, so
 * its radius at any height and angle is `inner` + depth × rise(z - pitch × angle / 360°), right-handed.
 * The cap's thread is this; the cup's is cut with it. Both rise as one, so they mesh.
 */
function threaded(s: BtSpec, inner: number, z0: number, h: number): Shape3D {
  const section = drawParametricFunction(
    (k) => {
      const a = 2 * Math.PI * k;
      const r = inner + s.depth * rise(s, z0 - s.pitch * k);
      return [r * Math.cos(a), r * Math.sin(a)];
    },
    { pointsCount: SECTION_POINTS, closeShape: true },
    { tolerance: THREAD_FIT, degMax: 3 },
  );
  return section.sketchOnPlane('XY', z0).extrude(h, { twistAngle: (360 * h) / s.pitch });
}

/** An outline in r and z, turned about the z axis. */
const turned = (pts: [number, number][]): Shape3D => Outline.polygon(pts).drawing().sketchOnPlane('XZ').revolve([0, 0, 1]);

/**
 * The holder, in its frame: the cup it adds behind the panel, and the slot's walls, from halfway
 * into the panel so nothing meets it face to face, its thread, lead-in and slot cut; and what is
 * cut from the panel once the cup is fused into it, the window and its chamfer. The cup is cut on
 * its own, each tool in turn: cut from the panel, or together, the thread takes several times as long.
 */
export function btTools(s: BtSpec): { cup: ValidSolid; cuts: Shape3D[] } {
  const L = btLayout(s);
  const half = L.armW / 2;
  const meet = Math.sqrt(L.outR ** 2 - half ** 2);
  const plan = new Outline([meet, -half])
    .lineTo([L.end, -half])
    .lineTo([L.end, half])
    .lineTo([meet, half])
    .arcTo([0, 0], [meet, -half], 'ccw')
    .close();
  const cup = [
    // The thread from the panel's inner face, run on out through the lead-in.
    threaded(s, L.r, s.panelT, L.back + 1 - s.panelT),
    cylinder(L.leadR, L.back - L.threadTo + EPS, { at: [0, 0, L.threadTo] }),
    boxBetween(0, -L.w / 2, s.panelT, L.end + EPS, L.w / 2, L.back + EPS),
  ].reduce<ValidSolid>((solid, tool) => cutTools(solid, [tool]), prism(plan.drawing(), s.panelT / 2, L.back - s.panelT / 2));
  const wr = s.windowD / 2;
  const ch = WINDOW_CHAMFER;
  const cuts = [
    cylinder(wr, s.panelT + 2 * EPS, { at: [0, 0, -EPS] }),
    // The chamfer at 45°, run on a little each way so it breaks out of the face and ends inside the window.
    cone(wr + ch + EPS, wr - EPS, ch + 2 * EPS, { at: [0, 0, -EPS] }),
  ];
  return { cup, cuts };
}

/**
 * The cap, in the holder's frame, screwed down onto the adapter's back: its thread, the chamfer
 * round its bottom edge, and the grip across its top, along y.
 */
export function btCap(s: BtSpec): ValidSolid {
  const L = btLayout(s);
  const z0 = L.adapterBack;
  const g = L.grip;
  const grip = boxBetween(-g.w / 2, -g.half, L.capTop - EPS, g.w / 2, g.half, L.capTop + g.h);
  // At 45°, through its root less CAP_CHAMFER at its bottom face, from under it to past its crest.
  const c0 = L.capRoot - CAP_CHAMFER;
  const to = L.capCrest + 1;
  const chamfer = turned([
    [c0 - 1, z0 - 1],
    [to, z0 - 1],
    [to, z0 + to - c0],
  ]);
  return cutTools(fuseSolids([threaded(s, L.capRoot, z0, s.capH), grip]), [chamfer]);
}

/**
 * The adapter and its plug, in the holder's frame: its face on the panel's inner face, its plug
 * along the slot, centred on its thickness.
 */
export function btAdapter(s: BtSpec): ValidSolid {
  const mid = s.panelT + s.t / 2;
  const puck = cylinder(s.d / 2, s.t, { at: [0, 0, s.panelT] });
  const plug = boxBetween(0, -s.plugW / 2, mid - s.plugT / 2, s.d / 2 + s.plugLen, s.plugW / 2, mid + s.plugT / 2);
  return fuseSolids([puck, plug]);
}
