// Messages between the page and the geometry worker.

import type { BatteryBoxBomRow } from '../../src/battery-box.js';
import type { PartKind, View } from '../../src/parts.js';
import type { Changes } from './params.js';

/** Build the battery: check it, then the view's preview, then its printed parts. */
export interface BuildRequest {
  type: 'build';
  id: number;
  changes: Changes;
  view: View;
}

/** One printed part of the battery, as an STL or STEP file. */
export interface ExportRequest {
  type: 'export';
  id: number;
  changes: Changes;
  part: string;
  format: 'stl' | 'step';
}

export type Request = BuildRequest | ExportRequest;

/** A part placed in the view, tessellated as scripts/render.mjs does: what the preview draws. */
export interface PartMesh {
  /** Its place in the view: `top-plate`, `post-0-3`, `cell-2`. */
  name: string;
  kind: PartKind;
  colour: string;
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  /** The edges, as pairs of points. */
  lines: Float32Array;
  /** How far it moves in the exploded view for each millimetre of gap, X, Y and Z. */
  spread: [number, number, number];
}

/** A distinct printed part: what the parts list shows. */
export interface PrintableInfo {
  name: string;
  kind: PartKind;
  colour: string;
  /** How many the battery takes. */
  count: number;
  /** Its bounds as it prints, X × Y × Z. */
  size: [number, number, number];
  /** The view's parts it is printed for, by `PartMesh.name`. */
  placed: string[];
}

export type WorkerMessage =
  /** Kernel download progress, in bytes of the uncompressed file. */
  | { type: 'loading'; loaded: number; total: number }
  | { type: 'ready'; ms: number }
  /** The kernel can't load or run here. */
  | { type: 'unavailable'; message: string }
  /** The parameters fail a check: a `DesignError`, before anything is built. */
  | { type: 'invalid'; id: number; message: string }
  /** The parameters pass: the bill of materials, which needs no kernel. */
  | { type: 'design'; id: number; bom: BatteryBoxBomRow[] }
  | { type: 'view'; id: number; view: View; parts: PartMesh[]; size: [number, number, number]; ms: number }
  | { type: 'parts'; id: number; parts: PrintableInfo[]; ms: number }
  /** The kernel couldn't build the battery. */
  | { type: 'failed'; id: number; message: string }
  | { type: 'exported'; id: number; file: ArrayBuffer }
  | { type: 'export-failed'; id: number; message: string };
