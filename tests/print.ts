/**
 * A part sliced as a printer lays it down, for a part that is one section run along y: each layer
 * cut through its middle, and each run of material in it held to the layer below, which a wall
 * may step out from by a layer's height, at 45°. What stands out past that is loose: a bridge if
 * the layer holds it at both ends, a cantilever at one, an island at neither.
 */
import { getBounds, mesh, toBufferGeometryData, type Shape3D } from 'brepjs';

type Run = readonly [number, number];

export interface Loose {
  readonly kind: 'bridge' | 'cantilever' | 'island';
  /** Its width, and its height off the bed. */
  readonly len: number;
  readonly z: number;
}

/** The runs of material along x at height `z`, through `y`, of a mesh's triangles. */
function cut(p: ArrayLike<number>, index: ArrayLike<number>, y: number, z: number): Run[] {
  const xs: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t]!, index[t + 1]!, index[t + 2]!].map((i) => [p[3 * i]!, p[3 * i + 1]!, p[3 * i + 2]!]) as [number[], number[], number[]];
    // Where the line along x through (y, z) crosses the triangle, in its yz shadow.
    const det = (b[1]! - a[1]!) * (c[2]! - a[2]!) - (c[1]! - a[1]!) * (b[2]! - a[2]!);
    if (Math.abs(det) < 1e-12) continue;
    const u = ((y - a[1]!) * (c[2]! - a[2]!) - (c[1]! - a[1]!) * (z - a[2]!)) / det;
    const v = ((b[1]! - a[1]!) * (z - a[2]!) - (y - a[1]!) * (b[2]! - a[2]!)) / det;
    if (u < 0 || v < 0 || u + v > 1) continue;
    xs.push(a[0]! + u * (b[0]! - a[0]!) + v * (c[0]! - a[0]!));
  }
  xs.sort((m, n) => m - n);
  if (xs.length % 2) throw new Error(`the mesh is open at z ${z}`);
  return Array.from({ length: xs.length / 2 }, (_, i): Run => [xs[2 * i]!, xs[2 * i + 1]!]);
}

/** `runs` less `minus`. */
function less(runs: Run[], minus: Run[]): Run[] {
  return minus.reduce(
    (out, [m0, m1]) =>
      out.flatMap(([a, b]): Run[] =>
        m1 <= a || m0 >= b ? [[a, b]] : ([[a, Math.max(a, m0)], [Math.min(b, m1), b]] as Run[]).filter(([p, q]) => q - p > 1e-6),
      ),
    runs,
  );
}

/** What of `shape`, its bed z = its least z, is loose when laid down in layers `h` high: anything wider than `slack`. */
export function loose(shape: Shape3D, h = 0.2, slack = 0.3): Loose[] {
  const m = toBufferGeometryData(mesh(shape, { tolerance: 0.01, angularTolerance: 0.05 }));
  const q = getBounds(shape);
  // Off any edge the mesh might put a line on.
  const y = (q.yMin + q.yMax) / 2 + 0.0137;
  // A 45° wall steps out a layer's height, and a hair.
  const step = h + 0.02;
  const out: Loose[] = [];
  let below: Run[] | undefined;
  for (let k = 0; (k + 0.5) * h < q.zMax - q.zMin; k++) {
    const z = q.zMin + (k + 0.5) * h + 1e-4;
    const runs = cut(m.position, m.index, y, z);
    if (below) {
      const held = below.map(([a, b]): Run => [a - step, b + step]);
      for (const run of runs) {
        for (const [a, b] of less([run], held)) {
          if (b - a < slack) continue;
          const [left, right] = [a > run[0] + 1e-6, b < run[1] - 1e-6];
          out.push({ kind: left && right ? 'bridge' : left || right ? 'cantilever' : 'island', len: b - a, z: z - q.zMin });
        }
      }
    }
    below = runs;
  }
  return out;
}
