/**
 * The Anderson SB175, two-pole: the housing hung under the top plate, as a part to place.
 *
 * Its size, its nose and its mounting holes are the battery's `sb175…` parameters, from
 * Anderson's DS-SB175 datasheet and QuickCable's drawing of the housing (122104). The rest
 * is from Anderson's photographs, to read as an SB175 rather than to be measured: a nose
 * at the mating end, with a cavity for each contact in its face; behind it a lobe round
 * each contact, ribbed along its outer side, and a web between the lobes carrying the
 * mounting holes, each with a hex pocket in its top; the polarity marked on the lobes
 * between the holes; and a cable entry at the back of each lobe.
 *
 * The hex pockets are for mounting it on its base. Hung by its top they open onto what it hangs
 * from, and a nut in one would only be drawn out of it, so its nuts go under it, against the web.
 *
 * Built in its own frame: the mating face at y = 0, the housing running back to its rear
 * (wire) end at y = `len`, centred on x = 0, its base at z = 0. Seen from above, its mating
 * face away from you, + is on the right: at -x.
 */
import { cylinder, rotate, simplify, unwrap, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, check, cutTools, fuseSolids, hexagonOutline, Outline, prism, single } from 'rigframe';

/** The housing's size, nose and mounting holes: the battery's `sb175…` parameters. */
export interface Sb175Spec {
  readonly len: number;
  readonly w: number;
  readonly h: number;
  readonly noseLen: number;
  readonly noseH: number;
  readonly holeD: number;
  readonly holeSpacing: number;
  readonly rearOffset: number;
  /** How far the web stands in from the lobes' tops and from their bases. */
  readonly webInset: number;
}

/** The web between the lobes, across: it carries the mounting holes and their hex pockets. */
const WEB_W = 15;
/** The radius the lobes are rounded to along their length. */
const LOBE_R = 6;
/** The hex pocket in the web's top over each mounting hole: across its flats (an M6 nut's, and a fit), and its depth into the web. */
const HEX_AF = 10.4;
const HEX_DEPTH = 4;
/** The ribs: the grooves between them along each lobe's outer side, their pitch, each one's width and depth, and the last one's centre in from the rear. */
const RIB_GROOVES = 6;
const RIB_PITCH = 7;
const RIB_GROOVE_W = 2;
const RIB_GROOVE_DEPTH = 2.5;
const RIB_FROM_REAR = 3.8;
/** The wall round each contact cavity and each cable entry. */
const WALL = 2.5;
/** How far each contact cavity runs in from the mating face, and each cable entry in from the rear. */
const CAVITY_DEPTH = 20;
const ENTRY_DEPTH = 15;
/** The polarity marks: each stroke's length, width and depth. */
const MARK_LEN = 6;
const MARK_W = 1.2;
const MARK_DEPTH = 0.6;
/** Overshoot, so a cut breaks cleanly out of the face it is made in. */
const EPS = 0.01;

/** How far down from the housing's top each nut bears, its washer on the web's underside. */
export const sb175NutSeat = (s: Sb175Spec) => s.h - s.webInset;

/** Each lobe's width: what the web leaves either side of it. */
export const sb175LobeW = (s: Sb175Spec) => (s.w - WEB_W) / 2;

/** Each lobe's centre across, at -x or at +x: its contact's, and its cable's. */
export const sb175LobeX = (s: Sb175Spec, side: -1 | 1) => (side * (s.w - sb175LobeW(s))) / 2;

/** The mounting holes' centres along the housing, from the mating face: the nearer the rear first. */
export const sb175HoleYs = (s: Sb175Spec): [number, number] => [s.len - s.rearOffset, s.len - s.rearOffset - s.holeSpacing];

/** Throws a `DesignError` if the nose, the lobes or the mounting holes do not fit the housing. */
export function sb175Checks(s: Sb175Spec): void {
  check(
    s.noseLen > 0 && s.noseLen < s.len && s.noseH > 0 && s.noseH <= s.h,
    "the SB175's nose does not fit its housing (sb175NoseLen, sb175NoseH)",
  );
  check(
    sb175LobeW(s) > 2 * WALL + 1 && s.webInset >= 0 && s.h > 2 * s.webInset + HEX_DEPTH + 1 && s.noseH > 2 * WALL + 1,
    "the SB175's housing is too small for its web and its two lobes (sb175BodyW, sb175BodyH, sb175NoseH, sb175WebInset)",
  );
  const ys = sb175HoleYs(s);
  check(
    s.holeD > 0 && s.holeD < HEX_AF && ys[0] + s.holeD / 2 < s.len && ys[1] - HEX_AF / Math.sqrt(3) > s.noseLen,
    "the SB175's mounting holes run off its web or into its nose (sb175RearOffset, sb175HoleSpacing, sb175HoleD)",
  );
}

/** A rectangle from [x0, y0] to [x1, y1], its corners rounded to `r`. */
export function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): Outline {
  return new Outline([x0 + r, y0])
    .lineTo([x1 - r, y0])
    .arcTo([x1 - r, y0 + r], [x1, y0 + r], 'ccw')
    .lineTo([x1, y1 - r])
    .arcTo([x1 - r, y1 - r], [x1 - r, y1], 'ccw')
    .lineTo([x0 + r, y1])
    .arcTo([x0 + r, y1 - r], [x0, y1 - r], 'ccw')
    .lineTo([x0, y0 + r])
    .arcTo([x0 + r, y0 + r], [x0 + r, y0], 'ccw')
    .close();
}

