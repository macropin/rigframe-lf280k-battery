/**
 * The Daly smart BMS (LiFePO4 4S 250 A, 1 A active balance, Bluetooth, the R05W case): the
 * unit the middle plate carries, as a part to place.
 *
 * Its case, its mounting pattern, its width over its terminal boots, its two power cables and
 * its balance socket are the battery's `bms…` parameters, measured off photographs of the unit
 * lying on an A3 cutting mat, top up and turned over. The rest is from the same photographs,
 * to read as the unit rather than to be measured: the finned aluminium case standing on two
 * flat brackets across its underside, a mounting hole near each bracket's tip, beside the
 * case; a rubber boot over each terminal, standing out from either side at the connector end,
 * its outer far corner cut off; the B- and P- cables out of the boots' ends, along the case
 * towards the connector end; the balance socket in the far end; and the temperature sensor's
 * and the Bluetooth adapter's thin leads out of the B- side near the far end.
 *
 * Built in its own frame: its connector end at y = 0, the case running back to its far end at
 * y = `len`, centred on x = 0, the brackets' undersides at z = 0. Seen from above, its connector
 * end towards you, the B- is on the left, at -x, and the P- on the right; the balance socket and
 * the thin leads are on the B- side.
 */
import { cylinder, rotate, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, check, cutTools, fuseSolids, Outline, prism } from 'rigframe';

/** The case, its mounting pattern, its cables and its balance socket: the battery's `bms…` parameters. */
export interface BmsSpec {
  /** The case: its length, its width, and its width over the terminal boots. */
  readonly len: number;
  readonly bodyW: number;
  readonly w: number;
  /** Its thickness, the brackets' undersides to the fins' tops. */
  readonly h: number;
  /** The mounting holes: across, along, the near pair in from the connector end, and each one's diameter. */
  readonly holeSpacingW: number;
  readonly holeSpacingL: number;
  readonly holeEndOffset: number;
  readonly holeD: number;
  /** The B- and P- cables: each one's centre off the centreline, and its diameter. */
  readonly cableXOff: number;
  readonly cableD: number;
  /** The balance socket's centre, off the centreline to the B- side. */
  readonly balanceSocketXOff: number;
}

/** Each bracket: its width along the case, its thickness, and its holes' centres in from its tips. */
const BRACKET_W = 15;
const BRACKET_T = 2;
const BRACKET_TIP = 4.5;
/** The fins along the case's top: their pitch across it, and each groove's width and depth. */
const FIN_PITCH = 5;
const FIN_GROOVE_W = 2.5;
const FIN_DEPTH = 4;
/** Each terminal boot: its cable end in from the connector end, its length back along the case, the chamfer on its outer far corner, and how far it stands off the brackets' undersides and in from the top. */
const BOOT_FROM_END = 15;
const BOOT_LEN = 77;
const BOOT_CHAMFER = 12;
const BOOT_BOTTOM = 3;
const BOOT_TOP_IN = 4;
/** Each power cable's heat-shrunk root, drawn from its boot towards the connector end. */
const CABLE_ROOT = 25;
/** The balance socket: its width, its height and its depth into the far end. */
const SOCKET_W = 11.5;
const SOCKET_H = 6;
const SOCKET_DEPTH = 8;
/** The thin leads out of the B- side: each one's distance from the far end, its diameter, and how far it is drawn. */
const TEMP_LEAD_FROM_END = 38;
const TEMP_LEAD_D = 3;
const BT_LEAD_FROM_END = 61;
const BT_LEAD_D = 5;
const LEAD_LEN = 10;
/** Overshoot, so a cut breaks cleanly out of the face it is made in, and a fused part overlaps its neighbour. */
const EPS = 0.01;

/** The mounting holes' centres along the case, from its connector end: the near pair's, then the far pair's. */
export const bmsHoleYs = (s: BmsSpec): [number, number] => [s.holeEndOffset, s.holeEndOffset + s.holeSpacingL];

/** The height of the B- and P- cables' axes, midway up the boots: the balance socket and the thin leads are drawn at it too. */
export const bmsCableZ = (s: BmsSpec) => (BOOT_BOTTOM + s.h - BOOT_TOP_IN) / 2;

/** Where the cables' heat-shrunk roots end, past the connector end: the unit's nearest point to the SB175. */
export const bmsCableEndY = () => BOOT_FROM_END - CABLE_ROOT;

/** Where the thin leads leave the B- side, along the case from its connector end. */
export const bmsLeadYs = (s: BmsSpec) => ({ temperature: s.len - TEMP_LEAD_FROM_END, bluetooth: s.len - BT_LEAD_FROM_END });

