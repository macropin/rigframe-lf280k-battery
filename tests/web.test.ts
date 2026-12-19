/**
 * The viewer's parameters, without the kernel: the form covers every parameter it can
 * set, each in a group and documented, and its links round-trip into `design()`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { defaults, design, frameParams } from '../src/battery-box.js';
import { decode, encode, field, fields, groups, parseDocs, split, withValue, type Changes } from '../web/src/params.js';

const settable = (value: unknown) =>
  typeof value === 'number' ||
  typeof value === 'boolean' ||
  (Array.isArray(value) && value.length === 2 && value.every((v) => typeof v === 'number'));

const source = (name: string) => readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8');

describe('the form', () => {
  test('has a field for every number, pair and switch the battery and its frame take', () => {
    const expected = [...Object.entries(frameParams), ...Object.entries(defaults)]
      .filter(([, value]) => settable(value))
      .map(([name]) => name)
      .sort();
    assert.deepEqual(fields.map((f) => f.name).sort(), expected);
  });

  test('takes each from where design() does', () => {
    for (const f of fields) assert.equal(f.source, f.name in frameParams ? 'frame' : 'battery', f.name);
  });

  test('no parameter of the battery shares a name with one of its frame', () => {
    assert.deepEqual(Object.keys(frameParams).filter((name) => name in defaults), []);
  });

  test('every field is in a group of its own subject', () => {
    assert.deepEqual(groups.find((g) => g.title === 'Other')?.fields.map((f) => f.name) ?? [], []);
  });

  test('every field is documented where it is declared', () => {
    const docs = parseDocs(source('battery-box'), source('pack'));
    assert.deepEqual(fields.filter((f) => !docs.get(f.name)).map((f) => f.name), []);
  });

  test('counts take whole numbers only, and nothing else is a count', () => {
    assert.deepEqual(
      fields.filter((f) => f.whole).map((f) => f.name).sort(),
      ['bridgeLayers', 'epRibCountH', 'epRibCountV', 'grabRibCount', 'postsAlongDepth', 'rodDiscCount', 'stackCellCount'],
    );
    assert.equal(decode('stackCellCount=4.5').stackCellCount, undefined);
    assert.equal(decode('stackCellCount=5').stackCellCount, 5);
    assert.equal(field('cellWidth')?.whole, false);
  });
});

describe('documentation', () => {
  test('a comment carries down the members after it until a blank line', () => {
    const docs = parseDocs(`interface P {
  /** The deck: its width and depth. */
  readonly width: number;
  readonly depth?: number | undefined;

  readonly height: number;
  /**
   * Over two
   * lines.
   */
  readonly round: number;
}
const p = {
  // A line comment,
  // and its second line.
  gap: 2,
  width: 1,
};`);
    assert.equal(docs.get('width'), 'The deck: its width and depth.');
    assert.equal(docs.get('depth'), 'The deck: its width and depth.');
    assert.equal(docs.has('height'), false);
    assert.equal(docs.get('round'), 'Over two lines.');
    assert.equal(docs.get('gap'), 'A line comment, and its second line.');
  });

  test("each frame parameter has its own comment, not the one before it's", () => {
    const docs = parseDocs(source('battery-box'));
    assert.notEqual(docs.get('plateCornerRadius'), docs.get('plateThickness'));
  });
});

describe('the link', () => {
  // The taller box takes a longer bolt down from its top plate, and the thicker plates longer ones through them into the BMS's and the SB175's nuts.
  const changes: Changes = { plateThickness: 18, grooveLeft: false, bmsColumnBoltLength: 170, stackLenMax: 295.5, epRibCountV: 5, bmsBoltLength: 16, bmsBayHeight: 70.5, sb175BoltLength: 45 };

  test('round-trips every kind of field', () => {
    assert.deepEqual(decode(`#${encode(changes)}`), changes);
  });

  test('keeps the form order', () => {
    assert.equal(encode(changes), 'plateThickness=18&grooveLeft=false&bmsColumnBoltLength=170&stackLenMax=295.5&epRibCountV=5&bmsBoltLength=16&bmsBayHeight=70.5&sb175BoltLength=45');
  });

  test('drops unknown names, values a field does not take, and values as built', () => {
    assert.deepEqual(decode('#nope=1&bmsWidth=wide&grooveLeft=maybe&boxWidth=300&postSize=25&joinerLength=18'), {
      joinerLength: 18,
    });
  });

  test('a value back to the battery as built is dropped', () => {
    assert.deepEqual(withValue({ bmsBayHeight: 50 }, 'bmsBayHeight', defaults.bmsBayHeight), {});
  });

  test("splits into design()'s overrides and the frame's, which build that battery", () => {
    const { overrides, frame } = split(changes);
    assert.deepEqual(Object.keys(frame).sort(), ['grooveLeft', 'plateThickness']);
    assert.deepEqual(Object.keys(overrides).sort(), ['bmsBayHeight', 'bmsBoltLength', 'bmsColumnBoltLength', 'epRibCountV', 'sb175BoltLength', 'stackLenMax']);
    const box = design(overrides, frame);
    assert.equal(box.frame.params.plateThickness, 18);
    assert.equal(box.frame.params.grooveLeft, false);
    assert.equal(box.params.epRibCountV, 5);
    assert.equal(box.params.stackLenMax, 295.5);
    assert.equal(box.bayHeights[1], 70.5);
    assert.equal(box.params.bmsColumnBoltLength, 170);
  });
});
