/**
 * The wall panel across the BMS bay's end at the BMS's connector end, as it prints: the BMS bay's
 * end panel, notched in its top edge for the SB175's nose to pass out through. Laid on its outer
 * face, its lips up, the pocket for the SB175's marks in that face, the panel's first layers.
 * Print it with bms-sb175-lettering, which fills the pocket, in a second colour. Drawn as it
 * stands in the box, seen from the front, so its marks read. See ../src/battery-box.ts.
 */
import '../src/fonts-node.js';

import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(1, true, true);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).bmsSb175Panel,
  tolerancePct: 0.01,
};

/** The panel and its marks in their place in the box. */
export const parts = () => {
  const [lettering] = batteryBox.panelLettering(1);
  return [batteryBox.panels(1).find((part) => `${part.name}-lettering` === lettering!.name)!, lettering!];
};
// Near straight on, so its lines read level.
export const view = [0.12, -1.3, 0.12];

export default () => batteryBox.bmsSb175Panel();