/** Throws a `DesignError` if the case, its brackets, its cables or its balance socket do not fit together. */
export function bmsChecks(s: BmsSpec): void {
  check(
    s.bodyW > 0 && s.bodyW < s.w && s.h > BRACKET_T + FIN_DEPTH + 1 && s.len > BOOT_FROM_END + BOOT_LEN,
    "the BMS's case does not fit its terminal boots and brackets (bmsBodyWidth, bmsWidth, bmsBodyLength, bmsThickness)",
  );
  // Each hole beside the case, where a bolt goes in from above, and its bracket inside the boots' width.
  check(
    s.holeSpacingW - s.holeD > s.bodyW &&
      s.holeSpacingW + 2 * BRACKET_TIP <= s.w &&
      s.holeEndOffset > s.holeD / 2 &&
      s.holeEndOffset + s.holeSpacingL + s.holeD / 2 < s.len,
    "the BMS's mounting pattern runs under its case or off its brackets (bmsHoleSpacingW, bmsHoleSpacingL, bmsHoleEndOffset)",
  );
  check(
    s.cableXOff - s.cableD / 2 >= s.bodyW / 2 && s.cableXOff + s.cableD / 2 <= s.w / 2 && s.cableD <= s.h - BOOT_TOP_IN - BOOT_BOTTOM,
    "the BMS's B- and P- cables run into its case or out past its terminal boots (bmsCableXOff, bmsCableD)",
  );
  check(
    s.balanceSocketXOff >= 0 && s.balanceSocketXOff + SOCKET_W / 2 < s.bodyW / 2,
    "the BMS's balance socket runs off its far end (bmsBalanceSocketXOff)",
  );
}

/** A cylinder of diameter `d` along y from `y0` to `y1`, its axis at [x, z]. */
const rodAlongY = (d: number, x: number, z: number, y0: number, y1: number): Shape3D =>
  rotate(cylinder(d / 2, y1 - y0, { at: [x, z, -y1] }), 90, { axis: [1, 0, 0] });

/** A cylinder of diameter `d` along x from `x0` to `x1`, its axis at [y, z]. */
const rodAlongX = (d: number, y: number, z: number, x0: number, x1: number): Shape3D =>
  rotate(cylinder(d / 2, x1 - x0, { at: [-z, y, x0] }), 90, { axis: [0, 1, 0] });

/** The unit, in its own frame (see above). Check it with `bmsChecks` first. */
export function bmsUnit(s: BmsSpec): ValidSolid {
  const half = s.bodyW / 2;
  const caseBody = boxBetween(-half, 0, BRACKET_T, half, s.len, s.h);
  const reach = s.holeSpacingW / 2 + BRACKET_TIP;
  const brackets = bmsHoleYs(s).map((y) => boxBetween(-reach, y - BRACKET_W / 2, 0, reach, y + BRACKET_W / 2, BRACKET_T + EPS));

  // Each boot from the case's side out to the boots' width, its outer far corner cut off.
  const [y0, y1] = [BOOT_FROM_END, BOOT_FROM_END + BOOT_LEN];
  const bootTop = s.h - BOOT_TOP_IN;
  const boots = ([-1, 1] as const).map((side) => {
    const [inner, outer] = [side * (half - EPS), (side * s.w) / 2];
    const corners: [number, number][] = [
      [inner, y0],
      [outer, y0],
      [outer, y1 - BOOT_CHAMFER],
      [outer - side * BOOT_CHAMFER, y1],
      [inner, y1],
    ];
    return prism(Outline.polygon(side > 0 ? corners : [...corners].reverse()).drawing(), BOOT_BOTTOM, bootTop - BOOT_BOTTOM);
  });

  // The cables out of the boots' ends, towards and past the connector end.
  const z = bmsCableZ(s);
  const cables = ([-1, 1] as const).map((side) => rodAlongY(s.cableD, side * s.cableXOff, z, bmsCableEndY(), y0 + EPS));
  // The thin leads out of the B- side.
  const ys = bmsLeadYs(s);
  const leads = [
    rodAlongX(TEMP_LEAD_D, ys.temperature, z, -half - LEAD_LEN, -half + EPS),
    rodAlongX(BT_LEAD_D, ys.bluetooth, z, -half - LEAD_LEN, -half + EPS),
  ];
  const unit = fuseSolids([caseBody, ...brackets, ...boots, ...cables, ...leads]);

  const holes = bmsHoleYs(s).flatMap((y) => [-1, 1].map((side) => cylinder(s.holeD / 2, BRACKET_T + 2 * EPS, { at: [(side * s.holeSpacingW) / 2, y, -EPS] })));
  // The fins: grooves along the whole case, centred across it.
  const grooves = Math.max(0, Math.round(s.bodyW / FIN_PITCH) - 1);
  const fins = Array.from({ length: grooves }, (_, i) => {
    const x = (i - (grooves - 1) / 2) * FIN_PITCH;
    return boxBetween(x - FIN_GROOVE_W / 2, -EPS, s.h - FIN_DEPTH, x + FIN_GROOVE_W / 2, s.len + EPS, s.h + EPS);
  });
  const sx = -s.balanceSocketXOff;
  const socket = boxBetween(sx - SOCKET_W / 2, s.len - SOCKET_DEPTH, z - SOCKET_H / 2, sx + SOCKET_W / 2, s.len + EPS, z + SOCKET_H / 2);
  return cutTools(unit, [...holes, ...fins, socket]);
}
