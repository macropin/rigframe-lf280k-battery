/**
 * The printed parts and the views the viewer shows (src/parts.ts): each printed part, with
 * either end plates and the joiners' covers, is its model's, counted as the bill of materials
 * counts it; each view places what it should; and a part exports as the viewer downloads it.
 */
import './kernel.js';

import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, test } from 'node:test';

import { exportSTEP, exportSTL, getBounds, unwrap, type Shape3D } from 'brepjs';

import { batteryBox, design } from '../src/battery-box.js';
import { bed, printables, viewNames, viewParts, viewSpread, type View } from '../src/parts.js';
import { shared, vol } from './metrics.js';

const EMPTY = 1e-6;
const parts = printables(batteryBox);
/** With aluminium end plates, the printed parts they take. */
const aluminium = design({ epAluminium: true });
/** With joiners narrower than their channel, their covers. */
const covered = design({ joinerCover: true });
const every = [...parts, ...[aluminium, covered].flatMap((box) => printables(box).filter((part) => !parts.some((p) => p.name === part.name)))];
const VIEWS = ['pack', 'pack-aluminium', 'pack-exploded', 'assembled', 'exploded', 'fuse-exploded'];
/** Not printed: the BMS, bought in and modelled to place, and the aluminium end plates, cut or machined. */
const NOT_PRINTED = ['bms', 'aluminium-end-plate', 'machined-end-plate'];
const models = readdirSync(new URL('../models/', import.meta.url))
  .filter((f) => f.endsWith('.brep.ts'))
  .map((f) => f.slice(0, -'.brep.ts'.length));

const model = async (name: string): Promise<{ default: () => Shape3D }> => import(`../models/${name}.brep.ts`);
const names = (view: View) => viewParts(batteryBox, view).map((p) => p.name);

