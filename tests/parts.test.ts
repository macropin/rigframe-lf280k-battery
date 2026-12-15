/**
 * The printed parts and the views the viewer shows (src/parts.ts): each printed part is
 * its model's, counted as the bill of materials counts it; each view places what it
 * should; and a part exports as the viewer downloads it.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, test } from 'node:test';

import { exportSTEP, exportSTL, getBounds, unwrap, type Shape3D } from 'brepjs';

import { batteryBox } from '../src/battery-box.js';
import { bed, printables, viewNames, viewParts, viewSpread, type View } from '../src/parts.js';
import { shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const parts = printables(batteryBox);
const VIEWS = ['pack', 'pack-exploded', 'assembled', 'exploded'];
/** Bought in, modelled to place: the BMS. */
const BOUGHT_IN = ['bms'];
const models = readdirSync(new URL('../models/', import.meta.url))
  .filter((f) => f.endsWith('.brep.ts'))
  .map((f) => f.slice(0, -'.brep.ts'.length));

const model = async (name: string): Promise<{ default: () => Shape3D }> => import(`../models/${name}.brep.ts`);
const names = (view: View) => viewParts(batteryBox, view).map((p) => p.name);

describe('the printed parts', () => {
  test('are the models, less the views and what is bought in', () => {
    assert.deepEqual(parts.map((p) => p.name).sort(), models.filter((m) => !VIEWS.includes(m) && !BOUGHT_IN.includes(m)).sort());
  });

  test('each is its model, as it prints', async () => {
    for (const part of parts) {
      const own = vol(part.shape());
      const exported = vol((await model(part.name)).default());
      assert.ok(Math.abs(own - exported) <= 1e-9 * exported, `${part.name}: ${own} mm³ against its model's ${exported}`);
    }
  });

  test('count what the bill of materials does, and every one is printed', () => {
    for (const part of parts) assert.ok(part.count > 0, `${part.name} is not in the bill of materials`);
    for (const row of batteryBox.bom()) {
      const printed = parts.filter((p) => p.name === row.part);
      if (printed.length === 0) continue; // hardware, or a part bought in
      assert.equal(printed[0]!.count, row.qty, row.part);
    }
  });

  test('lie flat on the bed, at the origin', () => {
    for (const part of parts) {
      const b = getBounds(part.shape());
      assert.ok(Math.abs(b.zMin) < 1e-6, `${part.name} starts at z ${b.zMin}`);
      assert.ok(b.xMin > -1e-6 && b.yMin > -1e-6, `${part.name} runs below the origin`);
    }
  });

  test('fit the bed, turned on it if they must be', () => {
    for (const part of parts) {
      const b = getBounds(part.shape());
      const [x, y, z] = [b.xMax - b.xMin, b.yMax - b.yMin, b.zMax - b.zMin];
      const flat = (x <= bed[0] && y <= bed[1]) || (y <= bed[0] && x <= bed[1]);
      assert.ok(flat && z <= bed[2], `${part.name}, ${x} × ${y} × ${z} mm, does not fit the ${bed.join(' × ')} mm bed`);
    }
  });

  test('a part exports as STL and as STEP', async () => {
    const post = parts.find((p) => p.name === 'bms-mid-post')!.shape();
    assert.ok((await unwrap(exportSTL(post, { binary: true })).arrayBuffer()).byteLength > 1000);
    assert.match(await unwrap(exportSTEP(post)).text(), /^ISO-10303-21;/);
  });
});

