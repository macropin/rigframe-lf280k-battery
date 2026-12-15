// The geometry worker. Loads the OpenCascade kernel and registers it with brepjs
// (Rigframe never does), then builds the battery the page asks for, off the page's
// main thread.
//
// A build reports in stages: whether the parameters pass the battery's checks, with
// the bill of materials (neither needs the kernel, so they come at once, even while
// it loads); then the view, tessellated for the preview; then the printed parts. A
// newer build drops an older one between stages. The box last built is kept with
// what has been made of it, so a change of view or a download builds only what it
// hasn't yet.

import {
  exportSTEP,
  exportSTL,
  getBounds,
  measureArea,
  measureVolume,
  mesh,
  meshEdges,
  OcctWasmAdapter,
  registerKernel,
  toBufferGeometryData,
  unwrap,
  type Shape3D,
} from 'brepjs';
import { OcctKernel } from 'occt-wasm';
import createOcct from 'occt-wasm/dist/occt-wasm.js';
import kernelUrl from 'occt-wasm/dist/occt-wasm.wasm?url';
import boldUrl from '../../fonts/D-DIN-Bold.ttf?url';
import condensedUrl from '../../fonts/D-DINCondensed-Bold.ttf?url';
import { DesignError } from 'rigframe';

import { design, type BatteryBox, type BatteryBoxPart } from '../../src/battery-box.js';
import { fonts, type Face } from '../../src/fonts.js';
import { printables, viewParts, viewSpread, type PartKind, type Printable, type View } from '../../src/parts.js';
import { registerFont } from '../../src/typeset.js';
import { encode, split, type Changes } from './params.js';
import type { PartMesh, PrintableInfo, Request, WorkerMessage } from './protocol.js';

/** Each kind's colour, as the README previews draw it (scripts/render.mjs). */
const COLOURS: Readonly<Record<PartKind, string>> = {
  plate: '#d6d6d6',
  post: '#4682b4',
  panel: '#deb887',
  lettering: '#2b2b2b',
  cell: '#9acd32',
  separator: '#ffd700',
  rod: '#696969',
  fastener: '#a0a5ad',
  busbar: '#c87533',
  aluminium: '#b9c4cf',
  pad: '#333333',
  device: '#b22222',
  cable: '#3a3a3a',
};

function send(message: WorkerMessage, transfer: Transferable[] = []): void {
  postMessage(message, { transfer });
}

const kernelReady: Promise<boolean> = loadKernel().then(
  (ms) => {
    send({ type: 'ready', ms });
    return true;
  },
  (error: unknown) => {
    send({ type: 'unavailable', message: `The geometry kernel didn't start in this browser: ${describe(error)}` });
    return false;
  },
);

async function loadKernel(): Promise<number> {
  const started = performance.now();
  const wasm = await fetchKernel();
  // The kernel's own chatter (the STEP writer's transfer statistics) is dropped, as
  // scripts/kernel.mjs drops it; what it writes to stderr is kept, as a warning.
  const createModule = (options: Record<string, unknown>) =>
    createOcct({ ...options, print: () => {}, printErr: (line: string) => console.warn(line) });
  const kernel = await OcctKernel.init({ createModule, wasm });
  registerKernel('occt-wasm', OcctWasmAdapter.fromKernel(kernel));
  await loadFonts();
  return performance.now() - started;
}

/** The lettering's fonts, from fonts/ (src/fonts.ts), registered as the Node entries register them (src/fonts-node.ts). */
const FONT_URLS: Readonly<Record<Face, string>> = { bold: boldUrl, condensed: condensedUrl };

async function loadFonts(): Promise<void> {
  await Promise.all(
    fonts.map(async (info) => {
      const response = await fetch(FONT_URLS[info.face]);
      if (!response.ok) throw new Error(`${info.label} didn't load (${response.status})`);
      await registerFont(info.face, await response.arrayBuffer());
    }),
  );
}

// ---------------------------------------------------------------------------
// The kernel download
// ---------------------------------------------------------------------------

/** Cache Storage holds the kernel across visits; its URL carries a content hash. */
const CACHE = 'occt-wasm';

async function openCache(): Promise<Cache | undefined> {
  try {
    return await caches.open(CACHE);
  } catch {
    return undefined; // no Cache Storage here: an insecure origin, or storage blocked
  }
}

