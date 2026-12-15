// The page: the parameter form, the preview, the printed parts and the bill of
// materials. The battery is built in ./worker.ts, so the form stays responsive while
// it builds; this thread holds the parameters and the link that carries them.

import './style.css';

import batteryBoxSource from '../../src/battery-box.ts?raw';
import packSource from '../../src/pack.ts?raw';

import type { BatteryBoxBomRow } from '../../src/battery-box.js';
import type { View } from '../../src/parts.js';
import { decode, encode, fields, format, groups, parse, parseDocs, same, withValue, type Changes, type Field, type Value } from './params.js';
import type { PrintableInfo, Request, WorkerMessage } from './protocol.js';
import { Viewer } from './viewer.js';

/** Wait this long after the last change before building. */
const SETTLE_MS = 300;

/** The exploded view's gap between levels, mm. */
const EXPLODE_GAP = 40;

/** The view shown when a link names none. */
const DEFAULT_VIEW: View = 'fitted';

/** The views, in the switch's order. */
const VIEWS: readonly { view: View; label: string; title: string }[] = [
  { view: 'pack', label: 'Pack', title: 'The pack: the cells, each in its cassette, clamped between the end plates by the rods, a stack of disc springs under each nut' },
  { view: 'box', label: 'Box', title: 'The frame: the three plates and both bays’ posts, and the bolts and joiners that hold them together' },
  { view: 'fitted', label: 'Fitted', title: 'The box with the pack seated in its pocket, the column bolts and joiners, the BMS on the middle plate and the SB175 under the top plate' },
  { view: 'enclosed', label: 'Enclosed', title: 'The fitted box with every wall panel in its groove' },
];

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const ui = {
  form: element<HTMLFormElement>('params'),
  formEmpty: element('params-empty'),
  filter: element<HTMLInputElement>('filter'),
  problem: element('problem'),
  reset: element<HTMLButtonElement>('reset'),
  copy: element<HTMLButtonElement>('copy-link'),
  overlay: element('overlay'),
  views: element('views'),
  readout: element('readout'),
  exploded: element<HTMLInputElement>('exploded'),
  resetView: element<HTMLButtonElement>('reset-view'),
  status: element('status'),
  parts: element<HTMLTableElement>('parts'),
  partsBody: element('parts-body'),
  partsTotal: element('parts-total'),
  partsEmpty: element('parts-empty'),
  bom: element<HTMLTableElement>('bom'),
  bomBody: element('bom-body'),
  bomEmpty: element('bom-empty'),
  kernel: element('kernel-status'),
};

const decimals = (v: number, places = 3) => String(Math.round(v * 10 ** places) / 10 ** places);

/** Each parameter's documentation, from the doc comments it is declared with. */
const docs = parseDocs(batteryBoxSource, packSource);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

