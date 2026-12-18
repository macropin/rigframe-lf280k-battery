/**
 * The battery's lettering, set in D-DIN and inlaid flush in the outer faces of two panels, in a
 * second colour: the rating plate on the pack bay's end panel under the SB175, and the polarity
 * and the output's rating round the SB175's nose on the BMS bay's end panel above it.
 *
 * Every figure is worked out from the parameters: the pack's voltage, capacity and energy from
 * its cells and their count, its charge and cut-off voltages from its cells', its current
 * the least of the BMS's, the SB175's and the fuse's. The plate is set on a grid in the manner of a rating
 * plate: a header, the voltage and the capacity as large as the panel takes them, the energy,
 * then the specification in rows, a label at the left margin and its value at the right, and
 * the one warning a LiFePO4 pack must carry. Rules divide them.
 *
 * A plan is pure arithmetic in a face's own frame: u across it, as it is read, v up it, from its
 * visible window's centre. Setting one measures its lines in their fonts (./typeset.ts), aligns
 * them and checks them inside the window and clear of each other; that needs the fonts loaded,
 * so it waits until the lettering is asked for. The lettering's solid is the plan's ink run
 * `depth` into the face, z from -depth to 0: cut from the panel as its pocket, and the body
 * that fills it.
 */
import { compound, drawText, type Shape3D } from 'brepjs';
import { boxBetween, check, type Rect } from 'rigframe';

import type { Face } from './fonts.js';
import { layout, type Layout } from './typeset.js';

/** The narrowest stroke the lettering may have: two lines of a 0.4 mm nozzle. */
export const MIN_STROKE = 0.8;

/** A line of lettering: its text, face and capitals' height, and where it is set. */
export interface Line {
  readonly text: string;
  readonly face: Face;
  readonly cap: number;
  /** Where its ink starts (`left`), is centred (`centre`) or ends (`right`) across the face. */
  readonly u: number;
  readonly align: 'left' | 'centre' | 'right';
  /** Its baseline up the face; with `middle`, the middle of its ink instead. */
  readonly v: number;
  readonly middle?: boolean;
}

/** What a face's lettering is: its lines, the rules between them, where it must stay and what it must keep clear of. */
export interface Plan {
  readonly lines: readonly Line[];
  /** Each a bar of the second colour, [u0, v0, u1, v1]. */
  readonly rules: readonly Rect[];
  /** The face's visible window, [u0, v0, u1, v1], and the margin the ink keeps inside it. */
  readonly window: Rect;
  readonly margin: number;
  /** Rects the ink keeps `margin` clear of, and what each is. */
  readonly keepOut: readonly { readonly rect: Rect; readonly what: string }[];
}

/** A line as set: its measurements, the move that puts it in place, and its ink there. */
export interface SetLine {
  readonly line: Line;
  readonly lay: Layout;
  readonly at: readonly [number, number];
  readonly ink: Rect;
}

/** A plan set in its fonts and checked: its lines, its rules, and the area of all its ink. */
export interface Lettering {
  readonly lines: readonly SetLine[];
  readonly rules: readonly Rect[];
  readonly area: number;
  /** Where all its ink reaches, [u0, v0, u1, v1]. */
  readonly ink: Rect;
}

const overlap = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const grow = (r: Rect, by: number): Rect => [r[0] - by, r[1] - by, r[2] + by, r[3] + by];
const inside = (r: Rect, w: Rect) => r[0] >= w[0] - 1e-9 && r[1] >= w[1] - 1e-9 && r[2] <= w[2] + 1e-9 && r[3] <= w[3] + 1e-9;

/**
 * Sets a plan in its fonts: each line aligned on its anchor, then checked inside the window by
 * the margin, clear of every keep-out by it, clear of every other line and rule, and no stroke
 * thinner than `MIN_STROKE`. Throws a `DesignError` naming the line that does not fit.
 */
