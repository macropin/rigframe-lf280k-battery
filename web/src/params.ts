// The viewer's parameters: each of the battery's that the form can set, in its group
// with its documentation, and the link that carries the changes.
//
// The form is made from the parameters themselves — `defaults` and `frameParams` in
// src/battery-box.ts — so a new parameter shows without touching this. A number, a pair
// of numbers or a switch takes a field; anything else (the frame's choices, such as its
// fastening) is left to the source.
//
// Runs under Node too, in the tests: no DOM here.

import type { RigframeParams } from 'rigframe';

import { defaults, frameParams, type BatteryBoxParams } from '../../src/battery-box.js';

export type Pair = readonly [number, number];
export type Value = number | boolean | Pair;

export interface Field {
  readonly name: string;
  readonly kind: 'number' | 'pair' | 'toggle';
  /** A count: whole numbers only. */
  readonly whole: boolean;
  /** Whether `design()` takes it as one of the battery's overrides or the frame's. */
  readonly source: 'battery' | 'frame';
  /** Its value as built. */
  readonly value: Value;
}

export interface Group {
  readonly title: string;
  readonly fields: readonly Field[];
}

/** The counts, which take whole numbers only: stackCellCount, epRibCountV, rodDiscCount, grabRibCount, postsAlongDepth, bridgeLayers. */
const WHOLE = /Count[VH]?$|^postsAlong|^bridgeLayers$/;

const isPair = (value: unknown): value is Pair =>
  Array.isArray(value) && value.length === 2 && value.every((v) => typeof v === 'number');

function fieldOf(name: string, value: unknown, source: Field['source']): Field | undefined {
  if (typeof value === 'number') return { name, kind: 'number', whole: WHOLE.test(name), source, value };
  if (isPair(value)) return { name, kind: 'pair', whole: false, source, value };
  if (typeof value === 'boolean') return { name, kind: 'toggle', whole: false, source, value };
  return undefined;
}

/**
 * The groups, in the form's order, and what each takes: the frame's own parameters go
 * with the box, and the battery's by name. The first that takes a parameter has it.
 */
const GROUPS: readonly { readonly title: string; readonly takes: (f: Field) => boolean }[] = [
  { title: 'Box and frame', takes: (f) => f.source === 'frame' || /^(post\w+Gap|packMargin|(bmsC|c)olumnBolt|joiner)/.test(f.name) },
  { title: 'Cells', takes: (f) => /^cell/.test(f.name) },
  { title: 'Stack', takes: (f) => /^stack/.test(f.name) },
  { title: 'End plates', takes: (f) => /^ep/.test(f.name) },
  { title: 'Rods', takes: (f) => /^rod/.test(f.name) },
  { title: 'Cassettes', takes: (f) => /^cassette/.test(f.name) },
  { title: 'Pack pocket', takes: (f) => /^packPocket/.test(f.name) },
  { title: 'Hand grabs', takes: (f) => /^grab/.test(f.name) },
  { title: 'BMS', takes: (f) => /^bms/.test(f.name) },
  { title: 'SB175', takes: (f) => /^sb175/.test(f.name) },
  { title: 'Fuse', takes: (f) => /^fuse/.test(f.name) },
  { title: 'Bluetooth adapter', takes: (f) => /^bt/.test(f.name) },
  { title: 'Lettering', takes: (f) => /^lettering/.test(f.name) },
  { title: 'Other', takes: () => true },
];

const all: Field[] = [
  ...Object.entries(frameParams).flatMap(([name, value]) => fieldOf(name, value, 'frame') ?? []),
  ...Object.entries(defaults).flatMap(([name, value]) => fieldOf(name, value, 'battery') ?? []),
];

/** Every field, in its group, the groups in order; a group with no fields is left out. */
export const groups: readonly Group[] = GROUPS.map(({ title }) => ({
  title,
  fields: all.filter((f) => GROUPS.find((g) => g.takes(f))?.title === title),
})).filter((g) => g.fields.length > 0);

/** Every field, in the form's order. */
export const fields: readonly Field[] = groups.flatMap((g) => g.fields);

const byName = new Map(fields.map((f) => [f.name, f]));
export const field = (name: string): Field | undefined => byName.get(name);

// ---------------------------------------------------------------------------
// Documentation
// ---------------------------------------------------------------------------

const tidy = (lines: readonly string[]) => lines.join(' ').replace(/\s+/g, ' ').trim();

