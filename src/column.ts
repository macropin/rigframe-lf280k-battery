/**
 * The hardware that holds each column together: a socket cap bolt in from each outer plate, the
 * two meeting in a hex joiner (coupling nut) that floats in the column's hex channel, up the
 * posts' hex cuts and through the middle plate's hex hole. A joiner too narrow for the channel, which
 * would turn in it as its bolts are done up, goes in a printed cover that fills the channel round it.
 *
 * Each is built on its column's axis at the origin, for the battery to place.
 */
import { chamfer, cylinder, edgeFinder, getBounds, rotate, unwrap, type Shape3D, type ValidSolid } from 'brepjs';
import { check, cutTools, fuseSolids, hexagonOutline, prism, roundHole, single, type ScrewSpec } from 'rigframe';

import { EPS } from './pack.js';

/**
 * A socket cap bolt of diameter `d`, its head's seat at z = 0: its shank `len` up from there,
 * its head below; or, `down`, the other way up.
 */
export function capBolt(d: number, head: ScrewSpec, len: number, down = false): Shape3D {
  const k = head.headHeight;
  const bolt = fuseSolids([cylinder(head.headDiameter / 2, k, { at: [0, 0, -k] }), cylinder(d / 2, len, { at: [0, 0, 0] })]);
  return down ? rotate(bolt, 180, { at: [0, 0, 0], axis: [1, 0, 0] }) : bolt;
}

/** `shape` turned `turn` degrees about the z axis. */
const turned = (shape: Shape3D, turn: number): Shape3D => (turn === 0 ? shape : rotate(shape, turn, { at: [0, 0, 0], axis: [0, 0, 1] }));

/** A hex prism `acrossFlats` across the flats and `len` long, from z = 0 up, turned `turn` degrees about its axis. */
export const hexPrism = (acrossFlats: number, len: number, turn: number): Shape3D =>
  turned(prism(hexagonOutline(acrossFlats).drawing(), 0, len), turn);

/**
 * A hex joiner `acrossFlats` across the flats and `len` long, from z = 0 up, threaded `d` end to
 * end: turned `turn` degrees, as the hex channel it floats in is.
 */
export const joiner = (d: number, acrossFlats: number, len: number, turn: number): Shape3D =>
  turned(cutTools(prism(hexagonOutline(acrossFlats).drawing(), 0, len), [roundHole(d, -EPS, len + 2 * EPS)]), turn);

/** A printed cover over a joiner narrower than its column's hex channel. */
export interface CoverSpec {
  /** Across the flats: the channel it slides down, and the joiner in it. */
  readonly channelAf: number;
  readonly joinerAf: number;
  /** Its fit in the channel, and round the joiner, each side. */
  readonly clearance: number;
  readonly fit: number;
  /** The joiner's length, the cap's thickness over its top end, and the bolt's hole through the cap. */
  readonly len: number;
  readonly cap: number;
  readonly holeD: number;
}

/** The chamfer round the cap's outer edge, at 45°: it prints on the bed, where a first layer squeezed out would catch in the channel. */
export const COVER_CHAMFER = 0.4;
/** The thinnest wall a cover prints with: one line of a 0.4 mm nozzle. */
const COVER_WALL_MIN = 0.4;

/** A cover across its flats, outside and in, and its wall between them. */
export function coverLayout(s: CoverSpec) {
  const outerAf = s.channelAf - 2 * s.clearance;
  const boreAf = s.joinerAf + 2 * s.fit;
  return { outerAf, boreAf, wall: (outerAf - boreAf) / 2 };
}

/** The cover's checks: a wall that prints, and a cap its bolt passes and its joiner does not. */
export function coverChecks(s: CoverSpec): void {
  check(s.clearance >= 0 && s.fit >= 0, "the joiner cover's fits must be non-negative (joinerCoverClearance, joinerCoverFit)");
  check(s.cap > COVER_CHAMFER, "the joiner cover's cap is no thicker than the chamfer round it (joinerCoverCap)");
  check(s.joinerAf > s.holeD, "the covered joiner is no wider than the bolt's hole through its cover's cap, which would not stop it (joinerCoveredAf)");
  check(
    coverLayout(s).wall >= COVER_WALL_MIN - 1e-9,
    "the joiner cover's wall is too thin to print: the joiner all but fills the column's hex channel (joinerCoveredAf, joinerCoverFit, joinerCoverClearance)",
  );
}

/**
 * The cover, turned `turn` degrees as its channel is, its open foot at z = 0: a hex sleeve the
 * joiner's length, and over the joiner's top end a cap, bored for the bolt, which keeps the cover
 * from sliding down off it.
 */
export function joinerCover(s: CoverSpec, turn: number): ValidSolid {
  const L = coverLayout(s);
  const top = s.len + s.cap;
  const blank = prism(hexagonOutline(L.outerAf).drawing(), 0, top);
  const rim = edgeFinder()
    .when((e) => getBounds(e).zMin > top - 1e-6)
    .findAll(blank);
  const cover = cutTools(single(unwrap(chamfer(blank, rim, COVER_CHAMFER))), [
    prism(hexagonOutline(L.boreAf).drawing(), -EPS, s.len + EPS),
    roundHole(s.holeD, s.len - EPS, s.cap + 2 * EPS),
  ]);
  return turn === 0 ? cover : rotate(cover, turn, { at: [0, 0, 0], axis: [0, 0, 1] });
}
