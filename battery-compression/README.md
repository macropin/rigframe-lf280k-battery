# battery-compression

A parametric OpenSCAD model of the compression assembly for the 4x EVE LF280K
pack described in the [repo root README](../README.md): two end plates clamp the
4-cell stack (side by side along the cells' 72mm thickness, with 0.5mm yellow
fibreglass separators between cells and on both outer faces) in compression,
held together by 6 M6 threaded rods. `pack-in-box.scad` then shows that assembly
fitted inside an appropriately-sized instance of the sibling
[`openscad-modular-box`](../openscad-modular-box/) library, as a dimensional
fit-check.

This project consumes `openscad-modular-box`'s lower-level modules directly
(`chamfered_slab`, `plate_pocket`/`nut_pocket_void`, `plate()`) rather than
reimplementing rounded-rect-slab-with-fastener-pockets geometry from scratch —
see the header comments in `battery-assembly.scad` and `lib/end_plate.scad`.

## Engineering basis

Pulled directly from EVE's official LF280K product specification (see the repo
root README for the full cell dimension table):

- **Terminals and the vent live entirely on the cell's top face**, not on the
  large flat faces the end plates clamp. This means the end plates and the 6
  rods have no terminal/vent keepout to worry about on the clamped faces
  themselves — the only geometric constraint is that every rod must run
  **outside** the 173.7 x 207.5mm cell footprint along the whole stack, which
  the rod layout below guarantees by construction.
- EVE's own datasheet specifies **300±20 kgf (~2.94kN)** as its fixture clamp
  force for thickness measurement — used here as the target total stack preload.
  That load is reacted in series through the stack (not summed per cell) and
  splits across 6 rods (~490N/rod), well within M6 capacity — so **end-plate
  bending stiffness**, not rod strength, is the design driver.

## Rod layout

A single `ep_margin` (20mm) defines a uniform margin band around the cell
footprint on all 4 sides; each of the 6 rod holes sits at the midpoint of its
local band — 10mm from the plate edge, 10mm from the cell edge — so the plate
size and the hole positions can never drift apart (`lib/rods.scad`'s
`rod_layout()`, the same pattern as `openscad-modular-box`'s own
`post_layout()`):

```
ep_width   = cell_width + 2*ep_margin        ≈ 213.7mm
ep_height  = cell_height_total + 2*ep_margin ≈ 247.5mm
rod_inset  = ep_margin / 2                   = 10mm

        ┌───────────────────────────────┐
        ●                               ●   <- y = ep_height - 10
        │                                │
        ●        (cell footprint)       ●   <- y = ep_height/2
        │                                │
        ●                               ●   <- y = 10
        └───────────────────────────────┘
      x=10                        x=ep_width-10
```

