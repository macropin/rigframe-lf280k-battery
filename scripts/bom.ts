/**
 * Prints the battery's bill of materials: every printed part, the pack's hardware and
 * the frame's, counted from the layout, each length worked out from the geometry. See
 * `bom()` in ../src/battery-box.ts.
 *
 *   make bom
 */
import { batteryBox } from '../src/battery-box.js';

const rows = batteryBox.bom();
const width = Math.max(...rows.map((row) => row.part.length));
for (const row of rows) console.log(`${String(row.qty).padStart(3)}  ${row.part.padEnd(width)}  ${row.note}`);