export function setLettering(plan: Plan, name: string): Lettering {
  const lines = plan.lines.map((line): SetLine => {
    const lay = layout(line.text, line.face, line.cap);
    const { x1, x2, y1, y2 } = lay.ink;
    const dx = line.u - (line.align === 'left' ? x1 : line.align === 'right' ? x2 : (x1 + x2) / 2);
    const dy = line.v - (line.middle ? (y1 + y2) / 2 : 0);
    return { line, lay, at: [dx, dy], ink: [x1 + dx, y1 + dy, x2 + dx, y2 + dy] };
  });
  const room: Rect = grow(plan.window, -plan.margin);
  for (const { line, lay, ink } of lines) {
    check(inside(ink, room), `the ${name}'s “${line.text}” does not fit its panel, ${plan.margin} mm inside the posts and plates`);
    for (const k of plan.keepOut) check(!overlap(ink, grow(k.rect, plan.margin)), `the ${name}'s “${line.text}” comes within ${plan.margin} mm of ${k.what}`);
    check(lay.stroke >= MIN_STROKE, `the ${name}'s “${line.text}” is set too small to print: its strokes are under ${MIN_STROKE} mm`);
  }
  for (const [i, a] of lines.entries()) {
    for (const b of lines.slice(i + 1)) check(!overlap(a.ink, b.ink), `the ${name}'s “${a.line.text}” runs into its “${b.line.text}”`);
    for (const r of plan.rules) check(!overlap(a.ink, r), `the ${name}'s “${a.line.text}” runs into a rule`);
  }
  for (const r of plan.rules) check(inside(r, room), `a rule of the ${name} does not fit its panel`);
  const all = [...lines.map((l) => l.ink), ...plan.rules];
  return {
    lines,
    rules: plan.rules,
    area: lines.reduce((sum, l) => sum + l.lay.area, 0) + plan.rules.reduce((sum, r) => sum + (r[2] - r[0]) * (r[3] - r[1]), 0),
    ink: [Math.min(...all.map((r) => r[0])), Math.min(...all.map((r) => r[1])), Math.max(...all.map((r) => r[2])), Math.max(...all.map((r) => r[3]))],
  };
}

/** The lettering's solid in its face's frame: each line's outlines and each rule, z from -depth to 0. One solid per outline. */
export function letteringSolid(set: Lettering, depth: number): Shape3D {
  const lines = set.lines.map(({ line, lay, at }) =>
    drawText(line.text, { fontSize: lay.fontSize, fontFamily: lay.family })
      .translate(at[0], at[1])
      .sketchOnPlane('XY', [0, 0, -depth])
      .extrude(depth),
  );
  const rules = set.rules.map((r) => boxBetween(r[0], r[1], -depth, r[2], r[3], 0));
  return compound([...lines, ...rules]);
}

// ---------------------------------------------------------------------------
// What the battery says
// ---------------------------------------------------------------------------

/** The pack's ratings, worked out from its cells and what it is wired through. */
export interface Ratings {
  /** Cells in series, and what each is. */
  readonly cells: number;
  readonly cellModel: string;
  /** The pack's nominal voltage, its capacity and its energy. */
  readonly voltage: number;
  readonly capacity: number;
  readonly energy: number;
  /** Its charge voltage, at most, and its cut-off. */
  readonly charge: number;
  readonly cutoff: number;
  /** The most it carries continuously. */
  readonly current: number;
  /** The coldest it may be charged at. */
  readonly chargeTempMin: number;
}

const volts = (v: number) => `${v.toFixed(1)} V`;
const whole = (v: number) => `${Math.round(v)}`;

/** The rating plate's line heights and the space between them. */
const PLATE = {
  margin: 12,
  header: 7,
  hero: 30,
  energy: 12,
  row: 6.5,
  rowGap: 5.5,
  warning: 6.5,
  rule: 1.2,
  /** Room inside the margin for round letters, which overshoot the capitals and the baseline. */
  overshoot: 1,
} as const;

/**
 * The rating plate, in a window `w` wide and `h` tall centred on the face. From the top: the
 * header, the name at the left and the chemistry at the right, over a rule; the voltage and
 * the capacity, as large as the plate's grid takes them; the energy. From the bottom: the
 * warning, over a rule; the specification rows over it, a rule above them.
 */
