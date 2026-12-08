/**
 * The hardware that holds each column together: a socket cap bolt in from each outer plate, the
 * two meeting in a hex joiner (coupling nut) that floats in the column's hex channel, up the
 * posts' hex cuts and through the middle plate's hex hole.
 *
 * Each is built on its column's axis at the origin, for the battery to place.
 */
import { cylinder, rotate, type Shape3D } from 'brepjs';
import { cutTools, fuseSolids, hexagonOutline, prism, roundHole, type ScrewSpec } from 'rigframe';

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