The rods run in two columns down the plate's left/right sides (not a row along
the top/bottom): every rod's x stays fixed at `rod_inset` / `ep_width -
rod_inset`, so it clears the cell footprint on the x axis alone regardless of
its y — the middle rod on each side sits at `y = ep_height/2`, inside the
cell's own height range, without any clearance penalty.

M6 hardware: `rod_hole_d` = 6.6mm (clearance), `rod_nut_af` = 11.0mm (M6 hex nut
across-flats 10mm + 1mm fit, mirroring `box.scad`'s own nut-pocket convention).

## Manufacturing approach

The end plates are modelled as **3D-printed plastic, ribbed** — a 10mm slab
(`ep_thickness`) with a printed-in stiffening rib grid on the outer face: a
crosshatch of `ep_rib_count_v` (3) evenly-spaced vertical ribs and
`ep_rib_count_h` (6) evenly-spaced horizontal ribs (`ep_rib_thickness` /
`ep_rib_height`), matching `openscad-modular-box`'s "printable by design"
philosophy (ribs are plain walls off a flat face, no overhangs, prints flat
with no supports). Every rib is clipped clear of each rod's nut-pocket boss
(see `lib/end_plate.scad`'s `end_plate_ribs()`) regardless of count, so the
grid density can be tuned freely without risking a rib colliding with a hole.

**Caveat:** a 10mm ribbed FDM plate is a reasonable fit-check / prototype
fixture, but continuously reacting ~2.94kN over a ~228mm span for the pack's
service life is genuinely marginal for printed plastic (creep under sustained
load, layer-adhesion strength being a fraction of bulk strength across layer
lines). The model is parametric enough that swapping to a thinner
machined/laser-cut plate (aluminum or plywood) later is a parameter change, not
a redesign: set `ep_rib_count_v = ep_rib_count_h = 0` and reduce `ep_thickness`.

## Bill of materials

| Qty | Part | Notes |
|----:|------|-------|
| 2 | end plate | 3D-printed, `ep_thickness`mm, ribbed |
| 4 | cell | EVE LF280K, customer-supplied |
| 5 | separator | 0.5mm yellow fibreglass sheet |
| 6 | M6 threaded rod | ~320.5mm (`assembly_len + 2*rod_protrusion`) |
| 12 | M6 hex nut | 2 per rod |
| 2 | cradle rail | printed, `box.scad`'s bottom plate + `pack_cradle()` (pack-in-box.scad only) |
| 1 | cradle end-stop | printed, same as above |

The rows above the line are from `make bom` (`battery-assembly.scad`, `part="bom"`).
The cradle rows are `pack-in-box.scad`-only geometry and aren't in that report.

Run `make bom` to print this computed from the model itself (`part="bom"`),
so it can never drift from the geometry.

## Rendering

Depends on the vendored BOSL2 submodule inside `../openscad-modular-box/` (run
`git submodule update --init` there if you haven't already).

```sh
make previews   # render PNGs into images/
make stl        # render end-plate.stl, assembled-exploded.stl, pack-in-box.stl
make bom        # print the bill of materials
make test       # render every part, check for valid/manifold STL output
```

`OPENSCAD` defaults to the local snapshot build; override with
`make OPENSCAD=openscad ...` to use a different binary.

Parts (`battery-assembly.scad`'s `part=` Customizer field): `assembled`,
`exploded`, `end_plate`, `cell`, `rod_clearance` (a fit-check — expected to
render empty; see `pack_rod_clearance_check()`), `bom`.

`pack-in-box.scad` has its own `pack_part=` switch (`assembled`/`exploded`/
`collision_check`) and overrides `openscad-modular-box`'s box parameters to
`box_width=278, box_depth=390, box_height=290` (the assembly rotated upright),
`plate_corner_radius=20`, `post_size=25`, `posts_along_depth=1` (a mid-span
post on the long edges — the pack is heavy, ~23-25kg of cells + plates).

**These margins are sized to clear the frame's own posts, not just the pack.**
`openscad-modular-box`'s posts sit flush with the plate edge, so the corner
posts occupy a `post_size`-wide (25mm) strip at every edge, and the
`posts_along_depth=1` post adds two more mid-span on the left/right edges. A
first pass sized the box from the pack's footprint alone (+15-20mm) without
checking that against the post footprints — `part="collision_check"` (an
actual solid `intersection()` of the posts against the seated pack + cradle,
not just a bounding-box comparison) caught a real ~8.85mm overlap on both
axes. `tests/run.py`'s `post_pack_clear` case renders this and asserts it's
empty, so this can't silently regress.

**Why `box_depth` (390mm) can't get much smaller.** `box_depth` is the pack's
long axis, and it's lower-bounded by the pack's own length (`assembly_len`,
~310.5mm: 2 end plates + the cell stack) PLUS the corner posts (25mm) that sit
at BOTH ends of this axis — a tax that's unavoidable *as long as the cells
stand upright*. `rod_protrusion` (battery-assembly.scad) was trimmed from
15mm to 5mm to shrink this as far as reasonably possible while keeping that
orientation — 5mm is a real minimum, not an eyeballed cut: the rod's nut is
already recessed `rod_nut_depth` (5mm) INTO the plate via its pocket, so
`rod_protrusion` is only the witness thread beyond the nut/plate face, not
length the nut needs to sit on. Getting the longest dimension under ~340mm
would require putting the pack's long axis along `box_height` instead (no
corner-post tax there), but that means laying the cells on their side
(terminals/vent facing sideways rather than up) — not done here without
confirming that trade-off first.

## Cradle

Two lip rails run the pack's full length just outside its side edges
(`cradle_wall`-thick, `cradle_height` tall, `cradle_clearance` fit gap),
restraining lateral (x) sliding, plus a centred end-stop tab
(`cradle_stop_width` x `cradle_stop_len`) at the low-y end, restraining gross
lengthwise (y) sliding in that direction. Both are plain printed geometry
(`pack_cradle()` in `pack-in-box.scad`), not fastened to the frame — they rely
on the existing post positions for clearance, not on reusing the posts' own
bolt holes (those are already committed to fastening the posts to the plate).

**Not a full restraint:** the end-stop only blocks one direction along the
long axis — the open end still needs a strap, bracket, or the box's own
wiring/BMS harness to stop the pack sliding back out under vibration. See
"Not built in this pass" below.

## Not built in this pass

`pack-in-box.scad` is a **fit-check**, not a finished, wired enclosure:

- No terminal/busbar access cutouts in the box panels.
- No restraint at the cradle's open end (see "Cradle" above) — only one end of
  the long axis is blocked.

Both are natural follow-ups once the physical end plates and box are printed
and test-fitted.