/**
 * Each parameter's documentation, from the sources it is declared in: the doc comment
 * above an interface's member, or the line comments above an object's property. A
 * comment carries down the members that follow it until a blank line, as the
 * interfaces group them; the first a name meets is its own.
 */
export function parseDocs(...sources: readonly string[]): Map<string, string> {
  const docs = new Map<string, string>();
  for (const source of sources) {
    let doc: string | undefined;
    let block: string[] | undefined;
    let comment: string[] = [];
    for (const raw of source.split('\n')) {
      const line = raw.trim();
      if (block) {
        block.push(line.replace(/\*\/.*$/, '').replace(/^\*\s?/, ''));
        if (line.includes('*/')) {
          doc = tidy(block);
          block = undefined;
        }
        continue;
      }
      if (line.startsWith('/**')) {
        const body = line.slice(3);
        if (body.includes('*/')) doc = tidy([body.replace(/\*\/.*$/, '')]);
        else block = [body];
        continue;
      }
      if (line.startsWith('//')) {
        comment.push(line.slice(2));
        doc = tidy(comment);
        continue;
      }
      comment = [];
      const member = /^(?:readonly\s+)?([A-Za-z]\w*)\??\s*:/.exec(line);
      if (member?.[1] && doc !== undefined && !docs.has(member[1])) docs.set(member[1], doc);
      if (!member) doc = undefined;
    }
  }
  return docs;
}

// ---------------------------------------------------------------------------
// Changes, and the link that carries them: #stackLenMax=293&bmsBayHeight=70
// ---------------------------------------------------------------------------

/** The parameters changed from their values as built. */
export type Changes = Readonly<Record<string, Value>>;

/** Equal values: numbers to within rounding, pairs item by item. */
export function same(a: Value | undefined, b: Value | undefined): boolean {
  if (isPair(a) || isPair(b)) return isPair(a) && isPair(b) && same(a[0], b[0]) && same(a[1], b[1]);
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
  return a === b;
}

/** Sets a value, or drops it when it is back to its value as built, or unknown. */
export function withValue(changes: Changes, name: string, value: Value | undefined): Changes {
  const next: Record<string, Value> = { ...changes };
  const f = field(name);
  if (!f || value === undefined || same(value, f.value)) delete next[name];
  else next[name] = value;
  return next;
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;

export function format(value: Value): string {
  if (isPair(value)) return value.map(round).join(',');
  return typeof value === 'number' ? String(round(value)) : String(value);
}

const number = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));

/** A value from its text, or undefined if it isn't one the field takes. */
export function parse(f: Field, raw: string): Value | undefined {
  const text = raw.trim();
  switch (f.kind) {
    case 'number': {
      const n = number(text);
      if (!Number.isFinite(n) || (f.whole && !Number.isInteger(n))) return undefined;
      return n;
    }
    case 'pair': {
      const parts = text.split(',').map(number);
      const [x, y] = parts;
      return parts.length === 2 && Number.isFinite(x) && Number.isFinite(y) ? [x!, y!] : undefined;
    }
    case 'toggle':
      return text === 'true' || text === '1' ? true : text === 'false' || text === '0' ? false : undefined;
  }
}

/** The link's text: each change, in the form's order. */
export function encode(changes: Changes): string {
  return fields
    .flatMap((f) => {
      const value = changes[f.name];
      return value === undefined ? [] : [`${f.name}=${encodeURIComponent(format(value)).replaceAll('%2C', ',')}`];
    })
    .join('&');
}

/**
 * The changes a link carries. Names the form doesn't know and values a field doesn't
 * take are dropped, as are values equal to the battery as built: a link may have been
 * edited by hand.
 */
export function decode(text: string): Changes {
  let changes: Changes = {};
  for (const [name, raw] of new URLSearchParams(text.replace(/^#/, ''))) {
    const f = field(name);
    const value = f ? parse(f, raw) : undefined;
    if (value !== undefined) changes = withValue(changes, name, value);
  }
  return changes;
}

/** The changes as `design(overrides, frameOverrides)` takes them. */
export function split(changes: Changes): { overrides: Partial<BatteryBoxParams>; frame: Partial<RigframeParams> } {
  const overrides: Record<string, Value> = {};
  const frame: Record<string, Value> = {};
  for (const f of fields) {
    const value = changes[f.name];
    if (value !== undefined) (f.source === 'frame' ? frame : overrides)[f.name] = value;
  }
  return { overrides: overrides as Partial<BatteryBoxParams>, frame: frame as Partial<RigframeParams> };
}
