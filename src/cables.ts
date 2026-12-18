/**
 * A heavy cable's route through the box: its centreline, a polyline from where the cable starts
 * to the middle of its lug's hole, each corner turned on an arc of the cable's tightest bend, so
 * it bends no tighter. Its last leg ends in its lug, which does not bend: the arc before it ends
 * where the lug's barrel does.
 *
 * Everything is worked out from the corners: the cable's length, whether each arc fits on its
 * legs, points along it and round it to test what it clears, and the cable as a solid, a circle
 * swept along it, its lug's palm flat at its end. Its centreline runs on level to the middle of its
 * lug's hole, half the cable's diameter over what the palm lies on.
 */
import { circle, cylinder, line, rotate, sweep, threePointArc, translate, unwrap, wire, type Edge, type Shape3D, type ValidSolid } from 'brepjs';
import { boxBetween, cutTools, fuseSolids } from 'rigframe';

export type Point = readonly [number, number, number];

export interface Cable {
  /** Its diameter, and its tightest bend at its centreline. */
  readonly d: number;
  readonly bendR: number;
  /** Its lug: the hole's centre to the end of its barrel; and its palm's width, its thickness and its hole. */
  readonly lug: number;
  readonly palm: { readonly w: number; readonly t: number; readonly hole: number };
  /** Its corners: where it starts, each turn, and its lug's hole. */
  readonly points: readonly Point[];
}

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Point, k: number): Point => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Point) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Point) => scale(a, 1 / norm(a));
/** A turn this small is no turn. */
const STRAIGHT = 1e-9;

/** A corner's turn: the legs' directions either side, the angle between them, and how far back along each the arc starts. */
interface Turn {
  readonly at: Point;
  readonly u: Point;
  readonly v: Point;
  readonly angle: number;
  readonly t: number;
}

function turns(c: Cable): Turn[] {
  const p = c.points;
  return p.slice(1, -1).map((at, i) => {
    const u = unit(sub(at, p[i]!));
    const v = unit(sub(p[i + 2]!, at));
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
    return { at, u, v, angle, t: angle < STRAIGHT ? 0 : c.bendR * Math.tan(angle / 2) };
  });
}

/** Each leg's length less what its arcs (and, on the last, the lug) take of it: negative where they do not fit. */
export function legSpare(c: Cable): number[] {
  const t = [0, ...turns(c).map((q) => q.t), 0];
  const last = c.points.length - 2;
  return c.points.slice(1).map((q, i) => norm(sub(q, c.points[i]!)) - t[i]! - t[i + 1]! - (i === last ? c.lug : 0));
}

/** Whether it bends no tighter than it may: each arc fits on its legs, the lug straight on the last. */
export const cableFits = (c: Cable) => legSpare(c).every((s) => s >= -1e-6);

/** Its length along its centreline, start to the middle of its lug's hole. */
export function cableLength(c: Cable): number {
  const legs = c.points.slice(1).reduce((sum, q, i) => sum + norm(sub(q, c.points[i]!)), 0);
  return legs - turns(c).reduce((sum, q) => sum + 2 * q.t - c.bendR * q.angle, 0);
}

/** An arc's centre, and its start's offset from it. */
function arcOf(q: Turn, r: number) {
  const start = sub(q.at, scale(q.u, q.t));
  const centre = add(q.at, scale(unit(sub(q.v, q.u)), r / Math.cos(q.angle / 2)));
  return { start, centre, r0: sub(start, centre), end: add(q.at, scale(q.v, q.t)) };
}

/** A point along it, and its direction there. */
export interface Station {
  readonly p: Point;
  readonly dir: Point;
  /** Whether it is on the lug. */
  readonly lug: boolean;
}

/** Points along its centreline, at most `step` apart, each with its direction. */
export function centreline(c: Cable, step = 1): Station[] {
  const p = c.points;
  const q = turns(c);
  const out: Station[] = [];
  const last = p.length - 2;
  for (let i = 0; i <= last; i++) {
    const dir = unit(sub(p[i + 1]!, p[i]!));
    const from = add(p[i]!, scale(dir, i === 0 ? 0 : q[i - 1]!.t));
    const to = i === last ? p[i + 1]! : sub(p[i + 1]!, scale(dir, q[i]!.t));
    const run = norm(sub(to, from));
    const lugFrom = i === last ? run - c.lug : Infinity;
    const n = Math.max(1, Math.ceil(run / step));
    for (let k = 0; k <= n; k++) out.push({ p: add(from, scale(dir, (run * k) / n)), dir, lug: (run * k) / n >= lugFrom - 1e-9 });
    if (i === last) break;
    const turn = q[i]!;
    if (turn.t === 0) continue;
    const { centre, r0 } = arcOf(turn, c.bendR);
    const m = Math.max(2, Math.ceil((c.bendR * turn.angle) / step));
    const radial = unit(r0);
    for (let k = 1; k < m; k++) {
      const th = (turn.angle * k) / m;
      const at = add(centre, add(scale(r0, Math.cos(th)), scale(turn.u, c.bendR * Math.sin(th))));
      out.push({ p: at, dir: unit(add(scale(turn.u, Math.cos(th)), scale(radial, -Math.sin(th)))), lug: false });
    }
  }
  return out;
}

/** Two directions square to `dir` and to each other. */
function across(dir: Point): [Point, Point] {
  const ref: Point = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e1 = unit(cross(dir, ref));
  return [e1, cross(dir, e1)];
}

