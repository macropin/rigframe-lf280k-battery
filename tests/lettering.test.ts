/**
 * The lettering's cases:
 *
 *   - setting text: an outline's area, worked from its curves apart from the kernel, is the
 *     kernel's; a glyph the font lacks is refused by name;
 *   - setting a plan: a line too long for its window, or on a keep-out, is refused, naming it;
 *   - the rating plate and the SB175's marks say what the parameters make the pack: its
 *     voltage, capacity and energy from its cells, its current the least of the BMS's, the
 *     SB175's and the fuse's;
 *   - each panel's lettering fills its pocket in the panel's outer face flush, `letteringDepth`
 *     deep, inside the window between its posts and plates; the SB175's clear of its notch,
 *     the + on the side the SB175's + cable leaves from;
 *   - as each prints, the lettering is the panel's first layers, in its pocket; the panel one
 *     valid solid, the lettering a valid solid for each outline.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { drawText, getBounds, getSolids, translate, type Shape3D } from 'brepjs';
import { boxBetween, DesignError } from 'rigframe';

import { batteryBox, design } from '../src/battery-box.js';
import { setLettering, type Plan } from '../src/lettering.js';
import { layout } from '../src/typeset.js';
import { allValid, outside, shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);
const empty = (v: number, what: string) => assert.ok(v < EMPTY, `${what}: ${v} mm³, expected none`);
const refuses = (fn: () => unknown, message: RegExp) =>
  assert.throws(fn, (error: unknown) => error instanceof DesignError && message.test(error.message), `expected a DesignError matching ${message}`);

const b = batteryBox;
const g = b.params;
const p = b.frame.params;
const s = p.postSize;
const W = p.boxWidth;
const t = p.plateThickness;
const texts = (which: 'rating' | 'sb175') => b.lettering(which).lines.map((l) => l.line.text);

describe('setting text', () => {
  test('an outline’s area is the kernel’s', () => {
    for (const [text, face] of [
      ['12.8 V', 'bold'],
      ['280 Ah', 'bold'],
      ['4 × EVE LF280K', 'condensed'],
      ['0 °C', 'bold'],
    ] as const) {
      const lay = layout(text, face, 10);
      const solid = drawText(text, { fontSize: lay.fontSize, fontFamily: lay.family }).sketchOnPlane('XY').extrude(1) as Shape3D;
      near(vol(solid), lay.area, 1e-9);
    }
  });

  test('a glyph the font lacks is refused by name', () => {
    refuses(() => layout('12 V ⎓', 'bold', 10), /⎓/);
  });
});

describe('setting a plan', () => {
  const plan = (text: string, keepOut: Plan['keepOut'] = []): Plan => ({
    lines: [{ text, face: 'bold', cap: 10, u: 0, align: 'centre', v: 0, middle: true }],
    rules: [],
    window: [-50, -20, 50, 20],
    margin: 2,
    keepOut,
  });

  test('a line that fits is set where it is anchored', () => {
    const [line] = setLettering(plan('12.8 V'), 'test').lines;
    near((line!.ink[0] + line!.ink[2]) / 2, 0);
    near((line!.ink[1] + line!.ink[3]) / 2, 0);
  });

  test('a line too long for its window is refused, naming it', () => {
    refuses(() => setLettering(plan('12.8 V 280 Ah 3584 Wh'), 'test'), /the test's “12.8 V 280 Ah 3584 Wh” does not fit its panel/);
  });

  test('a line on a keep-out is refused, naming both', () => {
    refuses(() => setLettering(plan('12.8 V', [{ rect: [-5, -5, 5, 5], what: 'the notch' }]), 'test'), /“12.8 V”.*the notch/);
  });
});

describe('the lettering says what the parameters make the pack', () => {
  test('its voltage, capacity and energy from its cells', () => {
    const v = g.stackCellCount * g.cellVoltage;
    const rating = texts('rating');
    assert.ok(rating.includes(`${v.toFixed(1)} V`), rating.join(' | '));
    assert.ok(rating.includes(`${g.cellCapacityAh} Ah`));
    assert.ok(rating.includes(`${Math.round(v * g.cellCapacityAh)} Wh`));
    assert.ok(rating.includes(`${g.stackCellCount}S LiFePO4`));
    assert.ok(rating.includes(`${(g.stackCellCount * g.cellChargeVoltage).toFixed(1)} V MAX`));
    assert.ok(rating.includes(`${(g.stackCellCount * g.cellCutoffVoltage).toFixed(1)} V`));
    assert.ok(rating.includes(`DO NOT CHARGE BELOW ${g.cellChargeTempMin} °C`));
  });

  test('its current the least of the BMS’s, the SB175’s and the fuse’s', () => {
    const current = Math.min(g.bmsCurrent, g.sb175Current, g.fuseCurrent);
    assert.ok(texts('rating').includes(`${current} A CONTINUOUS`));
    assert.ok(texts('sb175').some((text) => text.endsWith(`${current} A MAX`)));
    const lower = design({ bmsCurrent: 150 });
    assert.ok(lower.plans.rating.lines.some((line) => line.text === '150 A CONTINUOUS'));
    const fused = design({ fuseCurrent: 140 });
    assert.ok(fused.plans.rating.lines.some((line) => line.text === '140 A CONTINUOUS'));
  });

  test('a cell’s ratings out of order are refused', () => {
    refuses(() => design({ cellCutoffVoltage: 3.3 }), /a cell cut off below its nominal voltage/);
  });
});

/** A lettered panel in place, and its lettering in its pocket. */
const lettered = (bay: 0 | 1) => {
  const [lettering] = b.panelLettering(bay);
  const panel = b.panels(bay).find((part) => `${part.name}-lettering` === lettering!.name)!;
  return { panel: panel.shape, lettering: lettering!.shape };
};
const bays = [
  // The pack bay's, from the bottom plate's top to the middle plate's underside.
  { bay: 0 as const, which: 'rating' as const, floor: t, ceiling: b.midZ, area: () => b.lettering('rating').area },
  { bay: 1 as const, which: 'sb175' as const, floor: b.bmsFloorZ, ceiling: b.topZ, area: () => b.lettering('sb175').area },
];