/** The view a link names, or the default. */
function viewOf(hash: string): View {
  const named = new URLSearchParams(hash.replace(/^#/, '')).get('view');
  return VIEWS.find((v) => v.view === named)?.view ?? DEFAULT_VIEW;
}

/** Every parameter changed from the battery as built. */
let changes: Changes = decode(location.hash);
let view: View = viewOf(location.hash);

type KernelState =
  | { state: 'loading'; loaded: number; total: number }
  | { state: 'ready' }
  | { state: 'unavailable'; message: string };
let kernel: KernelState = { state: 'loading', loaded: 0, total: __KERNEL_BYTES__ };

/** The newest build asked of the worker. */
let wanted: { id: number; key: string; changes: Changes } | undefined;
/** The changes the parts list was built from, whose parts download. */
let listed: { key: string; changes: Changes } | undefined;
/** The parts list shown. */
let printable: PrintableInfo[] = [];
/** The view's size, and how many parts the preview shows. */
let size: [number, number, number] | undefined;
let placedCount = 0;
/** The battery passed its checks and waits on the kernel to build: the status shows the download. */
let kernelWait = false;

/** Sets a parameter, dropping it once it is back to its value as built, and rebuilds. */
function set(name: string, value: Value | undefined): void {
  changes = withValue(changes, name, value);
  update();
}

/** Shows the changes in the form, then links and builds the battery once the edits settle. */
function update(settle = true): void {
  for (const control of controls) control.update();
  for (const group of groupElements) {
    group.element.dataset.changed = String(group.controls.some((c) => changes[c.field.name] !== undefined));
  }
  ui.reset.disabled = Object.keys(changes).length === 0;
  clearTimeout(settleTimer);
  if (settle) settleTimer = window.setTimeout(settled, SETTLE_MS);
  else settled();
}

let settleTimer: number | undefined;

/** Links the battery and builds it. Not on every keystroke: browsers limit how often a page may rewrite its address. */
function settled(): void {
  clearTimeout(settleTimer);
  writeHash();
  build();
}

// ---------------------------------------------------------------------------
// The link: #bmsBayHeight=70&postSize=30&view=enclosed
// ---------------------------------------------------------------------------

function writeHash(): void {
  const text = [encode(changes), view === DEFAULT_VIEW ? '' : `view=${view}`].filter(Boolean).join('&');
  const hash = text ? `#${text}` : '';
  if (location.hash !== hash) history.replaceState(null, '', hash || `${location.pathname}${location.search}`);
}

window.addEventListener('hashchange', () => {
  changes = decode(location.hash);
  view = viewOf(location.hash);
  renderViews();
  // Each group with a change in it opens, as it does when a link is first opened.
  for (const group of groupElements) if (group.controls.some((c) => changes[c.field.name] !== undefined)) group.element.open = true;
  update(false);
});

// ---------------------------------------------------------------------------
// The worker
// ---------------------------------------------------------------------------

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const post = (request: Request) => worker.postMessage(request);

let nextId = 1;
/** Downloads waiting on the worker, by request id. */
const downloads = new Map<number, { file: string; button: HTMLButtonElement }>();

/** Asks the worker for the battery and view as they stand, unless it is already on them. */
function build(): void {
  const key = `${encode(changes)}|${view}`;
  if (wanted?.key === key) return;
  wanted = { id: nextId++, key, changes };
  post({ type: 'build', id: wanted.id, changes, view });
  setStale(true);
  setStatus('busy', 'Checking the parameters…');
}

const current = (id: number) => id === wanted?.id;

worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const message = event.data;
  switch (message.type) {
    case 'loading':
      kernel = { state: 'loading', loaded: message.loaded, total: message.total };
      renderKernel();
      break;
    case 'ready':
      kernel = { state: 'ready' };
      renderKernel();
      break;
    case 'unavailable':
      kernel = { state: 'unavailable', message: message.message };
      renderKernel();
      break;
    case 'invalid':
      if (!current(message.id)) break;
      kernelWait = false;
      showInvalid(message.message);
      break;
    case 'design':
      if (!current(message.id)) break;
      showProblem(undefined);
      renderBom(message.bom);
      kernelWait = kernel.state === 'loading';
      setStatus('busy', kernelWait ? kernelProgress() : 'Building the battery…');
      break;
    case 'view':
      if (!current(message.id)) break;
      kernelWait = false;
      point(undefined, undefined);
      viewer.show(message.parts, ui.exploded.checked ? EXPLODE_GAP : 0);
      size = message.size;
      placedCount = message.parts.length;
      renderReadout();
      setStatus('busy', 'Listing the printed parts…');
      break;
    case 'parts':
      if (!current(message.id) || !wanted) break;
      listed = { key: encode(wanted.changes), changes: wanted.changes };
      renderParts(message.parts);
      setStale(false);
      setStatus('done', `Built in ${(message.ms / 1000).toFixed(1)} s.`);
      break;
    case 'failed':
      if (!current(message.id)) break;
      kernelWait = false;
      showFailure(message.message);
      break;
    case 'exported':
    case 'export-failed': {
      const download = downloads.get(message.id);
      downloads.delete(message.id);
      if (!download) break;
      delete download.button.dataset.busy;
      download.button.disabled = !listed || ui.parts.dataset.stale === 'true';
      if (message.type === 'exported') {
        const type = download.file.endsWith('.stl') ? 'model/stl' : 'model/step';
        save(new Blob([message.file], { type }), download.file);
        setStatus('done', `Saved ${download.file}.`);
      } else {
        setStatus('error', `Couldn't write ${download.file}: ${message.message}`);
      }
      break;
    }
  }
};

worker.onerror = (event) => {
  kernel = { state: 'unavailable', message: event.message || 'the geometry worker failed to start' };
  renderKernel();
};

// ---------------------------------------------------------------------------
// Showing the battery
// ---------------------------------------------------------------------------

const viewer = new Viewer(element('viewer'));

/** Marks the parts list as out of date while a newer battery builds: it can't be downloaded. */
function setStale(stale: boolean): void {
  ui.parts.setAttribute('aria-busy', String(stale));
  ui.parts.dataset.stale = String(stale);
  for (const button of ui.partsBody.querySelectorAll<HTMLButtonElement>('button')) {
    if (!button.dataset.busy) button.disabled = stale || !listed;
  }
}

/** A check the parameters fail: its message by the form, and nothing to preview or print. */
function showInvalid(message: string): void {
  showProblem(message);
  viewer.clear();
  size = undefined;
  placedCount = 0;
  renderReadout();
  listed = undefined;
  renderParts([]);
  renderBom([]);
  const empty = 'Nothing to list until the parameters pass their checks.';
  ui.partsEmpty.textContent = empty;
  ui.bomEmpty.textContent = empty;
  setStatus('error', message, 'This battery fails a check: see the parameters.');
}

function showFailure(message: string): void {
  viewer.clear();
  placedCount = 0;
  renderReadout();
  listed = undefined;
  renderParts([]);
  ui.partsEmpty.textContent = 'Nothing to list: the battery did not build.';
  setStatus('error', message);
}

/** The view's size and part count, or the part pointed at. */
function renderReadout(): void {
  if (pointedPart) {
    ui.readout.textContent = `${pointedPart.name} · print ${pointedPart.count}`;
    return;
  }
  if (!size) {
    ui.readout.textContent = '';
    return;
  }
  const [x, y, z] = size.map((v) => decimals(v, 1));
  const parts = placedCount > 0 ? ` · ${placedCount} parts` : '';
  ui.readout.textContent = `${x} × ${y} × ${z} mm${parts}`;
}

function renderBom(rows: readonly BatteryBoxBomRow[]): void {
  ui.bomBody.replaceChildren(
    ...rows.map((row) => {
      const tr = document.createElement('tr');
      for (const [text, className] of [
        [String(row.qty), 'num'],
        [row.part, 'part'],
        [row.note, 'note'],
      ] as const) {
        const td = document.createElement('td');
        td.className = className;
        td.textContent = text;
        tr.append(td);
      }
      return tr;
    }),
  );
  ui.bom.hidden = rows.length === 0;
  ui.bomEmpty.hidden = rows.length > 0;
}

function renderParts(parts: readonly PrintableInfo[]): void {
  point(undefined, undefined);
  printable = [...parts];
  ui.partsBody.replaceChildren(...parts.map(partRow));
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  ui.partsTotal.textContent = total > 0 ? `${total} to print` : '';
  ui.parts.hidden = parts.length === 0;
  ui.partsEmpty.hidden = parts.length > 0;
  if (parts.length === 0) {
    ui.partsEmpty.textContent =
      kernel.state === 'unavailable' ? 'The geometry kernel is not available in this browser.' : 'Building…';
  }
}

function partRow(part: PrintableInfo): HTMLTableRowElement {
  const tr = document.createElement('tr');
  tr.dataset.part = part.name;
  tr.innerHTML = `
    <th scope="row"><span class="swatch" aria-hidden="true"></span><span class="part-name"></span></th>
    <td class="num"></td>
    <td class="size"></td>
    <td class="files"></td>`;
  tr.querySelector<HTMLElement>('.swatch')!.style.setProperty('--swatch', part.colour);
  tr.querySelector('.part-name')!.textContent = part.name;
  const qty = tr.querySelector<HTMLElement>('.num')!;
  qty.textContent = String(part.count);
  tr.querySelector('.size')!.textContent = `${part.size.map((v) => decimals(v, 1)).join(' × ')} mm`;
  const files = tr.querySelector('.files')!;
  for (const fileFormat of ['stl', 'step'] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button small';
    button.textContent = fileFormat.toUpperCase();
    button.setAttribute('aria-label', `Download ${part.name} as ${fileFormat.toUpperCase()}`);
    button.disabled = !listed;
    button.addEventListener('click', () => download(part, fileFormat, button));
    files.append(button);
  }
  // Pointing at a part, or tabbing to it, finds it in the preview.
  tr.addEventListener('pointerenter', () => point(tr, part));
  tr.addEventListener('pointerleave', () => point(undefined, undefined));
  tr.addEventListener('focusin', () => point(tr, part));
  tr.addEventListener('focusout', () => point(undefined, undefined));
  return tr;
}

function download(part: PrintableInfo, fileFormat: 'stl' | 'step', button: HTMLButtonElement): void {
  if (!listed) return;
  const id = nextId++;
  const file = `rigframe-lf280k-battery-${part.name}.${fileFormat}`;
  downloads.set(id, { file, button });
  button.disabled = true;
  button.dataset.busy = 'true';
  setStatus('busy', `Writing ${file}…`);
  post({ type: 'export', id, changes: listed.changes, part: part.name, format: fileFormat });
}

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Pointing at a part in the preview finds it in the parts list.
const canvas = element('viewer');
let pointedRow: HTMLElement | undefined;
let pointedPart: PrintableInfo | undefined;
let pointer: { x: number; y: number } | undefined;
let picking = false;

/** Marks a part in the list and the preview both; none to clear. */
function point(row: HTMLElement | undefined, part: PrintableInfo | undefined): void {
  if (row === pointedRow && part === pointedPart) return;
  pointedRow?.classList.remove('pointed');
  row?.classList.add('pointed');
  pointedRow = row;
  pointedPart = part;
  viewer.highlight(part?.placed);
  renderReadout();
}

canvas.addEventListener('pointermove', (event) => {
  // Not while turning the view.
  pointer = event.buttons === 0 ? { x: event.clientX, y: event.clientY } : undefined;
  if (picking || !pointer) return;
  picking = true;
  requestAnimationFrame(() => {
    picking = false;
    if (!pointer) return;
    const name = viewer.pick(pointer.x, pointer.y);
    const part = name ? printable.find((p) => p.placed.includes(name)) : undefined;
    const row = part ? (ui.partsBody.querySelector<HTMLElement>(`tr[data-part="${CSS.escape(part.name)}"]`) ?? undefined) : undefined;
    point(row, part);
  });
});
canvas.addEventListener('pointerleave', () => {
  pointer = undefined;
  point(undefined, undefined);
});

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

/** The status line by the preview, and over it while it is busy or has nothing to show. */
function setStatus(kind: 'busy' | 'done' | 'error', text: string, overlay = text): void {
  const sentence = (s: string) => (/[.…!?)%]$/.test(s) ? s : `${s}.`);
  ui.status.dataset.kind = kind;
  ui.status.textContent = sentence(text);
  const over = kind === 'busy' || kind === 'error';
  ui.overlay.hidden = !over;
  ui.overlay.dataset.kind = kind;
  ui.overlay.textContent = over ? sentence(overlay) : '';
}