/** Points on its surface: a ring of `n` round each point along it, and that point. */
export function surface(c: Cable, step = 1, n = 16): Station[] {
  const r = c.d / 2;
  return centreline(c, step).flatMap((s) => {
    const [e1, e2] = across(s.dir);
    const ring = Array.from({ length: n }, (_, k) => {
      const a = (2 * Math.PI * k) / n;
      return { ...s, p: add(s.p, add(scale(e1, r * Math.cos(a)), scale(e2, r * Math.sin(a)))) };
    });
    return [s, ...ring];
  });
}

/**
 * Something a cable must clear: a block between two corners; an upright cylinder, `r` round
 * `at`; or a plate's slab between two heights, solid wherever `solid` says. `lugOn`: its lug may
 * lie on it.
 */
export type Obstacle = { readonly name: string; readonly lugOn?: boolean } & (
  | { readonly block: readonly [Point, Point] }
  | { readonly upright: { readonly at: readonly [number, number]; readonly r: number; readonly z: readonly [number, number] } }
  | { readonly slab: { readonly z: readonly [number, number]; readonly solid: (x: number, y: number) => boolean } }
);

/** Touching is not running into. */
const TOUCH = 1e-6;
const within = (v: number, lo: number, hi: number) => v > lo + TOUCH && v < hi - TOUCH;

function inside(p: Point, o: Obstacle): boolean {
  if ('block' in o) return [0, 1, 2].every((k) => within(p[k]!, o.block[0][k]!, o.block[1][k]!));
  if ('upright' in o) {
    const u = o.upright;
    return within(p[2], u.z[0], u.z[1]) && Math.hypot(p[0] - u.at[0], p[1] - u.at[1]) < u.r - TOUCH;
  }
  return within(p[2], o.slab.z[0], o.slab.z[1]) && o.slab.solid(p[0], p[1]);
}

/** The names of what it runs into, each once. */
export function cableHits(c: Cable, obstacles: readonly Obstacle[]): string[] {
  const hit = new Set<string>();
  for (const s of surface(c)) for (const o of obstacles) if (!(s.lug && o.lugOn) && inside(s.p, o)) hit.add(o.name);
  return [...hit];
}

/** The least air between two cables, surface to surface: where both are on their lugs, bolted together, does not count. */
export function cableGap(a: Cable, b: Cable): number {
  const [sa, sb] = [centreline(a), centreline(b)];
  let least = Infinity;
  for (const p of sa) for (const q of sb) if (!(p.lug && q.lug)) least = Math.min(least, norm(sub(p.p, q.p)));
  return least - (a.d + b.d) / 2;
}

/** Where it passes through a slab, in plan: the bounds of its surface between the slab's two heights. */
export function crossing(c: Cable, z0: number, z1: number): [number, number, number, number] | undefined {
  const pts = surface(c, 0.5, 32).filter((s) => s.p[2] > z0 && s.p[2] < z1);
  if (pts.length === 0) return undefined;
  const xs = pts.map((s) => s.p[0]);
  const ys = pts.map((s) => s.p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** How far a lug's barrel stops short of its palm's round, and how far the palm is drawn on into it. */
const NECK = 6;
const BITE = 4;

/** A lug's hole's centre to where its barrel starts. */
export const lugNeck = (c: Cable) => c.palm.w / 2 + NECK;

/**
 * The cable as a solid: a circle of its diameter swept along its centreline to the end of its lug's
 * barrel nearest its hole; and from there the palm, flat along the cable's underside, rounded round
 * its hole.
 */
export function cableSolid(c: Cable): ValidSolid {
  const p = c.points;
  const q = turns(c);
  const edges: Edge[] = [];
  let from = p[0]!;
  q.forEach((turn) => {
    if (turn.t === 0) return;
    const { start, end, centre } = arcOf(turn, c.bendR);
    if (norm(sub(start, from)) > 1e-6) edges.push(line(from, start));
    const mid = add(centre, scale(unit(sub(turn.at, centre)), c.bendR));
    edges.push(threePointArc(start, mid, end));
    from = end;
  });
  const [hole, neck] = [p[p.length - 1]!, lugNeck(c)];
  const dir = unit(sub(hole, p[p.length - 2]!));
  edges.push(line(from, sub(hole, scale(dir, neck))));
  const spine = unwrap(wire(edges));
  const profile = unwrap(wire([circle(c.d / 2, { at: p[0]!, axis: unit(sub(p[1]!, p[0]!)) })]));
  const swept = unwrap(sweep(profile as never, spine, { mode: 'simple' })) as ValidSolid;
  const { w, t, hole: bore } = c.palm;
  const z = -c.d / 2;
  const palm = cutTools(fuseSolids([cylinder(w / 2, t, { at: [0, 0, z] }), boxBetween(-neck - BITE, -w / 2, z, 0, w / 2, z + t)]), [
    cylinder(bore / 2, t + 2, { at: [0, 0, z - 1] }),
  ]);
  return fuseSolids([swept, translate(rotate(palm, (Math.atan2(dir[1], dir[0]) * 180) / Math.PI, { axis: [0, 0, 1] }), [...hole])]);
}

/** The `x` in [lo, hi] at which an increasing or decreasing `f` meets `target`, or undefined if it does not there. */
export function solve(f: (x: number) => number, target: number, lo: number, hi: number): number | undefined {
  const a = f(lo) - target;
  if (a * (f(hi) - target) > 0) return undefined;
  let [x0, x1] = [lo, hi];
  for (let i = 0; i < 60; i++) {
    const m = (x0 + x1) / 2;
    if (f(m) - target < 0 === a < 0) x0 = m;
    else x1 = m;
  }
  return (x0 + x1) / 2;
}
