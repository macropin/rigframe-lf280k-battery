/**
 * The wall panel across the pack bay's end under the SB175, as it prints: laid on its outer face,
 * its lips up, the rating plate's pocket in that face, the panel's first layers. Print it with
 * pack-rating-lettering, which fills the pocket, in a second colour. Drawn as it stands in the
 * box, seen from the front, so its lettering reads. See ../src/battery-box.ts and
 * ../src/lettering.ts.
 */
import '../src/fonts-node.js';

import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const [run, height, thick] = batteryBox.printedPanelSize(0, true, true);

export const expected = {
  bounds: { xMin: 0, xMax: run, yMin: 0, yMax: height, zMin: 0, zMax: thick },
  volume: volumes(batteryBox).packRatingPanel,
  tolerancePct: 0.01,
};

/** The panel and its lettering in their place in the box. */
export const parts = () => {
  const [lettering] = batteryBox.panelLettering(0);
  return [batteryBox.panels(0).find((part) => `${part.name}-lettering` === lettering!.name)!, lettering!];
};
// Near straight on, so its lines read level.
export const view = [0.12, -1.3, 0.12];

export default () => batteryBox.packRatingPanel();
