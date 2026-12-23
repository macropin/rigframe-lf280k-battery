/**
 * The battery's printed parts, each once with how many it takes, and the views it is
 * shown in: what the viewer in web/ lists, draws and downloads. Each printed part is
 * built as its model in models/ exports it, and named after that model. A panel's lettering is a
 * part of its own, in the panel's frame as the panel prints, so the two load as one object.
 *
 * Nothing is built until a shape is asked for.
 */
import { getBounds, type Shape3D } from 'brepjs';

import type { BatteryBox, BatteryBoxPart } from './battery-box.js';

export type PartKind = BatteryBoxPart['kind'];

/** The print bed every part is sized to fit, across, front to back and up: the Bambu Lab H2S's build volume. */
export const bed = [340, 320, 340] as const;

/** A distinct printed part, as it prints. */
export interface Printable {
  /** Its model: models/<name>.brep.ts. */
  readonly name: string;
  readonly kind: PartKind;
  /** How many the battery takes, from the bill of materials. */
  readonly count: number;
  readonly shape: () => Shape3D;
}

/**
 * Every printed part the battery takes, in the bill of materials' order: with aluminium end plates
 * (`epAluminium`), their caps in place of the printed end plates; with joiners narrower than their
 * channel (`joinerCover`), a cover for each.
 */
export function printables(box: BatteryBox): Printable[] {
  const rows = box.bom();
  const qty = (part: string) => rows.find((row) => row.part === part)?.qty ?? 0;
  const part = (name: string, kind: PartKind, shape: () => Shape3D): Printable => ({ name, kind, count: qty(name), shape });
  return [
    part('end-plate', 'plate', box.endPlate),
    part('end-plate-cap', 'plate', box.endPlateCap),
    part('cassette', 'plate', box.cassette),
    part('bottom-plate', 'plate', box.bottomPlate),
    part('middle-plate', 'plate', box.middlePlate),
    part('top-plate', 'plate', box.topPlate),
    part('post', 'post', box.post),
    part('mid-post', 'post', box.midPost),
    part('bms-post', 'post', box.bmsPost),
    part('bms-mid-post', 'post', box.bmsMidPost),
    part('joiner-cover', 'panel', box.joinerCover),
    part('pack-end-panel', 'panel', box.packEndPanel),
    part('pack-rating-panel', 'panel', box.packRatingPanel),
    part('pack-rating-lettering', 'lettering', box.packRatingLettering),
    part('pack-side-panel', 'panel', box.packSidePanel),
    part('bms-end-panel', 'panel', box.bmsEndPanel),
    part('bms-sb175-panel', 'panel', box.bmsSb175Panel),
    part('bms-sb175-lettering', 'lettering', box.bmsSb175Lettering),
    part('bms-side-panel', 'panel', box.bmsSidePanel),
    part('bt-cap', 'panel', box.btCap),
    part('fuse-holder', 'panel', box.fuseHolder),
    part('fuse-lid', 'panel', box.fuseLid),
  ].filter((p) => p.count > 0);
}

export type View = 'pack' | 'box' | 'fitted' | 'enclosed';

export const viewNames: Readonly<Record<View, string>> = {
  pack: 'Pack',
  box: 'Box',
  fitted: 'Fitted',
  enclosed: 'Enclosed',
};

/**
 * The parts a view shows, in place, spread `gap` apart: the pack on its own, its end plates,
 * cassettes and cells spread along the stack (as models/pack.brep.ts and pack-exploded.brep.ts);
 * the box's frame, its plates and posts with the column hardware; that with the pack seated,
 * the BMS and the SB175 (as models/assembled.brep.ts); and that with every wall panel in its
 * groove, the panels slid out by the gap as well (as models/exploded.brep.ts slides them).
 */
export function viewParts(box: BatteryBox, view: View, gap = 0): BatteryBoxPart[] {
  switch (view) {
    case 'pack':
      return box.packParts(gap);
    case 'box':
      return [...box.frameAssembly(gap), ...box.columnHardware(gap)];
    case 'fitted':
      return box.assembly(gap);
    case 'enclosed':
      return box.assembly(gap, gap);
  }
}

/**
 * How far each of a view's parts moves for each millimetre of gap, as `viewParts` spreads
 * them: what the viewer moves them by, without a rebuild, to explode the view.
 */
export function viewSpread(box: BatteryBox, view: View): [number, number, number][] {
  const centre = (shape: Shape3D) => {
    const b = getBounds(shape);
    return [(b.xMin + b.xMax) / 2, (b.yMin + b.yMax) / 2, (b.zMin + b.zMax) / 2];
  };
  const together = viewParts(box, view, 0).map((part) => centre(part.shape));
  return viewParts(box, view, 1).map((part, i) => {
    const [x, y, z] = centre(part.shape).map((v, k) => Math.round((v - together[i]![k]!) * 1e6) / 1e6);
    return [x!, y!, z!];
  });
}