describe('the printed parts', () => {
  test('are the models, with either end plates and the joiners’ covers, less the views and what is not printed', () => {
    assert.deepEqual(every.map((p) => p.name).sort(), models.filter((m) => !VIEWS.includes(m) && !NOT_PRINTED.includes(m)).sort());
  });

  test('take the printed end plates, or the aluminium ones’ caps', () => {
    assert.ok(parts.some((p) => p.name === 'end-plate') && !parts.some((p) => p.name === 'end-plate-cap'));
    const capped = printables(aluminium).map((p) => p.name);
    assert.ok(capped.includes('end-plate-cap') && !capped.includes('end-plate'));
  });

  test('take a cover a joiner only where the joiners are narrower than their channel', () => {
    assert.ok(!parts.some((p) => p.name === 'joiner-cover'));
    assert.equal(printables(covered).find((p) => p.name === 'joiner-cover')?.count, covered.columns.length);
  });

  test('each is its model, as it prints', async () => {
    for (const part of every) {
      const own = vol(part.shape());
      const exported = vol((await model(part.name)).default());
      assert.ok(Math.abs(own - exported) <= 1e-9 * exported, `${part.name}: ${own} mm³ against its model's ${exported}`);
    }
  });

  test('count what the bill of materials does, and every one is printed', () => {
    for (const box of [batteryBox, aluminium, covered]) {
      const printed = printables(box);
      for (const part of printed) assert.ok(part.count > 0, `${part.name} is not in the bill of materials`);
      for (const row of box.bom()) {
        const part = printed.find((p) => p.name === row.part);
        if (!part) continue; // hardware, or a part bought in
        assert.equal(part.count, row.qty, row.part);
      }
    }
  });

  test('lie flat on the bed, at the origin', () => {
    for (const part of every) {
      const b = getBounds(part.shape());
      assert.ok(Math.abs(b.zMin) < 1e-6, `${part.name} starts at z ${b.zMin}`);
      assert.ok(b.xMin > -1e-6 && b.yMin > -1e-6, `${part.name} runs below the origin`);
    }
  });

  test('fit the bed, turned on it if they must be', () => {
    for (const part of every) {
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

  test('the enclosed box adds every wall panel of both bays, their lettering, and the Bluetooth adapter and its cap, clear of what it holds', () => {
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
        ['bt-cap', 'panel'],
      ],
    );
    const held = enclosed.filter((p) => p.kind === 'cell' || p.kind === 'device');
    for (const part of [...panels, ...lettering]) for (const into of held) assert.ok(shared(part.shape, into.shape) < EMPTY, `${part.name} into ${into.name}`);
  });

  test('explode as the models spread them: the pack along its length, its rods’ hardware out off its end plates, its busbars and pads up a gap, the box up a level a gap', () => {
    const spread = (view: View) => {
      const by = viewSpread(batteryBox, view);
      return new Map(viewParts(batteryBox, view).map((p, i) => [p.name, by[i]!]));
    };
    const pack = spread('pack');
    assert.deepEqual(pack.get('end-plate-0'), [0, 0, 0]);
    assert.deepEqual(pack.get('cell-0'), [0, 1, 0]);
    assert.deepEqual(pack.get('end-plate-1'), [0, 2, 0]);
    // Each cassette, separator and rod with the stack; each busbar and each pad a gap up off what
    // it lies on, the busbars' nuts two.
    for (const name of ['cassette-0', 'separator-0', 'shim-0', 'rod-0', 'pad-0-0']) assert.deepEqual(pack.get(name)?.slice(0, 2), [0, 1], name);
    assert.deepEqual(pack.get('busbar-0'), [0, 1, 1]);
    assert.deepEqual(pack.get('busbar-nut-0-0'), [0, 1, 2]);
    assert.deepEqual(pack.get('pad-0-0'), [0, 1, 1]);
    assert.deepEqual(pack.get('end-pad-0'), [0, 0, 1]);
    assert.deepEqual(pack.get('end-pad-1'), [0, 2, 1]);
    // Each washer a gap off its plate, its disc springs two, its nut three.
    assert.deepEqual(pack.get('washer-0-0'), [0, -1, 0]);
    assert.deepEqual(pack.get('disc-0-0-0'), [0, -2, 0]);
    assert.deepEqual(pack.get('nut-0-0'), [0, -3, 0]);
    assert.deepEqual(pack.get('washer-1-0'), [0, 3, 0]);
    assert.deepEqual(pack.get('disc-1-0-0'), [0, 4, 0]);
    assert.deepEqual(pack.get('nut-1-0'), [0, 5, 0]);
    const box = spread('box');
    assert.deepEqual(box.get('bottom-plate'), [0, 0, 0]);
    assert.deepEqual(box.get('middle-plate'), [0, 0, 2]);
    assert.deepEqual(box.get('top-plate'), [0, 0, 4]);
    // Each column bolt home in its plate; the joiner, as built, in the pack bay's posts.
    assert.deepEqual(box.get('column-bolt-0'), [0, 0, 0]);
    assert.deepEqual(box.get('joiner-0'), [0, 0, 1]);
    assert.deepEqual(box.get('bms-column-bolt-0'), [0, 0, 4]);
    // The pack stays in its pocket, the fuse in its holder on it; the BMS and the SB175 ride with
    // their plates, and what is under the middle plate and comes off with it.
    const fitted = spread('fitted');
    assert.deepEqual(fitted.get('cell-0'), [0, 0, 0]);
    for (const name of ['fuse-holder', 'fuse-spacer', 'fuse-bolt', 'fuse', 'terminal-nut-1']) assert.deepEqual(fitted.get(name), [0, 0, 0], name);
    for (const name of ['bms', 'bms-bolt-0', 'bms-nut-0', 'sb175-plus', 'fuse-nut', 'fuse-lid', 'terminal-nut-0']) assert.deepEqual(fitted.get(name), [0, 0, 2], name);
    for (const name of ['sb175', 'sb175-bolt-0', 'sb175-washer-0', 'sb175-nut-0']) assert.deepEqual(fitted.get(name), [0, 0, 4], name);
    // Each panel rises with its bay and slides out along its wall's normal.
    const enclosed = spread('enclosed');
    for (const [name, [x, y, z]] of enclosed) {
      if (!name.startsWith('panel-')) continue;
      assert.equal(Math.abs(x) + Math.abs(y), 1, name);
      assert.equal(z, name.startsWith('panel-0-') ? 1 : 3, name);
    }
    // The Bluetooth adapter rides in its cup on the BMS bay's far end panel; its cap is left a gap back, out of the cup.
    assert.deepEqual(enclosed.get('bt-adapter'), [0, 1, 3]);
    assert.deepEqual(enclosed.get('bt-cap'), [0, 0, 3]);
  });
});