async function fetchKernel(): Promise<ArrayBuffer> {
  const url = new URL(kernelUrl, location.href).href;
  const cache = await openCache();
  try {
    const hit = await cache?.match(url);
    if (hit) return await hit.arrayBuffer();
  } catch {
    // fall through to the network
  }

  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`download failed: HTTP ${response.status}`);

  // Read it in chunks to report progress. Content-Length counts compressed bytes
  // when it is served compressed, so measure against the file's own size.
  const total = __KERNEL_BYTES__;
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  let reported = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (performance.now() - reported > 100) {
      send({ type: 'loading', loaded, total });
      reported = performance.now();
    }
  }
  send({ type: 'loading', loaded, total });

  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  if (cache) {
    try {
      // Drop any earlier kernel, then keep this one.
      for (const key of await cache.keys()) if (key.url !== url) await cache.delete(key);
      await cache.put(url, new Response(bytes.slice(), { headers: { 'Content-Type': 'application/wasm' } }));
    } catch {
      // Not cached: the next visit downloads it again.
    }
  }
  return bytes.buffer;
}

// ---------------------------------------------------------------------------
// Builds
// ---------------------------------------------------------------------------

/** Volume, area and sorted extents: alike for a part wherever it is placed and however turned. */
interface Signature {
  readonly volume: number;
  readonly area: number;
  readonly extents: readonly number[];
}

interface Shown {
  readonly meshes: PartMesh[];
  readonly size: [number, number, number];
  /** Each placed part's signature, by its name. */
  readonly signatures: ReadonlyMap<string, Signature>;
}

/** A battery, and what has been made of it so far. */
interface Built {
  readonly key: string;
  readonly box: BatteryBox;
  readonly printables: readonly Printable[];
  readonly views: Map<View, Shown>;
  parts?: { info: Omit<PrintableInfo, 'placed'>; signature: Signature }[];
}

/** The newest build asked for: an older one stops at its next stage. */
let latest = 0;

/** The box last built. */
let built: Built | undefined;

onmessage = (event: MessageEvent<Request>) => {
  const request = event.data;
  if (request.type === 'build') {
    latest = request.id;
    void build(request.id, request.changes, request.view);
  } else {
    void exportPart(request.id, request.changes, request.part, request.format);
  }
};

/** Lets any messages waiting be handled: a newer build, a download. */
const pause = () => new Promise<void>((resume) => setTimeout(resume, 0));

/** The battery for these changes: the one last built if it is the same. Throws a `DesignError`. */
function boxFor(changes: Changes): Built {
  const key = encode(changes);
  if (built?.key === key) return built;
  const { overrides, frame } = split(changes);
  const box = design(overrides, frame);
  built = { key, box, printables: printables(box), views: new Map() };
  return built;
}

async function build(id: number, changes: Changes, view: View): Promise<void> {
  const stale = () => id !== latest;

  let state: Built;
  try {
    state = boxFor(changes);
  } catch (error) {
    send(failure(id, error));
    return;
  }
  send({ type: 'design', id, bom: state.box.bom() });

  if (!(await kernelReady)) {
    send({ type: 'failed', id, message: 'The geometry kernel is not available in this browser.' });
    return;
  }
  await pause();
  if (stale()) return;

  // Timed from here, once the kernel is ready: the geometry alone.
  const started = performance.now();
  try {
    let shown = state.views.get(view);
    if (!shown) {
      const placed = viewParts(state.box, view);
      const spreads = viewSpread(state.box, view);
      const meshes: PartMesh[] = [];
      let since = performance.now();
      for (const [i, part] of placed.entries()) {
        meshes.push(tessellate(part, spreads[i] ?? [0, 0, 0]));
        if (performance.now() - since > 50) {
          await pause();
          if (stale()) return;
          since = performance.now();
        }
      }
      shown = {
        meshes,
        size: sizeOf(placed.map((p) => p.shape)),
        signatures: new Map(placed.map((p) => [p.name, signatureOf(p.shape)])),
      };
      state.views.set(view, shown);
    }
    // Copied, not transferred: the view is kept for the next time it is asked for.
    send({ type: 'view', id, view, parts: shown.meshes, size: shown.size, ms: performance.now() - started });

    await pause();
    if (stale()) return;
    if (!state.parts) {
      const parts: NonNullable<Built['parts']> = [];
      for (const printable of state.printables) {
        const shape = printable.shape();
        parts.push({
          info: {
            name: printable.name,
            kind: printable.kind,
            colour: COLOURS[printable.kind],
            count: printable.count,
            size: sizeOf([shape]),
          },
          signature: signatureOf(shape),
        });
        await pause();
        if (stale()) return;
      }
      state.parts = parts;
    }
    send({ type: 'parts', id, parts: describeParts(state.parts, shown.signatures), ms: performance.now() - started });
  } catch (error) {
    if (!stale()) send(failure(id, error));
  }
}