const kernelProgress = () =>
  kernel.state === 'loading' && kernel.loaded > 0
    ? `Loading the geometry kernel: ${Math.round((100 * kernel.loaded) / kernel.total)}%`
    : 'Loading the geometry kernel…';

function renderKernel(): void {
  const mb = (bytes: number) => (bytes / 1e6).toFixed(1);
  ui.kernel.dataset.state = kernel.state;
  switch (kernel.state) {
    case 'loading':
      ui.kernel.textContent =
        kernel.loaded > 0 ? `Geometry kernel: loading, ${mb(kernel.loaded)} of ${mb(kernel.total)} MB` : 'Geometry kernel: starting';
      if (kernelWait) setStatus('busy', kernelProgress());
      break;
    case 'ready':
      ui.kernel.textContent = 'Geometry kernel: ready';
      if (kernelWait) setStatus('busy', 'Building the battery…');
      kernelWait = false;
      break;
    case 'unavailable':
      ui.kernel.textContent = 'Geometry kernel: unavailable in this browser';
      if (kernelWait) setStatus('error', kernel.message);
      kernelWait = false;
      break;
  }
}

/**
 * A failed check's message by the form, each parameter it names a link to that
 * parameter's field, which is marked. None to clear it.
 */
function showProblem(message: string | undefined): void {
  for (const control of controls) delete control.row.dataset.problem;
  ui.problem.hidden = message === undefined;
  if (message === undefined) {
    ui.problem.replaceChildren();
    return;
  }
  const title = document.createElement('strong');
  title.textContent = 'This battery fails a check: ';
  const text = document.createElement('span');
  const names = new RegExp(`\\b(${controls.map((c) => c.field.name).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g');
  let at = 0;
  for (const match of message.matchAll(names)) {
    const control = controls.find((c) => c.field.name === match[1]);
    text.append(message.slice(at, match.index));
    at = match.index + match[0].length;
    if (!control) {
      text.append(match[0]);
      continue;
    }
    control.row.dataset.problem = 'true';
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'param-link';
    link.textContent = match[0];
    link.addEventListener('click', () => reveal(control));
    text.append(link);
  }
  text.append(message.slice(at));
  ui.problem.replaceChildren(title, text);
}

/** Opens a field's group, scrolls it into view and focuses it. */
function reveal(control: Control): void {
  if (control.row.hidden) {
    ui.filter.value = '';
    applyFilter();
  }
  const details = control.row.closest('details');
  if (details) details.open = true;
  control.row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  control.row.querySelector<HTMLElement>('input')?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

interface Control {
  readonly field: Field;
  readonly row: HTMLElement;
  /** What the filter matches: the name and its documentation. */
  readonly text: string;
  /** Shows the value in use, and whether it is changed. */
  update(): void;
}

const valueOf = (f: Field): Value => changes[f.name] ?? f.value;

/** Documentation as text, each `name` in it as code. */
function helpOf(doc: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  doc.split(/(`[^`]+`)/).forEach((piece) => {
    if (piece.startsWith('`') && piece.endsWith('`') && piece.length > 2) {
      const code = document.createElement('code');
      code.textContent = piece.slice(1, -1);
      fragment.append(code);
    } else if (piece) {
      fragment.append(piece);
    }
  });
  return fragment;
}