export function ratingPlate(r: Ratings, w: number, h: number): Plan {
  const P = PLATE;
  const [left, right] = [-w / 2 + P.margin, w / 2 - P.margin];
  const lines: Line[] = [];
  const rules: Rect[] = [];
  const rule = (top: number) => rules.push([left, top - P.rule, right, top]);

  // From the top, each line's capitals hung below the last.
  let at = h / 2 - P.margin - P.overshoot;
  const below = (gap: number, cap: number) => (at -= gap + cap);
  below(0, P.header);
  lines.push({ text: 'RIGFRAME', face: 'bold', cap: P.header, u: left, align: 'left', v: at });
  lines.push({ text: `${r.cells}S LiFePO4`, face: 'bold', cap: P.header, u: right, align: 'right', v: at });
  at -= 4;
  rule(at);
  at -= P.rule;
  lines.push({ text: volts(r.voltage), face: 'bold', cap: P.hero, u: left, align: 'left', v: below(10, P.hero) });
  lines.push({ text: `${whole(r.capacity)} Ah`, face: 'bold', cap: P.hero, u: left, align: 'left', v: below(9, P.hero) });
  lines.push({ text: `${whole(r.energy)} Wh`, face: 'bold', cap: P.energy, u: left, align: 'left', v: below(9, P.energy) });

  // From the bottom, each line's baseline stacked on the last's capitals.
  let base = -h / 2 + P.margin + P.overshoot;
  lines.push({ text: `DO NOT CHARGE BELOW ${whole(r.chargeTempMin)} °C`, face: 'bold', cap: P.warning, u: left, align: 'left', v: base });
  base += P.warning + 5;
  rules.push([left, base, right, base + P.rule]);
  base += P.rule + 7;
  const rows: [string, string][] = [
    ['CURRENT', `${whole(r.current)} A CONTINUOUS`],
    ['CUT-OFF', volts(r.cutoff)],
    ['CHARGE', `${volts(r.charge)} MAX`],
    ['CELLS', `${r.cells} × ${r.cellModel}`],
  ];
  for (const [i, [label, value]] of rows.entries()) {
    if (i > 0) base += P.row + P.rowGap;
    lines.push({ text: label, face: 'condensed', cap: P.row, u: left, align: 'left', v: base });
    lines.push({ text: value, face: 'condensed', cap: P.row, u: right, align: 'right', v: base });
  }
  base += P.row + 7;
  rules.push([left, base, right, base + P.rule]);

  return { lines, rules, window: [-w / 2, -h / 2, w / 2, h / 2], margin: P.margin, keepOut: [] };
}

/** The SB175 panel's marks: the polarity's height, the rating's, and their gaps to the notch. */
const MARKS = { margin: 4, polarity: 20, rating: 7, gap: 5 } as const;

/**
 * The SB175's marks, in a window `w` wide and `h` tall centred on the face, its nose's notch
 * `notchHalf` either side of the middle from `notchBottom` up: `+` beside the notch on the side
 * of its + contact (`plusSide`, -1 to the left as read), `–` beside it on the other, each
 * centred on the nose (`noseV`); the output's voltage and current under the notch.
 */
export function sb175Marks(r: Ratings, w: number, h: number, notchHalf: number, notchBottom: number, noseV: number, plusSide: -1 | 1): Plan {
  const M = MARKS;
  const beside = (side: -1 | 1, text: string): Line => ({
    text,
    face: 'bold',
    cap: M.polarity,
    u: side * (notchHalf + M.gap + M.margin),
    align: side < 0 ? 'right' : 'left',
    v: noseV,
    middle: true,
  });
  return {
    lines: [
      beside(plusSide, '+'),
      beside(-plusSide as -1 | 1, '–'),
      { text: `${volts(r.voltage)} DC · ${whole(r.current)} A MAX`, face: 'bold', cap: M.rating, u: 0, align: 'centre', v: notchBottom - M.gap - M.margin - M.rating },
    ],
    rules: [],
    window: [-w / 2, -h / 2, w / 2, h / 2],
    margin: M.margin,
    keepOut: [{ rect: [-notchHalf, notchBottom, notchHalf, h / 2], what: "the SB175's notch" }],
  };
}
