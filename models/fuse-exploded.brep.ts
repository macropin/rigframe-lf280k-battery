/**
 * The fuse on the pack's positive, pulled apart as it comes off: the top of the first cell; the
 * holder; the copper spacer, which goes on the terminal's pole, and the bolt up through the holder;
 * the fuse; the SB175's + cable, its lug over the bolt; the nut on the terminal's stud and the
 * bolt's; and the lid. Not a printed part. See ../src/fuse.ts.
 */
import { asCompound, batteryBox } from '../src/battery-box.js';

const { params: g, fuseAt, fuseLayout: L, fuseRoom: r, packAt, pack: d } = batteryBox;
const gap = 20;
/** How much of the cell, down from its top. */
const depth = 30;
const cellTop = fuseAt[2] - r.terminalH;

export const expected = {
  bounds: {
    xMin: packAt[0] + d.epMargin,
    xMax: packAt[0] + d.epMargin + g.cellWidth,
    yMin: fuseAt[1] - g.cellThickness / 2,
    yMax: fuseAt[1] + g.cellThickness / 2,
    zMin: cellTop - depth,
    zMax: fuseAt[2] + L.top + 6 * gap,
  },
  tolerancePct: 0.01,
};

/** From over the side the end plate is on. */
export const view = [-0.45, -1.3, 1];

export const parts = () => batteryBox.fuseExploded(gap, depth);

export default () => asCompound(batteryBox.fuseExploded(gap, depth));
