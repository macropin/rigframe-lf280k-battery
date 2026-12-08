/**
 * The battery, assembled: the bottom plate, the pack seated in its pocket, the pack bay's
 * posts, the middle plate with the BMS on it, the heavy cables on their routes, the BMS bay's
 * posts, and the top plate with the SB175 hung under it, the columns bolted through them. The
 * panels are left out, so the frame shows; their grooves are cut. Not a printed part. See
 * ../src/battery-box.ts.
 */
import { asCompound, batteryBox } from '../src/battery-box.js';

const { boxWidth, boxDepth } = batteryBox.frame.params;

export const expected = {
  bounds: { xMin: 0, xMax: boxWidth, yMin: Math.min(0, batteryBox.sb175Rect[1]), yMax: boxDepth, zMin: 0, zMax: batteryBox.boxHeight },
  tolerancePct: 0.01,
};

export const parts = () => batteryBox.assembly();

export default () => asCompound(batteryBox.assembly());
