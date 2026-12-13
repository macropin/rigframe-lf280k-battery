/**
 * The SB175's marks, set in D-DIN, as they print: + and – either side of its nose, and the
 * output's rating under it, in their pocket in bms-sb175-panel's outer face as that panel prints.
 * Load the two as one object of two parts and print this in a second colour. Drawn as it stands
 * in the box, seen from the front, so it reads. See ../src/lettering.ts.
 */
import '../src/fonts-node.js';

import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height] = batteryBox.printedPanelSize(1, true, true);
// As it prints, the panel's corner at the origin: across it as it reads, down it from its top.
const ink = batteryBox.lettering('sb175').ink;

export const expected = {
  bounds: { xMin: run / 2 + ink[0], xMax: run / 2 + ink[2], yMin: height / 2 - ink[3], yMax: height / 2 - ink[1], zMin: 0, zMax: batteryBox.params.letteringDepth },
  volume: volumes(batteryBox).bmsSb175Lettering,
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.panelLettering(1);
// Near straight on, so its lines read level.
export const view = [0.12, -1.3, 0.12];

export default () => batteryBox.bmsSb175Lettering();