describe('the views', () => {
  test('name each part they place once', () => {
    for (const view of Object.keys(viewNames) as View[]) {
      const list = names(view);
      assert.equal(new Set(list).size, list.length, view);
    }
  });

  test('the pack and the fitted box are the models of them', () => {
    assert.deepEqual(names('pack'), batteryBox.packParts().map((p) => p.name));
    assert.deepEqual(names('fitted'), batteryBox.assembly().map((p) => p.name));
  });

  test('the box is the frame: three plates, both bays’ posts and the column hardware', () => {
    const box = viewParts(batteryBox, 'box');
    assert.deepEqual(
      box.filter((p) => p.kind === 'plate').map((p) => p.name),
      ['bottom-plate', 'middle-plate', 'top-plate'],
    );
    assert.equal(box.filter((p) => p.kind === 'post').length, 2 * batteryBox.frame.placements.length);
    assert.deepEqual(
      box.filter((p) => p.kind === 'fastener').map((p) => p.name),
      batteryBox.columnHardware().map((p) => p.name),
    );
    assert.equal(box.length, 3 + 2 * batteryBox.frame.placements.length + batteryBox.columnHardware().length);
  });

  test('the enclosed box adds every wall panel of both bays, their lettering, and the Bluetooth adapter and its cover, clear of what it holds', () => {
    const fitted = names('fitted');
    const enclosed = viewParts(batteryBox, 'enclosed');
    assert.deepEqual(enclosed.slice(0, fitted.length).map((p) => p.name), fitted);
    const added = enclosed.slice(fitted.length);
    const panels = added.slice(0, 2 * batteryBox.frame.wallRects.length);
    assert.ok(panels.every((p) => p.kind === 'panel'));
    const lettering = added.slice(panels.length, panels.length + 2);
    // Each in its own panel: the pack bay's at the SB175's end, and the SB175's.
    for (const part of lettering) {
      assert.equal(part.kind, 'lettering');
      assert.ok(panels.some((panel) => `${panel.name}-lettering` === part.name), `${part.name} has its panel`);
    }
    assert.deepEqual(
      added.slice(panels.length + lettering.length).map((p) => [p.name, p.kind]),
      [
        ['bt-adapter', 'device'],
        ['bt-cover', 'panel'],
      ],
    );
    const held = enclosed.filter((p) => p.kind === 'cell' || p.kind === 'device');
    for (const part of [...panels, ...lettering]) for (const into of held) assert.ok(shared(part.shape, into.shape) < EMPTY, `${part.name} into ${into.name}`);
  });

  test('explode as the models spread them: the pack along its length, its rails out a gap and its busbars up one, the box up a level a gap', () => {
    const spread = (view: View) => {
      const by = viewSpread(batteryBox, view);
      return new Map(viewParts(batteryBox, view).map((p, i) => [p.name, by[i]!]));
    };
    const pack = spread('pack');
    assert.deepEqual(pack.get('end-plate-0'), [0, 0, 0]);
    assert.deepEqual(pack.get('cell-0'), [0, 1, 0]);
    assert.deepEqual(pack.get('end-plate-1'), [0, 2, 0]);
    // Each rail with the stack, and a gap out across the pack off its rod; each busbar a gap up off
    // its terminals, its bolts' heads two.
    for (const which of ['top', 'middle', 'bottom']) {
      assert.deepEqual(pack.get(`${which}-rail-0`), [-1, 1, 0]);
      assert.deepEqual(pack.get(`${which}-rail-1`), [1, 1, 0]);
    }
    assert.deepEqual(pack.get('busbar-0'), [0, 1, 1]);
    assert.deepEqual(pack.get('busbar-bolt-0-0'), [0, 1, 2]);
    // Each washer a gap off its plate, each nut two.
    assert.deepEqual(pack.get('washer-0-0'), [0, -1, 0]);
    assert.deepEqual(pack.get('nut-0-0'), [0, -2, 0]);
    assert.deepEqual(pack.get('washer-1-0'), [0, 3, 0]);
    assert.deepEqual(pack.get('nut-1-0'), [0, 4, 0]);
    const box = spread('box');
    assert.deepEqual(box.get('bottom-plate'), [0, 0, 0]);
    assert.deepEqual(box.get('middle-plate'), [0, 0, 2]);
    assert.deepEqual(box.get('top-plate'), [0, 0, 4]);
    // Each column bolt home in its plate; the joiner, as built, in the pack bay's posts.
    assert.deepEqual(box.get('column-bolt-0'), [0, 0, 0]);
    assert.deepEqual(box.get('joiner-0'), [0, 0, 1]);
    assert.deepEqual(box.get('bms-column-bolt-0'), [0, 0, 4]);
    // The pack stays in its pocket; the BMS and the SB175 ride with their plates.
    const fitted = spread('fitted');
    assert.deepEqual(fitted.get('cell-0'), [0, 0, 0]);
    assert.deepEqual(fitted.get('bms'), [0, 0, 2]);
    assert.deepEqual(fitted.get('sb175'), [0, 0, 4]);
    // Each panel rises with its bay and slides out along its wall's normal.
    const enclosed = spread('enclosed');
    for (const [name, [x, y, z]] of enclosed) {
      if (!name.startsWith('panel-')) continue;
      assert.equal(Math.abs(x) + Math.abs(y), 1, name);
      assert.equal(z, name.startsWith('panel-0-') ? 1 : 3, name);
    }
    // The Bluetooth adapter rides in its pocket in the BMS bay's far end panel; its cover a gap further out.
    assert.deepEqual(enclosed.get('bt-adapter'), [0, 1, 3]);
    assert.deepEqual(enclosed.get('bt-cover'), [0, 2, 3]);
  });
});
