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
(`chamfered_slab`, `plate_pocket`, `plate()`) rather than reimplementing
rounded-rect-slab-with-fastener-holes geometry from scratch — see the header
comments in `battery-assembly.scad` and `lib/end_plate.scad`.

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

## Plate shape: bottom-aligned cell + terminal clearance on top

The plate's x (width) carries a derived `ep_margin` band on the LEFT and
RIGHT of the cell footprint, sized by the rod train (see "Rod layout" below —
the plate is exactly as wide as the rods' clearances demand, no wider). Its y
(height): the cell is **bottom-aligned** (sits flush with the plate's bottom
edge, no margin below it) and the plate extends `ep_terminal_clearance`
(25mm, configurable) further than the cell **only at the top**, for
terminals/busbars to clear:

```
ep_width  = cell_width + 2*ep_margin              ≈ 199.4mm
ep_height = cell_height_total + ep_terminal_clearance = 232.5mm

        ┌───────────────────────────────┐
        │        (terminal clearance)    │   <- ep_terminal_clearance (25mm)
        ├ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┤   <- y = cell_height_total (207.5mm)
        │                                │
        │        (cell footprint)        │
        │                                │
        └───────────────────────────────┘   <- y = 0, cell flush with plate edge
```

## Rod layout

Every rod's x position is fixed by an **exact 1.5mm clearance from the rod's
surface to the battery** (`rod_battery_clearance` — no more, no less; probed
geometrically from both sides: rods inflated by 1.45mm still miss the cells,
inflated by 1.55mm they hit). Inboard to outboard, the rod train is: cell
edge → 1.5mm air → rod surface → rod centre (`rod_diameter/2` = 3mm) →
nut/washer landing (`rod_nut_r` ≈ 6.35mm, the M6 nut's across-corners radius
incl. fit, + 2mm wall) → plate side edge. Both the plate margin and the rod
position derive from that sum, so they can't drift apart:

```
rod_inset    = rod_nut_r + 2                                  ≈ 8.35mm  (rod centre from plate edge)
ep_margin    = rod_inset + rod_diameter/2 + 1.5               ≈ 12.85mm (cell edge from plate edge)
rod_spacing  = cell_height_total / 4                           ≈ 51.9mm
rod_center_y = cell_height_total / 2                           = 103.75mm

        ┌───────────────────────────────┐
        │        (terminal clearance)    │
        │                                │
        ●        (cell footprint)       ●   <- y = rod_center_y + rod_spacing ≈ 155.6mm
        │                                │
        ●                               ●   <- y = rod_center_y            = 103.75mm
        │                                │
        ●                               ●   <- y = rod_center_y - rod_spacing ≈ 51.9mm
        │                                │
        └───────────────────────────────┘
      x≈8.35                      x=ep_width-8.35
```

The 3 rods in each side column are spaced one quarter of the cell's own
height apart, centred on the cell's own vertical middle
(`cell_height_total / 2`, since the cell is bottom-aligned at y=0);
`ep_terminal_clearance` only adds plate height *above* the cell, so it moves
neither the cell nor the rods (`lib/rods.scad`'s `rod_layout()`, the same
single-source-of-truth pattern as `openscad-modular-box`'s own
`post_layout()`).

The rods run in two columns down the plate's left/right sides (not a row along
the top/bottom): every rod's x stays fixed at `rod_inset` / `ep_width -
rod_inset`, so it clears the cell footprint on the x axis alone regardless of
its y — all 3 rods on each side sit inside the cell's own height range,
without any clearance penalty. `validate_assembly()` checks the top and bottom
rods' nut/washer landing area stays on the plate (doesn't run off the top/
bottom edge) for whatever `rod_spacing` you set.

M6 hardware: `rod_hole_d` = 6.6mm (clearance). Every hole is a **plain
clearance hole straight through the plate — no counterbore or nut pocket of
any kind**; the nut sits proud on the flat outer face (washer against the
plate, nut on the rod). `rod_nut_af` (11.0mm, M6 hex nut across-flats 10mm +
1mm fit) is kept only to size the ribs' keepout zone below — a flat, unribbed
landing area for the nut/washer to seat against, even without a pocket to sit
in.

## Manufacturing approach

The end plates are modelled as **3D-printed plastic, ribbed** — a 10mm slab
(`ep_thickness`) with a printed-in stiffening rib grid on the outer face: a
crosshatch of `ep_rib_count_v` (3) evenly-spaced vertical ribs and
`ep_rib_count_h` (7) evenly-spaced horizontal ribs (`ep_rib_thickness` /
`ep_rib_height`), matching `openscad-modular-box`'s "printable by design"
philosophy (ribs are plain walls off a flat face, no overhangs, prints flat
with no supports). The grid covers only the cell region: it runs from the
plate's bottom edge up to `ep_height - ep_terminal_clearance`, leaving the
terminal-clearance band at the top flat (the `rib_top_offset` parameter of
`end_plate()`). Every rib is clipped clear of each rod's nut/washer landing
area (see `lib/end_plate.scad`'s `end_plate_ribs()`) regardless of count, so
the grid density can be tuned freely without risking a rib colliding with a
hole or blocking a nut from seating flat.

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
| 1 | Daly Smart BMS | LiFePO4 4S 250A, 1A active balance, BT — second level, see "BMS bay" |
| 4 | M3 or M3.5 bolt + nut | BMS hold-down, through the middle plate's drilled pattern |
| 1 | Anderson SB175 | top-plate power connector — see "SB175 connector" |
| 2 | M6 bolt + nut | SB175 hold-down, through the top plate's drilled pattern |
| 12 | wall panel | 2.6mm (groove-derived), 6 per bay — see "Side panels" |

Run `make bom` to print the compression-assembly rows computed from the model
itself (`part="bom"`), so they can never drift from the geometry. The pack is
located inside the box by pockets cut into the box's own (thickened) bottom
and middle plates — see below — so there are no separate cradle parts. The
box frame's own hardware (per post column: 2 long M5 cap bolts, 2 M5 hex
joiners / coupling nuts, 1 M5 stud; 6 columns) is on top of this — see "BMS
bay" for the fastening scheme.

## Rendering

Depends on the vendored BOSL2 submodule inside `../openscad-modular-box/` (run
`git submodule update --init` there if you haven't already).

```sh
make previews   # render PNGs into images/
make stl        # render end-plate.stl, assembled-exploded.stl, pack-in-box.stl, pack-in-box-exploded.stl, middle-plate.stl, top-plate.stl
make bom        # print the bill of materials
make test       # render every part, check for valid/manifold STL output
```

`OPENSCAD` defaults to the local snapshot build; override with
`make OPENSCAD=openscad ...` to use a different binary.

Parts (`battery-assembly.scad`'s `part=` Customizer field): `assembled`,
`exploded`, `end_plate`, `cell`, `rod_clearance` (a fit-check — expected to
render empty; see `pack_rod_clearance_check()`), `bom`.

`pack-in-box.scad` has its own `pack_part=` switch (`assembled`/`exploded`/
`middle_plate`/`panels`/`collision_check`/`pocket_check`) and overrides
`openscad-modular-box`'s box parameters to
`box_width≈253.4, box_depth=339.5, box_height=305.5` (the
assembly rotated upright), `plate_thickness=16` (the stock 8mm + the 8mm pack
pocket, see below), `plate_corner_radius=20`, `post_size=25`,
`posts_along_depth=1` (a mid-span post on the long edges — the pack is heavy,
~23-25kg of cells + plates), and `post_fastening="joiner"` (hex coupling
nuts captured in the posts, see "BMS bay" below). `box_height`, bottom to top: bottom
plate (16) + pack bay (`ep_height - 2*pack_pocket_depth`, the pack seating
8mm into the bottom and middle plates' pockets) + middle plate (16) + BMS bay
(40) + top plate (16). `box_width` is the minimum that clears every post:
`ep_width + 2*(post_size + 2mm gap)` = `ep_width + 54` — unlike the depth,
the width genuinely has to carry the post clearance, since the corner posts
overlap the pack's y-range at both ends and the mid-depth posts overlap it at
mid-span, so the pack must clear all of them in x.

**`box_width` clears every post, so `box_depth` doesn't have to.**
`openscad-modular-box`'s posts sit flush with the plate edge, so a corner post
occupies a small `post_size`-square (25mm) footprint AT the corner — it only
collides with something if BOTH its x-range and y-range overlap that thing.
`box_width` is sized so the pack's x-range sits entirely clear of every
post's x-range, corner posts included. Once that's true, a post's y-range
stops mattering — it can sit at the exact same y as the pack's end plate and
still not collide, since their x-ranges never overlap. So `box_depth` only
needs to fit the pack's own length (`assembly_len` + `2*rod_protrusion`,
~320.5mm) plus two small margins (`pack_margin_low`/`pack_margin_high`, 9.5mm
each — sized so the pocket's end walls come out 8mm thick) — **not**
`2*post_size` on top of that. This is a real, checked claim, not just
reasoning: `part="collision_check"` renders `intersection(){ union()
place_posts(...); union() seated_pack(); }`, which must be EMPTY, and
`tests/run.py`'s `post_pack_clear` case runs it on every change. An earlier
pass gave `box_depth` its own post-clearance margin too (before `box_width`
was wide enough to make that unnecessary), landing at 390mm; keeping
`box_width` just wide enough to clear the posts lets `box_depth` drop to
339.5mm instead — the end plates sit right beside the corner posts (in y) and
2mm off the posts' inner faces (in x), rather than inset from them.

**A genuine OpenSCAD quirk, in case you touch this again:** when the outer
file reassigns a variable a library already defines (`box_depth`/`box_height`
default to values inside `box.scad`), OpenSCAD evaluates the override
expression **at the library's original definition site**, so it can only
reference variables already defined by that point in evaluation order.
`assembly_len`/`rod_protrusion`/`ep_height` from `battery-assembly.scad`
qualify (it's included before `box.scad`); this file's own
`pack_margin_low`/`_high` do not (defined after the include), and even
`box.scad`'s *own later variables* like `plate_thickness` do not (defined
below `box_depth`/`box_height` inside `box.scad`) — all of these silently
resolve to `undef`. Confirmed with isolated repros. Hence `box_depth` is a
hand-computed literal (`assembly_len + 2*rod_protrusion + pack_margin_low +
pack_margin_high` — recompute if you change any of those), and
`box_height`/`box_width` reference `ep_height`/`ep_width` but hardcode the
plate-thickness/pocket-depth/post-size contributions.

## Pack pocket

The box's plates are thickened from the stock 8mm to 16mm
(`plate_thickness=16`), and a pocket the size of the pack's footprint is cut
`pack_pocket_depth` (8mm) into the **bottom plate's top face** and the
**middle plate's underside** (`pocketed_plate()` in `pack-in-box.scad`, a
`difference()` on the stock `the_plate()` — the same customise-a-plate
pattern as the radio-go-box example). A full 8mm of solid plate remains
beyond each pocket floor. The pack seats 8mm into the bottom pocket and its
top edge seats 8mm into the middle plate's pocket, so once the box is rodded
together the pack is **fully captive on every axis** — no separate cradle
parts, nothing fastened to the frame.

The pocket is sized to the pack's true envelope at plate level: `ep_width` ×
`assembly_len` **plus the rib grids** — the end plates' stiffening ribs
protrude `ep_rib_height` (6mm) beyond each plate's outer face and start at
the plate's bottom edge, right down at pocket level (they stop
`ep_terminal_clearance` short of the top edge, so only the bottom pocket
actually receives them; the pocket footprint is kept identical on both plates
anyway, for one shared cut). This wasn't hypothetical:
the first cut covered only the end-plate faces, and a solid-intersection
check caught the ribs punching into the pocket's end walls. That check is now
permanent — `pack_part="pocket_check"` intersects the pocketed plates (and
the top plate) with the seated pack + BMS (must render EMPTY), and
`tests/run.py`'s `pocket_fit` case runs it on every change, alongside
`post_pack_clear` (both bays' posts vs the pack + BMS).

A `pack_pocket_clearance` (0.5mm per side) fit gap is applied all round —
laterally in the pocket footprint **and vertically**: the pocket-floor-to-
floor span exceeds the pack height by `2*pack_pocket_clearance`, so the pack
floats 0.5mm off each pocket floor rather than press-fitting with zero gap.
It drops in without force but can't rattle far.

## BMS bay (second level)

A second bay above the pack houses a **Daly Smart BMS, LiFePO4 4S 250A with
1A active balance and Bluetooth** — see **[BMS.md](BMS.md)** for the unit's
full details, electrical parameters, and critically the
**connection/disconnection order** (wrong balance-lead order destroys the
BMS). Dimensions measured from the actual unit (slightly larger than the
generic 221 × 130 × 32mm drawing in Daly's
[4S 250A datasheet](https://static.ticimax.cloud/37661/uploads/dosyalar/daly.pdf)):

| Dimension | Value | Model parameter |
|---|---|---|
| Width (incl. B+ / B- connectors) | 150 mm | `bms_width` |
| Body length | 225 mm | `bms_body_length` |
| Length clearance (allows cable bending) | 270 mm | `bms_clearance_length` |
| Thickness (incl. cooling fans) | 32 mm | `bms_thickness` |
| Mounting holes | 4x unthreaded, fit M3 or M3.5 | `bms_bolt_hole_d` = 3.7 |
| Hole spacing, across the width | 112 mm | `bms_hole_spacing_w` |
| Hole spacing, along the length | 184 mm | `bms_hole_spacing_l` |
| Hole offset from the battery-connector end | 8 mm | `bms_hole_end_offset` |

The hole pattern is aligned to the battery-connector end of the BMS: the near
pair sits 8mm from that end, the far pair 184mm further along, both pairs
centred across the width (112mm apart → 19mm in from each side). The middle
plate is **drilled with this pattern** (`bms_hole_cuts()` in
`pack-in-box.scad`) so the unit bolts straight down with M3/M3.5 bolts — the
nuts land in the pack bay's terminal-clearance zone, ~25mm above the cell
tops, clear of everything.

### Cable pass-throughs

The middle plate also carries three **Ø22mm cable holes**
(`bms_cable_hole_cuts()`) routing the BMS cables down into the pack bay. All
three sit in clear plate **past the BMS bolt holes** — a 22mm hole won't fit
in the 8mm gap between the near bolt row and the body edge, so they go beyond
the body ends — over the cells' terminal-clearance zone, and clear of the
seated pack's end plates, the rod holes and the pocket walls:

| Hole(s) | Ø | Position (middle-plate x, y) | Notes |
|---|---|---|---|
| 2x power (B- / P-) | 22 mm | (70.7, 32.25) & (182.7, 32.25) | past the connector ("bottom") end; symmetric about centre, aligned with the bolt columns |
| 1x balance | 22 mm | (86.7, 297.25) | past the far ("top") end, offset left |

The two power holes sit **equidistant from the centreline, aligned with the
BMS bolt-hole columns** (`box_width/2 ± bms_hole_spacing_w/2`), so each power
cable drops straight down alongside its nearest mounting bolt, and are set
back further from the body than the balance hole. The balance loom takes the
far end on the left. All three are Ø22. Sizes and positions are parametric
(per-hole diameter, setbacks from the body edges, the balance offset) — see
the `[BMS cable holes]` block in `pack-in-box.scad`.

Because the BMS is 32mm thick, **a 30mm bay would not fit it** — the bay
height (`bms_bay_height`, configurable) defaults to **40mm**: 32mm for the
unit plus 8mm of airflow over its fans. The BMS lies flat on the middle
plate, long axis along the box depth (its body does *not* fit across the
width — only ~203.4mm is clear between the mid-depth posts), centred both
ways with the connector end facing low y, drawn as a red reference block
(`seated_bms()`). The 270mm cable-bend clearance fits: the bay interior
between the corner posts is `box_depth - 2*post_size` = 289.5mm.

The two-level stack follows `openscad-modular-box`'s documented "unequal
bays" recipe: the pack bay and BMS bay have different post lengths (a local
`place_posts_h()` mirrors the library's `place_posts()` with an explicit
height), and the middle plate is the library's `middle` role (a plain
through-hole at every column).

**Fastening: `post_fastening="joiner"`.** Every post carries a full-height
hex cut capturing an M5 **hex joiner (coupling nut)**, and cap bolts thread
into the joiners through the plates — so **both outer plates carry plain
round head counterbores** (no hex nut rebates anywhere on the outer faces;
the hexes live inside the posts). Per column, bottom to top: a cap bolt up
through the bottom plate into bay 1's joiner, a short M5 stud through the
middle plate's plain hole coupling bay 1's joiner to bay 2's, and a cap bolt
down through the top plate into bay 2's joiner. The stud is the two-bay
extension of the library's single-bay joiner scheme — bolting the middle
plate from both faces instead would put two bolts on the same axis inside it,
where they'd collide (the same reason plain blind bolting can't do a middle
plate at all). Hardware per column: 2 long M5 cap bolts, 2 joiners
(`joiner_across_flats` = 8mm AF, i.e. standard M5 coupling nuts), 1 stud.

## SB175 connector (top plate)

An **Anderson SB175** high-current connector mounts on the top plate's outer
face, at the same (low-y) end as the BMS leads below. Dimensions from
Anderson's official
[DS-SB175 datasheet](https://www.thunderstruck-ev.com/images/Anderson%20SB-175%20Data%20Sheet.pdf):
housing **79.5 × 53.1 × 28.6mm** (133.6mm overall with contacts), **2×
Ø6.6mm (0.26") mounting holes** on the housing's long-axis centreline,
**28.6mm (1.13") apart**, the first **11.2mm (0.44")** from the mating face.

The top plate is drilled to match (`sb175_hole_cuts()` / `top_plate()` in
`pack-in-box.scad`), the connector centred in x with its mating face 10mm in
from the low-y plate edge (`sb175_edge_margin`):

| Hole(s) | Ø | Position (top-plate x, y) | Notes |
|---|---|---|---|
| 2x mounting | 6.6 mm | (126.7, 21.2) & (126.7, 49.8) | matches the housing's own holes; M6 bolts |
| 1x cable | 22 mm | (126.7, 114.5) | behind the body (ends y=89.5), toward mid-plate |

The two M6 mounting bolts land in the BMS bay's free zone **in front of** the
BMS body (which starts at y=57.25), clear of it. Note the Ø22 cable hole sits
over the BMS body, so the SB175's cables route sideways in the 8mm air gap
above the unit toward its terminals — if you'd rather keep that gap clear for
the fans, offset the hole in x past the BMS's 150mm-wide body (any mid-plate
y position is over the BMS, so x is the axis with room). The connector is
drawn as a grey reference block (`seated_sb175()`); render the drilled plate
alone with `pack_part="top_plate"` or `make top-plate.stl`.

## Side panels

All four walls carry panels via the library's groove system
(`panel_seats_in_posts` + all four `groove_*` flags): every plate face and
post is grooved (`panel_groove_width` 3mm, `panel_groove_depth` 4mm, panel
thickness derived from the groove minus clearance, so panel and groove can
never disagree). Each bay gets its own panel set sized to that bay's height
(`place_bay_panels()` — the library's own `place_panels()` assumes equal
bays), with the mid-depth posts bisecting the left/right walls into two
segments per bay: 6 panels per bay, 12 total.

**The committed previews show the grooves, not the panels** — the
`show_side_panels` toggle (default `false`) keeps the panels out of the
composed views so they don't hide the frame. The exploded preview turns them
on with `side_panel_offset=70`, sliding each panel 70mm out along its wall's
normal so all 12 float clear off to the sides. Render the seated panel set on
its own with `pack_part="panels"`. The collision check always includes the
panels seated (independent of the display toggle), so a panel-vs-pack/BMS
clash can't hide behind the preview setting.

## Not built in this pass

`pack-in-box.scad` is a **fit-check**, not a finished, wired enclosure:

- No terminal/busbar access cutouts in the box panels.

The middle plate now carries the BMS mounting holes *and* the three cable
pass-throughs (see "BMS bay" above), so the pack-to-BMS wiring route is
modelled. A terminal/busbar access cutout in the walls is a natural follow-up
once the physical parts are printed and test-fitted.