/** The field's row: its name, its reset, and its documentation. */
function fieldRow(f: Field, inputId: string): HTMLElement {
  const row = document.createElement('div');
  row.className = `field field-${f.kind}`;
  row.dataset.param = f.name;
  const head = document.createElement('div');
  head.className = 'field-head';
  const label = document.createElement('label');
  label.className = 'field-name';
  label.htmlFor = inputId;
  label.id = `label-${f.name}`;
  label.textContent = f.name;
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'field-reset';
  reset.title = 'Back to the battery as built';
  reset.textContent = `as built ${f.kind === 'pair' ? format(f.value).replace(',', ' × ') : format(f.value)}`;
  reset.addEventListener('click', () => {
    for (const input of row.querySelectorAll('input')) setError(row, input, undefined);
    set(f.name, undefined);
  });
  head.append(label, reset);
  row.append(head);
  const doc = docs.get(f.name);
  if (doc) {
    const help = document.createElement('p');
    help.className = 'help';
    help.append(helpOf(doc));
    row.append(help);
  }
  return row;
}

function setError(row: HTMLElement, input: HTMLInputElement, message: string | undefined): void {
  let error = row.querySelector<HTMLElement>('.field-error');
  if (!error) {
    error = document.createElement('p');
    error.className = 'field-error';
    row.append(error);
  }
  error.hidden = message === undefined;
  error.textContent = message ?? '';
  if (message === undefined) input.removeAttribute('aria-invalid');
  else input.setAttribute('aria-invalid', 'true');
}