describe('the lettering fills its pocket in its panel', () => {
  for (const { bay, which, floor, ceiling, area } of bays) {
    test(`the ${which === 'rating' ? 'rating plate' : 'SB175’s marks'}: flush with the outer face, letteringDepth deep, inside the window`, () => {
      const { panel, lettering } = lettered(bay);
      const bp = b.panelOf(bay, true, true);
      // The panel's outer face: toward -y, at the SB175's end.
      const outer = bp.tongue.centre[1] - bp.tongue.size[1] / 2;
      const q = getBounds(lettering);
      near(q.yMin, outer);
      near(q.yMax, outer + g.letteringDepth);
      near(vol(lettering), area() * g.letteringDepth, 1e-9);
      empty(shared(lettering, panel), 'the lettering into its panel');
      // Within the tongue's slab, so the panel round it is the pocket's walls and floor.
      const slab = translate(boxBetween(-bp.tongue.size[0] / 2, -bp.tongue.size[1] / 2, -bp.tongue.size[2] / 2, bp.tongue.size[0] / 2, bp.tongue.size[1] / 2, bp.tongue.size[2] / 2), bp.tongue.centre);
      empty(outside(lettering, slab), 'the lettering out of its panel');
      // Seen: between the posts and between the plates, and a margin in.
      assert.ok(q.xMin >= s && q.xMax <= W - s, `${q.xMin}..${q.xMax} between the posts`);
      assert.ok(q.zMin >= floor && q.zMax <= ceiling, `${q.zMin}..${q.zMax} between the plates`);
    });
  }

  test('the SB175’s marks clear of its notch, the + on the side its + cable leaves from', () => {
    const { lettering } = lettered(1);
    const half = g.sb175BodyW / 2 + g.sb175PanelClearance;
    const notch = boxBetween(W / 2 - half, -10, b.topZ - g.sb175NoseH - g.sb175PanelClearance, W / 2 + half, 10, b.topZ + 1);
    empty(shared(lettering, notch), 'the marks into the notch');
    // Beside the nose, the + as tall as it is wide, the – far wider than tall.
    const marks = getSolids(lettering)
      .map(getBounds)
      .filter((q) => q.zMin > b.topZ - g.sb175NoseH - g.sb175PanelClearance);
    assert.equal(marks.length, 2);
    const plus = marks.find((q) => q.zMax - q.zMin > (q.xMax - q.xMin) / 2)!;
    const minus = marks.find((q) => q !== plus)!;
    const side = (x: number) => Math.sign(x - W / 2);
    assert.equal(side((plus.xMin + plus.xMax) / 2), side(b.wiring.routes.bPlus.points[0]![0]));
    assert.equal(side((minus.xMin + minus.xMax) / 2), side(b.wiring.routes.sbMinus.points[0]![0]));
  });
});

describe('as it prints', () => {
  for (const { bay, which } of bays) {
    test(`the ${which === 'rating' ? 'rating plate' : 'SB175’s marks'} is its panel's first layers, in its pocket`, () => {
      const panel = bay === 0 ? b.packRatingPanel() : b.bmsSb175Panel();
      const lettering = bay === 0 ? b.packRatingLettering() : b.bmsSb175Lettering();
      const q = getBounds(lettering);
      near(q.zMin, 0);
      near(q.zMax, g.letteringDepth);
      empty(shared(lettering, panel), 'the lettering into its panel');
      assert.equal(getSolids(panel).length, 1);
      assert.ok(allValid(panel) && allValid(lettering));
      const [run, height] = b.printedPanelSize(bay, true, true);
      assert.ok(q.xMin > 0 && q.xMax < run && q.yMin > 0 && q.yMax < height);
    });
  }
});

describe('letteringDepth', () => {
  const thick = p.panelGrooveWidth - 2 * p.panelGrooveClearance;
  test('passes up to half the panels’ thickness', () => {
    assert.doesNotThrow(() => design({ letteringDepth: thick / 2 }));
  });
  test('is refused deeper, or at none', () => {
    refuses(() => design({ letteringDepth: thick / 2 + 0.1 }), /letteringDepth must be positive and at most half the panels' thickness/);
    refuses(() => design({ letteringDepth: 0 }), /letteringDepth must be positive/);
  });
});
