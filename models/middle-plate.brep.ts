/**
 * The middle plate, as it prints, turned over from how it sits: the frame's middle plate (grooved
 * on both faces), a hex hole at every column for its joiner to pass, the pack bay posts' rebates and
 * the pack pocket in its underside, up here (a slot for each end plate's top band, room for an
 * aluminium one's cap, and the channel between for the cassettes), the BMS's four mounting holes, a
 * hex pocket under each for its nut, and its cable holes through into the pack bay: the B+ hole, the
 * B-'s slot and the balance hole. The BMS bay's posts stand on its other face, not rebated, as it
 * prints on the bed. Print it as modelled, pocket up. See ../src/battery-box.ts.
 */
import { batteryBox } from '../src/battery-box.js';
import { volumes } from '../src/volumes.js';

const { boxWidth, boxDepth, plateThickness } = batteryBox.frame.params;

export const expected = {
  bounds: { xMin: 0, xMax: boxWidth, yMin: 0, yMax: boxDepth, zMin: 0, zMax: plateThickness },
  volume: volumes(batteryBox).middlePlate,
  tolerancePct: 0.01,
};

export const parts = () => [{ name: 'middle-plate', kind: 'plate' as const, shape: batteryBox.middlePlate() }];

export default () => batteryBox.middlePlate();
