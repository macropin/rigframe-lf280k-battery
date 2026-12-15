/**
 * The battery blown apart up its stack: the bottom plate with the pack seated in it, the
 * pack bay's posts, the middle plate with the BMS and the heavy cables, the BMS bay's posts,
 * the top plate with the SB175 hung under it, each a gap above the last. Each column's bolts
 * ride home in their plates, and its joiner with what it lands in. Each bay's panels ride with
 * its posts, slid out along their walls' normals so they float clear of the frame; the Bluetooth
 * adapter rides in its cup on the far end panel, its cap left a gap back. Not a printed part. See
 * ../src/battery-box.ts.
 */
import '../src/fonts-node.js';

import { asCompound, batteryBox } from '../src/battery-box.js';

const { frame } = batteryBox;
const p = frame.params;
const gap = p.explodeGap;
/** How far each panel is slid out from its groove. */
export const panelOut = 70;
// A panel's outer face sits panelCover + its clearance in from the edge, before it is slid out.
const out = panelOut - p.panelCover - p.panelGrooveClearance;

export const expected = {
  bounds: {
    xMin: -out,
    xMax: p.boxWidth + out,
    yMin: Math.min(-out, batteryBox.sb175Rect[1]),
    yMax: p.boxDepth + out,
    zMin: 0,
    zMax: batteryBox.boxHeight + 4 * gap,
  },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.assembly(gap, panelOut);

export default () => asCompound(batteryBox.assembly(gap, panelOut));
