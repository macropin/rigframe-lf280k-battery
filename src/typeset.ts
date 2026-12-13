/**
 * The loaded fonts, and a line of text measured in one: adapted from the labels project's
 * typesetting, which sets the same faces.
 *
 * Nothing here reads a file: whoever builds the lettering hands each font's bytes to
 * `registerFont` first. Node reads them from fonts/ (./fonts-node.ts), the viewer fetches
 * them (web/src/worker.ts). The battery's checks and its bill of materials need no font.
 */
import { loadFont, unwrap } from 'brepjs';
import { DesignError } from 'rigframe';

import { fontInfo, type Face } from './fonts.js';

/** The parts of an opentype.js Font used here. brepjs parses each font with opentype.js. */
interface PathCommand {
  type: 'M' | 'L' | 'Q' | 'C' | 'Z';
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}
interface Glyph {
  index: number;
  getBoundingBox(): { x1: number; y1: number; x2: number; y2: number };
}
interface Font {
  unitsPerEm: number;
  tables: { os2?: { sCapHeight?: number } };
  charToGlyph(char: string): Glyph;
  getPath(text: string, x: number, y: number, fontSize: number): { commands: PathCommand[]; getBoundingBox(): { x1: number; y1: number; x2: number; y2: number } };
}

const loaded = new Map<Face, Font>();

/**
 * Parses a font's file and registers it with brepjs, under its family. Its glyph paths are
 * tidied on the way out (see `tidy`), for brepjs's `drawText` and the measurements here
 * alike: brepjs reads them through this same font object.
 */
export async function registerFont(face: Face, bytes: ArrayBuffer): Promise<void> {
  const font = unwrap(await loadFont(bytes, fontInfo(face).family, true)) as unknown as Font;
  const getPath = font.getPath.bind(font);
  font.getPath = (text, x, y, fontSize) => {
    const path = getPath(text, x, y, fontSize);
    path.commands = tidy(path.commands);
    return path;
  };
  loaded.set(face, font);
}

export const isRegistered = (face: Face): boolean => loaded.has(face);

/**
 * Drops the zero-length pieces of a glyph path: some of D-DIN's composite glyphs carry them,
 * and brepjs can't trace them into a blueprint. They enclose nothing, so the outlines are
 * unchanged.
 */
function tidy(commands: PathCommand[]): PathCommand[] {
  const EPS = 1e-9;
  const same = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) < EPS && Math.abs(ay - by) < EPS;
  const out: PathCommand[] = [];
  let contour: PathCommand[] = [];
  let at = { x: 0, y: 0 };
  let start = { x: 0, y: 0 };
  const flush = () => {
    // A contour keeps its move, at least two real segments, and its close.
    const segments = contour.filter((c) => c.type !== 'M' && c.type !== 'Z');
    const closes = segments.length && !same(at.x, at.y, start.x, start.y) ? 1 : 0;
    if (segments.length + closes >= 2) out.push(...contour);
    contour = [];
  };
  for (const c of commands) {
    switch (c.type) {
      case 'M':
        flush();
        at = start = { x: c.x!, y: c.y! };
        contour.push(c);
        break;
      case 'Z':
        contour.push(c);
        flush();
        at = start;
        break;
      default: {
        // A line to where it already is draws nothing; a curve may still bulge.
        const flat = c.type === 'L' || (same(c.x1!, c.y1!, at.x, at.y) && (c.type === 'Q' || same(c.x2!, c.y2!, at.x, at.y)));
        if (flat && same(c.x!, c.y!, at.x, at.y)) break;
        contour.push(c);
        at = { x: c.x!, y: c.y! };
      }
    }
  }
  flush();
  return out;
}

function font(face: Face): Font {
  const found = loaded.get(face);
  if (!found) throw new Error(`${fontInfo(face).label} hasn't been loaded: call registerFont first`);
  return found;
}