/** A number box, in a `.number` frame. */
function numberBox(id: string, label?: string): { frame: HTMLElement; input: HTMLInputElement } {
  const frame = document.createElement('span');
  frame.className = 'number';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = id;
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.spellcheck = false;
  if (label) input.setAttribute('aria-label', label);
  frame.append(input);
  return { frame, input };
}

/** One number, or two: a size, a place. */
function numbersControl(f: Field): Control {
  const id = `param-${f.name}`;
  const row = fieldRow(f, id);
  const inputs = document.createElement('div');
  inputs.className = 'field-inputs';
  const boxes = f.kind === 'pair' ? [numberBox(id), numberBox(`${id}-y`, `${f.name}, second value`)] : [numberBox(id)];
  boxes.forEach((box, i) => {
    if (i > 0) {
      const by = document.createElement('span');
      by.className = 'by';
      by.textContent = '×';
      inputs.append(by);
    }
    inputs.append(box.frame);
  });
  row.querySelector('.field-head')!.after(inputs);
  const texts = () => boxes.map((b) => b.input.value).join(',');
  const shown = () => (f.kind === 'pair' ? format(valueOf(f)).split(',') : [format(valueOf(f))]);
  for (const { input } of boxes) {
    input.addEventListener('input', () => {
      const value = parse(f, texts());
      setError(row, input, value === undefined ? (f.whole ? 'A whole number.' : 'A number.') : undefined);
      if (value !== undefined) set(f.name, value);
    });
    input.addEventListener('blur', () => {
      // Back to the value in use, if what was typed wasn't one.
      setError(row, input, undefined);
      if (parse(f, texts()) === undefined) shown().forEach((text, i) => (boxes[i]!.input.value = text));
    });
  }
  return {
    field: f,
    row,
    text: `${f.name} ${docs.get(f.name) ?? ''}`.toLowerCase(),
    update() {
      row.dataset.changed = String(changes[f.name] !== undefined);
      const typed = parse(f, texts());
      if (typed !== undefined && same(typed, valueOf(f))) return;
      shown().forEach((text, i) => {
        const input = boxes[i]!.input;
        if (document.activeElement !== input) input.value = text;
      });
    },
  };
}

