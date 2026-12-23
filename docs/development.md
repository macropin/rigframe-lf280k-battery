# Development

[← README](../README.md)

The battery is built on [Rigframe](https://github.com/macropin/rigframe), used as a library, and on
[brepjs](https://github.com/andymai/brepjs), code-first B-rep CAD in TypeScript with OpenCascade
compiled to WebAssembly as the kernel. Requires Node 24+ (`brew install node`) and, for the
previews and the picture, ImageMagick (`brew install imagemagick`).

```bash
make install
```

## Make targets

```bash
make                  # list the targets and models
make test             # the fit cases and the viewer's checks; K=<pattern> runs only matching tests
make verify           # each model is a valid solid matching its expected block
make typecheck        # the battery, its models, tests and scripts
make render           # the previews into media/
make hero             # the battery as built into media/hero.png; FRAMES=<n> for a quicker draft
make bom              # the bill of materials, every rod and screw length worked out
make export           # each model as STEP + STL into out/<name>/
make preview MODEL=middle-plate  # live viewer, re-evaluating on save
make web              # the viewer, served locally, reloading on save
make web-build        # type-check the viewer and build it into web/dist
make update-rigframe  # move to the newest Rigframe on its main branch
make all              # typecheck, test, verify and build the viewer
```

Model targets act on every model, or on one with `MODEL=<name>`.

## Rigframe

Rigframe is a dependency like any other, installed from its GitHub repository
(`github:macropin/rigframe`): npm clones it, and its `prepare` script compiles it, so the battery
imports the built package by name, as any consumer does. `package-lock.json` pins the commit, so
every install builds the same Rigframe.

To take a newer Rigframe:

```bash
make update-rigframe
```

```bash
make all
```

A change in Rigframe's geometry shows here as a model failing `make verify` or a fit case failing
`make test`: the battery's `expected` blocks and closed forms are its baseline. Fix the battery, or
Rigframe, before the new lock is committed.

npm runs a dependency's install script only once it is approved: `allowScripts` in
`package.json` approves Rigframe's build and Puppeteer's browser download (for the previews), and
denies fsevents', which ships built.

## Layout

| Path | Contents |
| --- | --- |
| `src/battery-box.ts` | `design(overrides, frameOverrides)`: the frame sized to the pack, the pocket, the BMS's and the SB175's holes and their checks, the wiring, every part, the views and the bill of materials; `batteryBox`, the battery as built |
| `src/bms.ts` | The BMS, from photographs of the unit: its case, brackets, terminal boots, cables, socket and leads, the studs its leads are bolted to and their lengths, the blocks a cable must clear, and its checks |
| `src/wiring.ts` | The pack's negative, positive and busbars, and the four heavy cables' routes through the box and their checks: the BMS's B- and P-, the SB175's - and + |
| `src/fuse.ts` | The MEGA fuse on the pack's positive, its spacer, bolt and nuts, its printed holder and lid, and their checks, in the terminal's own frame |
| `src/cables.ts` | A cable's route, a centreline through its corners turned on its tightest bend: its length, whether its bends fit, what it runs into, where it crosses a plate, and its solid, its lug's palm on its end |
| `src/sb175.ts` | The SB175's housing, from its datasheet and photographs, and its checks |
| `src/grab.ts` | The hand grab in each of the BMS bay's side panels: its pocket, the cup behind it and the ribs up to the top plate |
| `src/bluetooth.ts` | The Bluetooth adapter's holder on the BMS bay's far end panel: the window through the panel, the threaded cup, its slot and walls, the cap screwed into it, the adapter, and their checks |
| `src/column.ts` | The hardware that holds each column together: the two cap bolts, the hex joiner they meet in, and the printed cover over a narrower one, with its checks |
| `src/pack.ts` | The cells, the separators and shims, the cassettes, the end plates, printed or aluminium, and the aluminium one's cap, the rods, their layout and their springs, the busbars and the pads, and their checks |
| `src/lettering.ts` | The lettering: the rating plate and the SB175's marks planned from the ratings, set and checked in their panels' windows, and their solid |
| `src/typeset.ts` | Text set in a font: its size for a capitals' height, its ink, its stroke and its outlines' exact area, apart from the kernel; the fonts registered with brepjs |
| `src/fonts.ts`, `src/fonts-node.ts` | The fonts the lettering is set in; and, imported, loading them from `fonts/` in Node |
| `src/volumes.ts` | Each part's volume in closed form, for the `expected` blocks and the tests |
| `src/parts.ts` | The printed parts, each once with its count; the bed they fit; and the views the viewer shows |
| `fonts/` | D-DIN Bold and Condensed Bold, for the lettering (SIL Open Font License) |
| `models/` | Each printed part and view, and the BMS, as a `.brep.ts` module with an `expected` block |
| `tests/` | The fit cases and the viewer's checks; `kernel.ts`, `metrics.ts` and `print.ts` (a part sliced as it prints) are their helpers |
| `scripts/` | `render.mjs` (previews), `hero.ts` (the picture of the battery as built), `headless.ts` (what they share: tessellation and headless Chrome), `kernel.mjs` (kernel registration), `ts-hooks.mjs`, `bom.ts` |
| `web/` | The [viewer](#the-viewer): a static site that builds the battery in the browser |
| `media/` | The committed previews and the picture of the battery as built |
| `out/` | Generated output (git-ignored) |

The sources import each other as `./x.js`, as brepjs and a bundler expect, while the files are
`.ts`: Node strips the types itself, and [`scripts/ts-hooks.mjs`](../scripts/ts-hooks.mjs) maps the
extension for anything run outside the `brep` CLI. Only erasable TypeScript is allowed
(`erasableSyntaxOnly`), and type-only imports are marked as such.

`design()` checks every placement before it builds anything, and builds each part once, when it
is first asked for. The checks and the bill of materials need no kernel.

The lettering is set in its fonts when it is first asked for, and checked then: loading a font is
asynchronous, and `design()` is not. In Node, importing `src/fonts-node.ts` loads them:
`scripts/kernel.mjs` does, for the tests and scripts, and so does each model that builds lettering,
for the `brep` CLI. The viewer's worker fetches them. Their closed forms in `src/volumes.ts` are
getters, asked for only where the lettering is built.

## Tests

`make test` runs every file in `tests/` with Node's test runner, each in its own process:

| File | Checks |
| --- | --- |
| `tests/pack.test.ts` | The rods against the cells, through both end plates and every cassette, their washers, disc springs and nuts, the same rods whichever end plates; the springs' load against DIN 2093's table, and pressed to the preload; the printed end plate's pockets, bands, ribs, corners and hand slot; the aluminium end plate, flat or machined, and its cap; each cassette round its cell and off the rods; the end plates, the cap and the cassette each printing without supports; the stack, and the shims making up a shorter one; nothing in the pack running into anything else; each looped busbar on its two terminals, the sides alternating, a nut on each stud; each terminal's pole, stud and plastic; the pads; each part's closed form; every pack check, passing and failing |
| `tests/battery-box.test.ts` | The frame, its pockets and its panels against the pack and the BMS; the rods and their nuts, washers and springs off the posts; the pack captive, on the bottom pocket's floor and under the middle plate on its pads, each end plate in its slot and the cassettes in the channel; aluminium end plates in the same box, pockets and rods; the columns, each post's ends seated in their rebates over its whole section out to the plates' edges and held by the fit, the BMS bay's posts' feet on the middle plate's face; each column's two bolts as long as the bill of materials has them, their tips apart and each a nut's thickness into the joiner between them, the joiner able to pass the whole column, clear of the plates and posts, fitted and exploded; a narrower joiner held from turning by its cover, the cover's fits, its cap and its bolt's hole, passing the whole column and printing without supports; each plate as it prints, nothing facing down off the bed but the middle plate's panel grooves' roofs and the outer plates' bridged counterbores; the BMS's bolts through its brackets, each nut held from turning in its pocket, its cable holes where its cables and the SB175's + cross the middle plate, its cables clear of the end plates; the heavy cables routed round the busbars as drawn, as long as their leads or cut to their routes, bent no tighter than they may, their lugs on their terminals, and as solids clear of everything round them; the SB175 hung under the top plate, its nose through the notched end panel, its housing clear of the BMS, its bolts through the plate and through it, their heads under the plate's face in their counterbores, each nut clamping its web; each panel locked into its posts; the hand grabs, their pockets probed to size, at 45° where they print with nothing to bridge, only their cups' ridges past the posts and clear of what is in the BMS bay, their ribs bearing on the top plate; the Bluetooth adapter held by the panel, its cap and its cup's thread, its button under the window, dropped into its cup from the bay with its plug down the slot, the cup's thread whole turns, the cap's clear of it across and along and turning out a pitch a turn, the panel and the cap printing without supports; each part's closed form, with either end plates, a threaded one to its spline's tolerance; every box check, passing and failing; the box, its pockets and its rods the same for a shorter stack; the bill of materials, for either end plates, a bolt in every terminal and lug |
| `tests/fuse.test.ts` | The fuse's size and its two joints, metal on metal; its holder off the terminal, the cassette, either end plate and the vent, and stopping against the cassette if it is turned; its lid kept on by the middle plate; all of it clear of the box and coming apart straight up; the holder and the lid printing without supports; every fuse check, passing and failing |
| `tests/bms.test.ts` | The BMS: its size, its brackets and their holes, its cables, its socket, its leads, its studs and its leads' lengths, its blocks, its fins |
| `tests/sb175.test.ts` | The SB175's housing: its size, its nose, its holes, their nut pockets and the web under them, its cavities and cable entries, its ribs, its polarity |
| `tests/lettering.test.ts` | An outline's area against the kernel's; a missing glyph, a line too long and one on a keep-out each refused; the figures the parameters make; each lettering filling its pocket flush, inside its window, the SB175's clear of its notch, its + on its + cable's side; each printed in its panel's first layers; `letteringDepth`, passing and failing |
| `tests/parts.test.ts` | The printed parts, with either end plates and the joiners' covers, are the models, counted as the bill of materials counts them, each inside the bed; the views and how they explode; an export |
| `tests/web.test.ts` | The viewer's form covers every parameter, grouped and documented; its links round-trip into `design()`. No kernel |

**Coverage ships with the change that needs it.** A new check adds a passing and a failing case; a
new cut or part adds a fit case built from the real geometry, and its closed form in
`src/volumes.ts` where it has one.

## Models and previews

Each `models/<name>.brep.ts` default-exports its shape, as it prints, and exports the `expected`
block `brep verify --check` asserts: its bounds, and its volume in closed form where it has one. A
model that exports `parts` is drawn by kind, and shows a bolt-on part where it goes.

`make render` draws each model with [`scripts/render.mjs`](../scripts/render.mjs): brepjs
tessellates each part and three.js renders it in headless Chrome — plates grey, posts steel blue,
panels tan, their lettering near-black, the cells yellow-green, the separators gold, the rods dim
grey, their washers, springs and nuts steel grey, the aluminium end plates bare metal, the pads
near-black, the BMS and SB175 dark red, and the heavy cables charcoal — through one camera fitted to
the model. A new model ships with its preview, referenced from the README, and is a printed part in
`src/parts.ts` unless it is a view, bought in, as the BMS is, or cut, as the aluminium end plates
are: `tests/parts.test.ts` fails until it is.

`make hero` draws the battery as built — the enclosed view, every panel in its groove — into
`media/hero.png`, the README's lead picture, with [`scripts/hero.ts`](../scripts/hero.ts). It is
drawn as the previews are, but to look made rather than drawn: each kind of part in a finish of its
own (`FINISHES`, typed so a new kind fails `make typecheck` until it has one), no edges, standing
on a bench under a key light and a sky. The picture is the average of many frames, each with the
key light moved within its disc, the sky's light from another direction and the camera shifted by
under a pixel; together they give soft shadows, the shade in every groove and smooth edges.
`FRAMES=16` gives a quick draft. The directions are a fixed sequence, so an unchanged battery gives
a byte-identical picture. Render it again when the outside of the battery changes.

## The viewer

[`web/`](../web/) is a static site, built with Vite, that builds the battery in the browser.

| File | Contents |
| --- | --- |
| `web/src/params.ts` | The form's fields, made from `defaults` and `frameParams`, and their groups; the doc comments they are explained by; the changes and the link that carries them |
| `web/src/worker.ts` | Registers the kernel, loads the lettering's fonts and builds the battery, off the page's main thread |
| `web/src/viewer.ts` | The three.js preview |
| `web/src/main.ts` | The page: the form, the views, the parts list, the bill of materials and the downloads |

**The form is made from the parameters**: every number, pair of numbers and switch in `defaults`
and `frameParams` (`src/battery-box.ts`) is a field, explained by the doc comment it is declared
with — in `src/battery-box.ts` or `src/pack.ts`; a comment carries down the members after it until a
blank line. A new parameter shows without touching the viewer, but `make test` fails until it is
documented and falls in a group (`web/src/params.ts`). A count takes whole numbers only: its name
ends in `Count`, `CountV` or `CountH`, or starts `postsAlong`. The frame's choices, such as its
fastening, are left to the source.

The worker loads occt-wasm, kept in the browser's Cache Storage between visits, and registers it, as
Rigframe leaves that to its caller; then the lettering's fonts, from `fonts/`. A build reports in
stages: `design()` and its bill of materials first, which need no kernel, so a `DesignError` shows
by the form at once; then the view (`src/parts.ts`), tessellated as `scripts/render.mjs` tessellates
it; then the printed parts, each written as STL or STEP when it is downloaded. A newer build drops
an older one between stages, and the battery last built is kept with what has been made of it, so a
change of view builds only what it hasn't yet. The exploded view spreads the parts as the models do
— the pack along its length, its rods' hardware off their ends and its busbars and pads up, the
box's plates up a gap a level with what rides on them, each joiner with what it lands in, the panels
out of their grooves — each part moved by `viewSpread` (`src/parts.ts`), without a rebuild.

The changes ride in the link, in the form's order, with the view:
`#stackLenMax=293&bmsBayHeight=70&view=enclosed`. A link edited by hand is tidied: names and values
the form doesn't take are dropped.

`batteryBox` is marked pure, so the page's bundle takes only the parameters from
`src/battery-box.ts`, and the geometry stays in the worker's.

Asset URLs in the build are relative, so `web/dist` serves from any path; `BASE_PATH` sets an
absolute base instead. [`.claude/launch.json`](../.claude/launch.json) runs the dev server (`web`)
and the built site (`web-dist`, after `make web-build`) in the desktop app's browser pane.

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push and pull request:
`make typecheck`, `make test`, `make verify` and `make web-build`.
[`.github/workflows/pages.yml`](../.github/workflows/pages.yml) builds the viewer on every push to
`main` and publishes it to GitHub Pages. Pages has to be turned on once, with GitHub Actions as its
source: the repository's Settings → Pages → Build and deployment.

## Conventions

The battery takes Rigframe's: see its
[conventions](https://github.com/macropin/rigframe/blob/main/docs/development.md#conventions).

- **The project's vocabulary**: the *pack* is the cells, each in its *cassette*, the separators and
  a *shim* at each end, the two *end plates* and the *rods*, a stack of *disc springs* under each
  rod's nut. An end plate is *printed*, its *bands* and *ribs* on its outer face and a *pocket*
  round each rod's nut, or *aluminium*, *flat* or *machined*, under a printed *cap*. A cassette has
  a *floor*, a *lip* over each of its cell's shoulders and a *sleeve* round each rod. A rubber *pad*
  lies on each cassette's lips and along each end plate's top. A cell's terminal is a *pole*, with a
  *stud* on it, in a stepped plastic *foot*. The *fuse* is on the pack's positive, its near tab on a
  *spacer*, in its *holder*: a *boss* under its far tab, a *rebate* round its walls for the *lid*,
  which has a *hood* over the far bolt and a *peg* at its other end. The pack sits in the *pack
  bay*, in the *pack pocket* cut into the bottom and middle plates: a *slot* for each end plate and
  a *channel* for the cassettes between them. The BMS is in the *BMS bay* above it. A *column* is
  one post position, a post in each bay, its ends seated in the plates' *rebates*; a *joiner* is a
  coupling nut, one narrower than its hex channel in a printed *cover*. The SB175 has a *nose* at its
  mating end, and behind it a *lobe* round each contact either side of the *web* that carries its
  mounting holes. The *lettering* is the *rating plate*, on the pack bay's end panel under the
  SB175, and the SB175's *marks*, on the panel above; each fills its pocket in its panel. Parameters
  are named by what they belong to: `cell…`, `stack…`, `cassette…`, `ep…` (the end plate), `rod…`,
  `packPocket…`, `fuse…`, `bms…`, `sb175…`.
- **Name the parameter, don't restate its value**, in comments and docs.
- **⚠ marks a measured value**: what was in hand, not a specification.
- **British spelling**: colour, centre, behaviour.
- **Every part is one valid solid**; a boolean that fragments it fails loudly. The lettering is
  the exception: a valid solid for each outline, as its letters stand apart.