/** A line of text set in one of the faces, measured in mm, y up, its baseline at y = 0 and its pen starting at x = 0. */
export interface Layout {
  readonly family: string;
  /** The font size, in mm to the em, that gives the cap height asked for. */
  readonly fontSize: number;
  /** Where the outlines reach: the ink, not the advance widths. */
  readonly ink: { readonly x1: number; readonly x2: number; readonly y1: number; readonly y2: number };
  /** The area the outlines enclose, holes taken out: exact, from the outlines' own curves. */
  readonly area: number;
  /** Width of a capital I's stem: about the narrowest stroke. */
  readonly stroke: number;
}

/** Sets `text` in `face`, its capitals `capHeight` tall. */
export function layout(text: string, face: Face, capHeight: number): Layout {
  const f = font(face);
  const missing = [...new Set([...text].filter((c) => c.trim() !== '' && f.charToGlyph(c).index === 0))];
  check(missing.length === 0, `${fontInfo(face).label} has no glyph for ${missing.map((c) => `“${c}”`).join(' ')}`);
  const cap = f.tables.os2?.sCapHeight ?? f.charToGlyph('H').getBoundingBox().y2;
  const fontSize = (capHeight * f.unitsPerEm) / cap;
  // opentype.js draws y down; flipped here, so the baseline is at 0 and capitals rise.
  const path = f.getPath(text, 0, 0, fontSize);
  const box = path.getBoundingBox();
  check(path.commands.length > 0 && box.x2 > box.x1, `there is no text to set in “${text}”`);
  const stem = f.charToGlyph('I').getBoundingBox();
  return {
    family: fontInfo(face).family,
    fontSize,
    ink: { x1: box.x1, x2: box.x2, y1: -box.y2, y2: -box.y1 },
    area: Math.abs(enclosedArea(path.commands)),
    stroke: ((stem.x2 - stem.x1) * fontSize) / f.unitsPerEm,
  };
}

function check(ok: boolean, message: string): void {
  if (!ok) throw new DesignError(message);
}

/**
 * The area inside a glyph path, by Green's theorem over its outlines, each Bézier taken
 * exactly: twice the signed area is the sum of P × P' along the path, which for a
 * quadratic from P0 by P1 to P2 is (2 P0×P1 + 2 P1×P2 + P0×P2) / 3, and for a cubic
 * (6 P0×P1 + 3 P0×P2 + P0×P3 + 3 P1×P2 + 3 P1×P3 + 6 P2×P3) / 10. TrueType draws a
 * hole the other way round from the outline it sits in, so its signed area cancels.
 *
 * It is independent of the kernel, so it checks the kernel's reading of the outlines: a
 * dropped glyph or a filled-in hole shows as a volume that misses its closed form.
 */
function enclosedArea(commands: readonly PathCommand[]): number {
  type P = readonly [number, number];
  const x = (a: P, b: P) => a[0] * b[1] - a[1] * b[0];
  let twice = 0;
  let start: P = [0, 0];
  let at: P = [0, 0];
  for (const c of commands) {
    const to: P = [c.x ?? start[0], c.y ?? start[1]];
    switch (c.type) {
      case 'M':
        twice += x(at, start); // closes the last outline, if its Z was left off
        start = at = to;
        break;
      case 'L':
        twice += x(at, to);
        at = to;
        break;
      case 'Q': {
        const p1: P = [c.x1!, c.y1!];
        twice += (2 * x(at, p1) + 2 * x(p1, to) + x(at, to)) / 3;
        at = to;
        break;
      }
      case 'C': {
        const p1: P = [c.x1!, c.y1!];
        const p2: P = [c.x2!, c.y2!];
        twice += (6 * x(at, p1) + 3 * x(at, p2) + x(at, to) + 3 * x(p1, p2) + 3 * x(p1, to) + 6 * x(p2, to)) / 10;
        at = to;
        break;
      }
      case 'Z':
        twice += x(at, start);
        at = start;
        break;
    }
  }
  twice += x(at, start);
  return twice / 2;
}