/** A part's faces and edges, as scripts/render.mjs tessellates them for its previews. */
function tessellate(part: BatteryBoxPart, spread: [number, number, number]): PartMesh {
  const faces = toBufferGeometryData(mesh(part.shape, { tolerance: 0.05, angularTolerance: 0.15, cache: false }));
  // Already pairs of points, one pair per segment, as LineSegments draws them.
  const edges = meshEdges(part.shape, { tolerance: 0.05, cache: false });
  return {
    name: part.name,
    kind: part.kind,
    colour: COLOURS[part.kind],
    position: faces.position,
    normal: faces.normal,
    index: faces.index,
    lines: edges.lines,
    spread,
  };
}

function sizeOf(shapes: readonly Shape3D[]): [number, number, number] {
  const bounds = shapes.map((shape) => getBounds(shape));
  const span = (min: 'xMin' | 'yMin' | 'zMin', max: 'xMax' | 'yMax' | 'zMax') =>
    Math.max(...bounds.map((b) => b[max])) - Math.min(...bounds.map((b) => b[min]));
  return [span('xMin', 'xMax'), span('yMin', 'yMax'), span('zMin', 'zMax')];
}

function signatureOf(shape: Shape3D): Signature {
  return {
    volume: unwrap(measureVolume(shape)),
    area: unwrap(measureArea(shape)),
    extents: [...sizeOf([shape])].sort((x, y) => x - y),
  };
}

/** How far apart two signatures are, relatively: about 0 for the same part. */
function distance(a: Signature, b: Signature): number {
  const rel = (x: number, y: number) => Math.abs(x - y) / Math.max(1, Math.abs(x), Math.abs(y));
  return Math.max(rel(a.volume, b.volume), rel(a.area, b.area), ...a.extents.map((e, i) => rel(e, b.extents[i] ?? 0)));
}

/**
 * The parts list, each printed part with the view's parts it is printed for: the one
 * of the same name, or else (a post, a panel, an end plate) the one of the same shape.
 * Not by shape alone: two parts can be mirror images, alike in every measure.
 */
function describeParts(parts: NonNullable<Built['parts']>, placed: ReadonlyMap<string, Signature>): PrintableInfo[] {
  const owners = new Map<string, string[]>(parts.map((part) => [part.info.name, []]));
  for (const [name, own] of placed) {
    const named = owners.get(name);
    if (named) {
      named.push(name);
      continue;
    }
    let best: { name: string; d: number } | undefined;
    for (const part of parts) {
      const d = distance(own, part.signature);
      if (d < 1e-4 && (!best || d < best.d)) best = { name: part.info.name, d };
    }
    if (best) owners.get(best.name)!.push(name);
  }
  return parts.map((part) => ({ ...part.info, placed: owners.get(part.info.name) ?? [] }));
}

// ---------------------------------------------------------------------------
// Downloads
// ---------------------------------------------------------------------------

async function exportPart(id: number, changes: Changes, name: string, format: 'stl' | 'step'): Promise<void> {
  try {
    if (!(await kernelReady)) throw new Error('the geometry kernel is not available in this browser');
    const printable = boxFor(changes).printables.find((p) => p.name === name);
    if (!printable) throw new Error(`the battery has no part named ${name}`);
    const shape = printable.shape();
    const blob = unwrap(format === 'stl' ? exportSTL(shape, { binary: true }) : exportSTEP(shape));
    const file = await blob.arrayBuffer();
    send({ type: 'exported', id, file }, [file]);
  } catch (error) {
    send({ type: 'export-failed', id, message: describe(error) });
  }
}

// ---------------------------------------------------------------------------

/** A check the parameters fail, or a kernel that couldn't build them. */
function failure(id: number, error: unknown): WorkerMessage {
  if (error instanceof DesignError) return { type: 'invalid', id, message: error.message };
  return {
    type: 'failed',
    id,
    message: `The geometry kernel couldn't build this battery. Try nudging one of the values. (${describe(error)})`,
  };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