/** A switch. */
function toggleControl(f: Field): Control {
  const id = `param-${f.name}`;
  const row = fieldRow(f, id);
  const head = row.querySelector('.field-head')!;
  const label = head.querySelector('.field-name')!;
  // The switch is the label, its name inside it.
  const toggle = document.createElement('label');
  toggle.className = 'switch';
  toggle.htmlFor = id;
  toggle.innerHTML = `<input type="checkbox" role="switch" id="${id}"><span class="switch-track" aria-hidden="true"></span>`;
  const name = document.createElement('span');
  name.className = 'field-name';
  name.id = `label-${f.name}`;
  name.textContent = f.name;
  label.replaceWith(toggle);
  toggle.append(name);
  const input = toggle.querySelector('input')!;
  input.addEventListener('change', () => set(f.name, input.checked));
  return {
    field: f,
    row,
    text: `${f.name} ${docs.get(f.name) ?? ''}`.toLowerCase(),
    update() {
      row.dataset.changed = String(changes[f.name] !== undefined);
      input.checked = valueOf(f) === true;
    },
  };
}

const controls: Control[] = [];
const groupElements = groups.map((group, i) => {
  const details = document.createElement('details');
  details.className = 'group';
  details.open = i === 0 || group.fields.some((f) => changes[f.name] !== undefined);
  const summary = document.createElement('summary');
  summary.innerHTML = '<span class="group-title"></span><span class="group-count"></span><span class="group-changed" aria-hidden="true"></span>';
  summary.querySelector('.group-title')!.textContent = group.title;
  summary.querySelector('.group-count')!.textContent = String(group.fields.length);
  const body = document.createElement('div');
  body.className = 'group-fields';
  const own = group.fields.map((f) => (f.kind === 'toggle' ? toggleControl(f) : numbersControl(f)));
  controls.push(...own);
  body.append(...own.map((c) => c.row));
  details.append(summary, body);
  return { element: details, controls: own };
});
ui.form.replaceChildren(...groupElements.map((g) => g.element));
ui.form.addEventListener('submit', (event) => event.preventDefault());

if (controls.length !== fields.length) throw new Error('a parameter has no field in the form');

/** Shows only the fields whose name or documentation holds every word typed. */
function applyFilter(): void {
  const words = ui.filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const group of groupElements) {
    let matches = 0;
    for (const control of group.controls) {
      const match = words.every((w) => control.text.includes(w));
      control.row.hidden = !match;
      if (match) matches++;
    }
    group.element.hidden = matches === 0;
    if (words.length > 0 && matches > 0) group.element.open = true;
    shown += matches;
  }
  ui.formEmpty.hidden = shown > 0;
}

ui.filter.addEventListener('input', applyFilter);

// ---------------------------------------------------------------------------
// The view
// ---------------------------------------------------------------------------

const viewButtons = VIEWS.map(({ view: v, label, title }) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.textContent = label;
  button.title = title;
  button.addEventListener('click', () => {
    if (view === v) return;
    view = v;
    renderViews();
    settled();
  });
  return { view: v, button };
});
ui.views.replaceChildren(...viewButtons.map((b) => b.button));

function renderViews(): void {
  for (const { view: v, button } of viewButtons) button.setAttribute('aria-pressed', String(v === view));
}

// ---------------------------------------------------------------------------
// Buttons, and starting up
// ---------------------------------------------------------------------------

ui.reset.addEventListener('click', () => {
  changes = {};
  for (const error of ui.form.querySelectorAll<HTMLElement>('.field-error')) error.hidden = true;
  for (const input of ui.form.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
  update(false);
});

ui.copy.addEventListener('click', async () => {
  writeHash();
  try {
    await navigator.clipboard.writeText(location.href);
    ui.copy.textContent = 'Link copied';
  } catch {
    ui.copy.textContent = 'Copy the address bar';
  }
  setTimeout(() => (ui.copy.textContent = 'Copy link'), 2000);
});

ui.exploded.addEventListener('change', () => viewer.explode(ui.exploded.checked ? EXPLODE_GAP : 0, true));
ui.resetView.addEventListener('click', () => viewer.resetView());
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => viewer.theme());

renderViews();
renderKernel();
renderParts([]);
renderBom([]);
ui.bomEmpty.textContent = 'Checking the parameters…';
update(false);