/** An outline in the x-z plane (drawn as x-y), run along y from `y0` to `y1`. */
export const alongY = (outline: Outline, y0: number, y1: number): Shape3D =>
  rotate(prism(outline.drawing(), -y1, y1 - y0), 90, { axis: [1, 0, 0] });

/** A cylinder of diameter `d` along y from `y0` to `y1`, its axis at [x, z]. */
const rodAlongY = (d: number, x: number, z: number, y0: number, y1: number): Shape3D =>
  rotate(cylinder(d / 2, y1 - y0, { at: [x, z, -y1] }), 90, { axis: [1, 0, 0] });

/** The housing, in its own frame (see above). Check it with `sb175Checks` first. */
export function sb175Housing(s: Sb175Spec): ValidSolid {
  const lobeW = sb175LobeW(s);
  const r = Math.min(LOBE_R, lobeW / 2 - EPS, s.h / 2 - EPS);
  const lobeX = (side: -1 | 1) => sb175LobeX(s, side);
  const noseZ = s.h - s.noseH;

  const nose = prism(roundedRect(-s.w / 2, 0, s.w / 2, s.noseLen, Math.min(2, s.noseLen / 2)).drawing(), noseZ, s.noseH);
  const lobes = ([-1, 1] as const).map((side) =>
    alongY(roundedRect(lobeX(side) - lobeW / 2, 0, lobeX(side) + lobeW / 2, s.h, r), s.noseLen - EPS, s.len),
  );
  const web = boxBetween(-WEB_W / 2 - r, s.noseLen - EPS, s.webInset, WEB_W / 2 + r, s.len, s.h - s.webInset);
  // The lobes' and the web's rear faces merged into one, so no seam runs through the cable entries.
  const housing = single(unwrap(simplify(fuseSolids([nose, ...lobes, web]))));

  const webTop = s.h - s.webInset;
  const holes = sb175HoleYs(s).flatMap((y) => [
    cylinder(s.holeD / 2, s.h + 2 * EPS, { at: [0, y, -EPS] }),
    prism(hexagonOutline(HEX_AF).translate(0, y).drawing(), webTop - HEX_DEPTH, HEX_DEPTH + EPS),
  ]);
  // Each groove a V, cut into the lobe's outer side the whole height, so it fades out round
  // the lobe's rounded edges.
  const grooves = ([-1, 1] as const).flatMap((side) =>
    Array.from({ length: RIB_GROOVES }, (_, i) => {
      const y = s.len - RIB_FROM_REAR - i * RIB_PITCH;
      const x = (side * s.w) / 2;
      const v = Outline.polygon([
        [x + side * EPS, y - RIB_GROOVE_W / 2],
        [x - side * RIB_GROOVE_DEPTH, y],
        [x + side * EPS, y + RIB_GROOVE_W / 2],
      ]);
      return prism(v.drawing(), -EPS, s.h + 2 * EPS);
    }),
  );
  const cavityW = lobeW - 2 * WALL;
  const cavityH = s.noseH / 2;
  const cavities = ([-1, 1] as const).map((side) =>
    boxBetween(
      lobeX(side) - cavityW / 2,
      -EPS,
      noseZ + s.noseH / 2 - cavityH / 2,
      lobeX(side) + cavityW / 2,
      Math.min(CAVITY_DEPTH, s.len - ENTRY_DEPTH - WALL),
      noseZ + s.noseH / 2 + cavityH / 2,
    ),
  );
  const entryD = Math.min(lobeW, s.h) - 2 * WALL;
  const entries = ([-1, 1] as const).map((side) => rodAlongY(entryD, lobeX(side), s.h / 2, s.len - ENTRY_DEPTH, s.len + EPS));
  // The maker's panel on the nose's top, sunk a mark's depth.
  const panel = prism(
    roundedRect(-s.w / 2 + 2 * WALL, 2 * WALL, s.w / 2 - 2 * WALL, s.noseLen - 2 * WALL, WALL).drawing(),
    s.h - MARK_DEPTH,
    MARK_DEPTH + EPS,
  );
  // + on the lobe at -x, - on the one at +x, midway between the holes.
  const markY = s.len - s.rearOffset - s.holeSpacing / 2;
  const stroke = (x: number, along: boolean) =>
    along
      ? boxBetween(x - MARK_W / 2, markY - MARK_LEN / 2, s.h - MARK_DEPTH, x + MARK_W / 2, markY + MARK_LEN / 2, s.h + EPS)
      : boxBetween(x - MARK_LEN / 2, markY - MARK_W / 2, s.h - MARK_DEPTH, x + MARK_LEN / 2, markY + MARK_W / 2, s.h + EPS);
  const marks = [stroke(lobeX(-1), false), stroke(lobeX(-1), true), stroke(lobeX(1), false)];

  return cutTools(housing, [...holes, ...grooves, ...cavities, ...entries, panel, ...marks]);
}
