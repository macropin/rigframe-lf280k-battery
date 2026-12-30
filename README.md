# Rigframe LF280K battery

**A rugged 4S LiFePO4 battery built on [Rigframe](https://github.com/macropin/rigframe): four EVE
LF280K cells, each in a printed cassette, clamped between two end plates, printed or aluminium, by
six M6 rods on disc springs, seated in pockets in a two-bay box, with a MEGA fuse on their positive
terminal, a Daly smart BMS in the bay above them, an Anderson SB175 hung under the lid and a hand
grab in each long side to lift it by.**

A whole build, with Rigframe used as a library: every part, a check on every placement, fit cases
and a bill of materials. [Open it in the
browser](https://macropin.github.io/rigframe-lf280k-battery/) to turn it over, set its measurements
to the cells and BMS in hand, and download every part to print.

![The battery as built, standing on a bench: a charcoal frame of three plates and rounded corner posts, grey wall panels in both bays, the SB175's red nose out through the BMS bay's end panel between a + and a –, the rating plate lettered in charcoal on the pack bay's end panel below it, a hand grab in each of the BMS bay's side panels, and the column bolts' heads in the top plate's counterbores](media/hero.png)

| Assembled | Exploded |
| --- | --- |
| ![The battery assembled: the pack seated in the bottom plate's pocket, six posts up to the middle plate, the BMS on the middle plate in a shorter bay above, the SB175 hung under the top plate and its cables running from it over the BMS, the column bolts' heads in the outer plates' counterbores](media/assembled.png) | ![The battery exploded: the plates and both bays' posts spread apart, the column bolts home in the outer plates and up into the posts, the BMS riding with the middle plate, the SB175 hung under the top plate, and the twelve wall panels slid out of their grooves, one notched for the SB175's nose and lettered with its polarity, the one under it with the rating plate, and the BMS bay's four side panels each with a hand grab](media/exploded.png) |

Everything is built from the parameters in [`battery-box.ts`](src/battery-box.ts); the pack —
cells, cassettes, separators, end plates and rods — is in [`pack.ts`](src/pack.ts).

<details>
<summary><b>Contents</b></summary>

- [Status](#status)
- [Rugged, within reason](#rugged-within-reason)
- [The parts](#the-parts)
- [The viewer](#the-viewer)
- [Building it](#building-it)
- [The cells](#the-cells)
- [The pack](#the-pack)
- [The fuse](#the-fuse)
- [The box](#the-box)
- [Fastening](#fastening)
- [The pack pocket](#the-pack-pocket)
- [The BMS bay](#the-bms-bay)
- [The SB175](#the-sb175)
- [The wiring](#the-wiring)
- [The panels](#the-panels)
- [The lettering](#the-lettering)
- [The Bluetooth adapter](#the-bluetooth-adapter)
- [Measure before you print](#measure-before-you-print)
- [Checks and tests](#checks-and-tests)
- [How it is built](#how-it-is-built)
- [This repository](#this-repository)

</details>

## Status

**Designed and checked, not yet built.** Every part is modelled, every placement is checked and
the tests pass, but nothing has been printed, cut or assembled: no fit here is proven in the hand.

- **Done**: the pack, its fuse, the box, the BMS bay, the SB175, the wiring, the lettering and the
  Bluetooth adapter's holder, each modelled and checked; the bill of materials, its lengths worked
  out from the geometry; the viewer.
- **Measured off photographs and listings, not callipers** (⚠): the BMS, its leads and the
  Bluetooth adapter. **Assumed** (⚠): the studs on the cells' terminals, which EVE does not make,
  and the SB175's lugs. Measure the units in hand before printing what fits them
  ([Measure before you print](#measure-before-you-print)).
- **Untried in print**: the pockets round the pack, the posts in their rebates, the panels' lips in
  their grooves, the joiners in their channels, the Bluetooth adapter's cap in its cup, the fuse in its holder, the hand grabs
  under the battery's weight, and a printed end plate under the preload. Print the middle plate, a
  cassette, and the BMS bay's far end panel and its cap first.
- **Set the BMS up before its first charge**, to agree with the rating plate
  ([docs/bms.md](docs/bms.md#set-it-up-before-the-first-charge)).
- **Left out of the design**: an access cut in the walls for the terminals or busbars, easier to
  place once the parts are printed and fitted; and an end panel that is the end plate itself.

## Rugged, within reason

**The battery is made as rugged as it can be without going overboard.** It is lifted by its grabs,
carried and moved about, over 20 kg of it, so nothing in it should work loose or chafe, and a
knock should fall on the frame, not on the cells, the BMS or the cables. Between two ways of doing
something, take the tougher one, unless it costs much more in weight, print time, or trouble to
build and take apart.

- **Everything inside is held.** The pack is captive in its pockets on every axis, each end plate
  in a slot of its own, the middle plate bearing down on it through rubber pads
  ([The pack pocket](#the-pack-pocket)); each cell stands in a cassette on the rods, which holds it
  down and keeps the rods off it, and disc springs under the nuts keep the preload on
  ([The pack](#the-pack)). The BMS is bolted to the middle plate, the SB175 to the top plate, and
  the Bluetooth adapter is held in its cup by a cap screwed down onto it.
- **The frame carries the load.** Each column is screwed together end to end through its joiner
  ([Fastening](#fastening)), with a mid-span post each long side for the pack's weight. A hand grab
  bears on the top plate, which takes the lift into the columns, and each panel's lips hold its
  two posts together ([The panels](#the-panels)).
- **Nothing stands proud to catch.** The SB175's nose is flush with the box's end, the Bluetooth
  adapter sits behind its panel, its button under a window; the column screws' heads and the
  SB175's bolts' sit in counterbores, and the hand grabs are pockets.
- **Every cable has a route**, clear of everything round it and bent no tighter than it may
  ([The wiring](#the-wiring)).

**Its weak spots**: each cassette's wall between a rod and its cell is thin, `rodBatteryClearance`
less the hole's play and `cassetteClearance`; a printed end plate creeps under the preload,
which the springs follow but do not stop: aluminium end plates are the fix; and the springs take
up little of the stack's growth before they go flat, the bill of materials says how much
([The pack](#the-pack)).

## The parts

Each printed part is a `.brep.ts` with an `expected` block, verified against it. Every part fits
the bed of a Bambu Lab H2S, 340 × 320 × 340 mm (`bed` in [`parts.ts`](src/parts.ts)); the plates,
the longest, are kept to it by `packMarginLow` and `packMarginHigh`.

| Model | Qty | What it is |
| --- | ---: | --- |
| [`end-plate`](models/end-plate.brep.ts) | 2 | The pack's compression plate, ribbed on its outer face, a pocket round each rod's springs and nut — print ribs up. Not with aluminium end plates |
| [`end-plate-cap`](models/end-plate-cap.brep.ts) | 2 | Only with aluminium end plates (`epAluminium`): over each one's top band, where the middle plate's pocket holds it — print it on its top |
| [`cassette`](models/cassette.brep.ts) | 4 | Holds a cell on the rods: its floor under the cell, a lip over each shoulder, a sleeve round each rod — print it on its end |
| [`fuse-holder`](models/fuse-holder.brep.ts), [`fuse-lid`](models/fuse-lid.brep.ts) | 1, 1 | Round the fuse on the pack's positive, and its lid, kept on by the middle plate — print each as modelled, in a plastic that takes heat ([The fuse](#the-fuse)) |
| [`bottom-plate`](models/bottom-plate.brep.ts) | 1 | The pack pocket and the posts' rebates in its top face; the column heads counterbored underneath, each counterbore's roof bridged ([Fastening](#fastening)) — print it as modelled, counterbores on the bed |
| [`middle-plate`](models/middle-plate.brep.ts) | 1 | The pack pocket and the pack bay posts' rebates underneath; a hex hole at each column for its joiner to pass; the BMS's mounting holes, each with a hex pocket for its nut, and its cable holes — print it as modelled: turned over from how it sits, pocket up |
| [`top-plate`](models/top-plate.brep.ts) | 1 | The posts' rebates underneath; the column heads counterbored on top, and the two holes the SB175 hangs from, counterbored for its bolts' heads, each counterbore's roof bridged — print it as modelled: turned over from how it sits, counterbores on the bed |
| [`post`](models/post.brep.ts), [`mid-post`](models/mid-post.brep.ts) | 4, 2 | The pack bay's rounded corner posts and its mid-span posts, one each long side |
| [`bms-post`](models/bms-post.brep.ts), [`bms-mid-post`](models/bms-mid-post.brep.ts) | 4, 2 | The same two posts at the BMS bay's height, rebated at the top only |
| [`joiner-cover`](models/joiner-cover.brep.ts) | 6 | Only with joiners narrower than their channel (`joinerCover`): over each one, to fill the channel round it ([Narrower joiners](#narrower-joiners)) — print it on its cap, with Arachne walls |
| [`pack-end-panel`](models/pack-end-panel.brep.ts), [`pack-rating-panel`](models/pack-rating-panel.brep.ts), [`pack-side-panel`](models/pack-side-panel.brep.ts) | 1, 1, 4 | The pack bay's wall panels: the end panel under the SB175 pocketed for the rating plate |
| [`bms-end-panel`](models/bms-end-panel.brep.ts), [`bms-sb175-panel`](models/bms-sb175-panel.brep.ts), [`bms-side-panel`](models/bms-side-panel.brep.ts) | 1, 1, 4 | The BMS bay's wall panels: the end panel at the connector end notched for the SB175's nose and pocketed for its marks, the one at the far end with a window over the Bluetooth adapter and its threaded cup behind — print it on its outer face, the cup up — and each side panel with a hand grab, ribbed up to the top plate |
| [`pack-rating-lettering`](models/pack-rating-lettering.brep.ts), [`bms-sb175-lettering`](models/bms-sb175-lettering.brep.ts) | 1, 1 | The rating plate and the SB175's marks, each filling its pocket in its panel flush — print each with its panel, in a second colour ([The lettering](#the-lettering)) |
| [`bt-cap`](models/bt-cap.brep.ts) | 1 | Screwed into the Bluetooth adapter's cup, down onto the adapter's back — print it on its bottom face, its grip up |
| [`aluminium-end-plate`](models/aluminium-end-plate.brep.ts), [`machined-end-plate`](models/machined-end-plate.brep.ts) | — | Cut, not printed: the optional aluminium end plates, flat from 8 mm sheet (preferred) or machined from 12 mm plate ([The end plates](#the-end-plates)) |
| [`bms`](models/bms.brep.ts) | — | Bought in: the BMS, modelled to place it and its cables |
| [`pack`](models/pack.brep.ts), [`pack-aluminium`](models/pack-aluminium.brep.ts), [`pack-exploded`](models/pack-exploded.brep.ts) | — | Views: the pack, with printed end plates and with flat aluminium ones, and the pack spread along its length |
| [`fuse-exploded`](models/fuse-exploded.brep.ts) | — | View: the fuse in its holder on the first cell, pulled apart |
| [`assembled`](models/assembled.brep.ts), [`exploded`](models/exploded.brep.ts) | — | Views: the battery, panels left out so the frame shows; and spread apart, panels, bolts and joiners and all |

## The viewer

A page that builds the battery in the browser, in [web/](web/), published at
[macropin.github.io/rigframe-lf280k-battery](https://macropin.github.io/rigframe-lf280k-battery/):
a 3D preview of the pack, the frame, the fitted box and the box enclosed, together or exploded; a
form for every parameter, each with its documentation from the source; and every printed part to
download as STL or STEP, with the bill of materials. A change that fails a placement check shows
its message by the form instead of a preview. The battery is built in the browser, so nothing is
uploaded, and the changes ride in the link.

```bash
make web
```

`make web-build` type-checks it and builds a static site into `web/dist`; every push to `main`
publishes it to GitHub Pages. See [development.md](docs/development.md#the-viewer).

## Building it

Requires Node 24+. Rigframe comes from its GitHub repository, built as it installs:

```bash
make install
```

```bash
make verify
```

```bash
make render
```

```bash
make hero
```

```bash
make export
```

```bash
make test
```

```bash
make bom
```

`make` lists every target. `MODEL=<name>` picks one part (`make export MODEL=middle-plate`).
`export` writes STEP and STL into `out/<name>/`. The bill of materials counts every part
and fastener from the layout, and works out the rods', the frame's screws' and the SB175's cables'
lengths from the geometry — which is why no length is written here.

## The cells

EVE LF280K, 3.2 V 280 Ah, from EVE's product specification (LF280K-72174, version B, 2021-03-23):

| Dimension | Value | Parameter |
| --- | ---: | --- |
| Width | 173.7 ± 0.5 mm | `cellWidth` |
| Thickness | 72.0 ± 1.0 mm | `cellThickness` |
| Height, total (with terminals) | 207.5 ± 0.5 mm | `cellHeightTotal` |
| Height, body only | 204.6 ± 0.5 mm | `cellHeightBody` |
| Tab distance | 123.0 ± 0.3 mm | `cellTabDistance` |
| Each terminal's plastic foot, across and over its tips | 27.4, 33.9 mm | `cellTerminalD`, `cellTerminalLen` |
| Its pole, flat on top | 16 mm | `cellPoleD` |
| Torque on a terminal, at most | 6 N·m | `cellTerminalTorque` |
| ⚠ The stud on each pole, its thread and its height | M6, 13 mm | `cellStudD`, `cellStudHeight` |
| Weight | 5.42 ± 0.3 kg | `cellWeightKg` |

The cells stack face to face along their thickness, with a 0.5 mm yellow fibreglass separator
between each pair and on both outer faces (`stackSeparatorT`): four cells and five separators,
290.5 mm. The terminals and the vent are all on the cells' top face, none on the faces the end
plates clamp.

**A terminal is stepped**: the pole stands a little over the plastic round it, so what is bolted on
bears on the pole alone. ⚠ **The studs are not EVE's**: its cells have flat poles, and the seller
welds the studs on. A cell tapped instead takes a stud screwed in. Everything on a terminal is held
by a nut on its stud.

## The pack

| The pack | With aluminium end plates | Spread along its length |
| --- | --- | --- |
| ![The pack: four cells in their cassettes between two ribbed printed end plates, six rods through both plates and every cassette, a nut on each rod's end in a pocket in the plate's side band, a hand slot through each end plate's top band, a looped copper busbar across each joint, a nut on each terminal's stud, and black rubber pads on the cassettes' lips and along the end plates' tops](media/pack.png) | ![The same pack with flat aluminium end plates, each under a grey printed cap over its top band, the nuts on the plates' flat outer faces](media/pack-aluminium.png) | ![The pack spread along its length: an end plate, the cells, separators and cassettes, the other end plate, the rods between them, each rod's washer, disc springs and nut pulled off its ends, and the busbars, their nuts and the pads lifted off the top](media/pack-exploded.png) |

EVE's datasheet clamps a cell at 300 ± 20 kgf to measure its thickness: that is the pack's
target preload (`stackPreloadKgf`). It is carried through the stack in series and shared by six
rods, about 490 N each, well inside an M6's capacity — so the end plates' stiffness, not the rods'
strength, is what the design is driven by. Each rod carries a washer, `rodDiscCount` disc springs
stacked alternately and a nut at each end (`rodWasherD`, `rodDiscD`, `rodNutAf`, all drawn), and
stands `rodProtrusion` proud of its landing, so it reaches through the nut. Every rod hole is a
plain clearance hole.

**The springs set the preload.** An M6 nut takes too little torque at this load to set it by, so
the springs are the gauge: their load at a press is DIN 2093's (`rodPreload` in
[`pack.ts`](src/pack.ts)), and the bill of materials gives the height the springs under each nut
stand at under the preload. Tighten the nuts evenly, a little at a time round the plate, until
they do: measure over the washer, springs and nut, less the washer and the nut. The springs then
keep the preload on as anything creeps and the cells breathe, but only until they go flat: the
bill of materials gives how much more of the stack's growth they take up, and the clamp then.
Past that the end plates and the rods take it. The check refuses a preload that presses them past
three quarters flat, beyond where their load follows the formula.

**The stack is always made up to its longest.** The box, its pockets and the rods are sized for
the longest stack between the end plates (`stackLenMax`). A shorter one is made up to it by a shim
at each end, a spare separator or as many as it takes: the bill of materials gives the thickness.
So the end plates stand in the same place, and the rods are the same length, whatever the cells:
the box can be printed and the rods cut before the cells are in hand. To leave room for a cell
that swells, or a thicker replacement, set `cellThickness` a little over what you measure.

**Each cell stands in a cassette on the rods.** A printed tray round the cell's sides and
underside: its floor under the cell (`cassetteFloor`), a lip over each shoulder (`cassetteLip`),
short of the terminals, and a sleeve round each rod, so no rod can rub through a cell's wrap. The
cell has `cassetteClearance` beside its walls and under its lips. Each cassette is `cassetteEnd`
short of its cell's faces at each end, so it never takes the preload: the end plates bear on the
cells, through the separators and shims, never on the cassettes. In the box the cassettes stand
in the bottom plate's pocket and the middle plate bears down on a rubber pad over each lip: the
plates hold the cells up and down, and the cassettes hold them across, off the rods. Print each
on its end, as modelled.

| Cassette | Cap, for an aluminium end plate |
| --- | --- |
| ![The cassette as it prints, on its end: a floor and two walls, a sleeve round each of the three rods down each wall, and a lip standing out over each of the cell's shoulders at the walls' far edges](media/cassette.png) | ![The cap as it prints, on its top: a channel the end plate's width, its two walls standing up, cut down between them where the end plate's hand slot passes](media/end-plate-cap.png) |

**The end plate is as wide as the rods need.** Across the plate, from the cell's edge outwards:
`rodBatteryClearance` of air, the rod, then the nut's landing — its across-corners radius from
`rodNutAf` and a `rodNutWall` round it — to the plate's edge. The plate's margin and the rods'
inset are both worked out from that one sum, so they cannot drift apart. Up the plate, the cell
stands on its cassette's floor, and the plate runs `epTerminalClearance` above the cell's
terminals for the busbars to clear. A hand slot through its top band (`epSlotWidth`,
`epSlotHeight`) lifts the pack by.

**The rods run down the plate's two sides**, three a side, `rodSpacing` apart and centred on the
cell's height (`rodLayout` in [`pack.ts`](src/pack.ts)). Each lands `epThickness` out from its
plate's inner face, printed or aluminium alike: that is what lets the end plates swap on the same
rods.

**Flexible busbars** go across the joints, from a cell's terminal to the next's, a nut on each stud,
each standing up in a loop over its joint (`stackBusbarLoopR`) so it gives as the cells breathe, and
no taller over the terminals than the cables are routed over (`stackBusbarHeight`).

### The end plates

| Printed | Flat aluminium, 8 mm (preferred) | Machined aluminium, 12 mm |
| --- | --- | --- |
| ![The printed end plate, ribs up: a slab with a band down each side, three pockets in each open to its side edge, a grid of ribs between the bands, and a thicker band across its top with the hand slot through it](media/end-plate.png) | ![The flat aluminium end plate: a plain rounded rectangle with six rod holes down its sides and the hand slot near its top](media/aluminium-end-plate.png) | ![The machined aluminium end plate: the same outline, a raised panel over the cells' face, milled back round its edges and across its top band](media/machined-end-plate.png) |

**The printed end plate is the default**, so the whole pack prints. Its slab is `epThickness`;
on its outer face a band down each side with a pocket round each rod's washer, springs and nut
(`epPocketD`), open to the side edge so a socket fits; between the bands `epRibCountV` vertical
and `epRibCountH` horizontal ribs, `epRibHeight` off the slab, as far out as the box leaves room.
Its top band stands `epCapThickness` further out than the slab, as thick as an aluminium plate
under its cap, so the two seat in the middle plate's pocket alike. Plain walls off a flat face:
it prints ribs up without supports.

⚠ **A printed end plate is a starting point**: FDM plastic creeps under a sustained load and is
weakest across its layers. The disc springs keep the preload on as it creeps, but check the nuts
now and then, and move to aluminium end plates for a pack in service.

**Aluminium end plates are the upgrade** (`epAluminium`), each under a printed cap
(`end-plate-cap`) over its top band, where the middle plate's pocket holds it. They take the
same box, the same pockets and the same rods, springs and nuts: start with a fully printed pack
and swap only the end plates later. Two are modelled, by `epAluminiumThickness`:

- **The flat plate, 8 mm, is the preferred one: the better buy for what it does.** Cut from 6061
  or 6082 sheet, laser, waterjet or router: its outline, its rod holes and its hand slot, nothing
  machined across its faces. It is already far stiffer than the printed plate.
- **The machined plate, 12 mm, is stiffer, for the cost of the machining.** Cut from 12 mm plate
  and milled back to 8 mm round its edges, for its rods' landings, the pockets and its cap, its
  middle left thick: set `epAluminiumThickness` to 12.

Stiffness goes as the cube of thickness, so the machined plate's middle is over three times as
stiff. By a rough beam estimate, under the full preload the flat plate bows about 0.35 mm across
its middle and the machined one about 0.1 mm: both small beside the cells' own ±1 mm in thickness,
so the machining buys little for what it costs. `make export MODEL=aluminium-end-plate`, or
`machined-end-plate`, writes the plate as STEP and STL for the cutter.

## The fuse

| The fuse on the first cell, pulled apart | Its holder | The holder's lid |
| --- | --- | --- |
| ![The fuse pulled apart over the top of the first cell: the holder, open round the + terminal's stud; the copper spacer and the bolt; the red fuse with a tab at each end; the SB175's + cable, its lug over the bolt; a nut over each tab; and the lid, a hood on it at the bolt's end and a peg at the other](media/fuse-exploded.png) | ![The fuse holder as it prints, on its base: walls round an opening for the terminal and on round a floor, a boss at the far end with a round pocket in it, open there for the cable, and a rebate round the walls' tops](media/fuse-holder.png) | ![The holder's lid as it prints: a flat plate in the holder's outline, a round hood standing on it at one end and a square peg at the other](media/fuse-lid.png) |

**The pack's main fuse is on its positive terminal** ([`fuse.ts`](src/fuse.ts)), so everything past
it is fused, the SB175's + cable from its lug on: a Littelfuse MEGA, 298 series, `fuseRating` A, the
version for M6 bolts. It carries `fuseCurrent` A continuously warm in the box, at 65 °C by
Littelfuse's derating: the rating plate's current is the least of it, the BMS's and the SB175's
([The lettering](#the-lettering)).

**Both its joints are metal on metal.** One tab goes on the terminal's stud, on a copper spacer as
wide as the pole (`fuseSpacerT`), which lifts the fuse's body clear of the plastic round it, under a
nut. The other is on a bolt (`fuseBoltLength`) with the SB175's + lug on it under a nut, the bolt's
head down in the holder. No plastic is in either, to creep and work loose.

**It runs across the cell, turned `fuseAngle` towards the end plate**, between it and the cell's
vent. The far tab is `fuseVentGap` clear of the vent, and the end plate leaves it little more room:
the checks hold it to both, with either end plates and the thickest cells the pack takes.

**The holder keeps everything off it.** Its floor is between the bolt's head and the cell, and its
walls stand round the fuse and the terminal, open only where the cable comes in. It beds on the cell
on thin double-sided tape (`fuseTapeT`), and stops against the cassette before the stud's nut can
turn it far. The lid drops into a rebate round the walls. Over the terminal it is flat, as a BMS
bolt comes through the middle plate just above it; over the taller bolt it has a hood; and the
hood and a peg at its other end reach up to `fuseLidGap` under the middle plate, which keeps it on.
⚠ The fuse runs warm: print both in ASA, ABS or polycarbonate, not PLA or PETG. Neither needs
supports.

**To fit it:**

1. Off the cell, the cable already down through the middle plate's B+ hole, put the bolt up through
   the fuse's far tab and the cable's lug over it. Do the nut up to 8 to 14 N·m, Littelfuse's torque,
   with a spanner on the bolt's head: the holder's pocket is round, and does not hold it.
2. Tape the holder down round the terminal, and put the spacer on the pole.
3. Drop the fuse over the stud, the bolt's head into its pocket, and do the stud's nut up **no
   tighter than `cellTerminalTorque`**: it is the cell's terminal. ⚠ The last balance lead's ring
   goes under this nut too.
4. Put the lid on, then lower the middle plate over it.

Changing a blown fuse takes the middle plate off, and the BMS with it: find what blew it first.

## The box

| Corner post | Mid-span post | BMS bay corner post | BMS bay mid-span post |
| --- | --- | --- | --- |
| ![The pack bay's corner post: rounded outside, its inner corner chamfered, an L-shaped groove in each of its two inner faces for the panels, a hex bore end to end](media/post.png) | ![The pack bay's mid-span post: square, an L-shaped groove either side for the panels, a hex bore end to end](media/mid-post.png) | ![The BMS bay's corner post: the same section, shorter](media/bms-post.png) | ![The BMS bay's mid-span post: the same section, shorter](media/bms-mid-post.png) |

The box is two bays of one Rigframe frame: the pack bay, the middle plate, and the BMS bay above
it. Its size is the pack's, worked out in [`design()`](src/battery-box.ts) rather than set:

- **`boxWidth`** is the end plate's width and, either side, a post and `postPackGap`. The pack
  clears every post across the box, the corner posts included. `postPackGap` is the least the
  pocket allows, its edge at the posts' faces. Pushed against its pocket wall, the pack keeps each
  rod `postRodGap` off the posts, and its nuts, washers and disc springs `postNutGap`.
- **`boxDepth`** is the pack as far as it reaches past each end plate, the printed plate's ribs or
  the rods' tips, with its longest stack, and `packMarginLow` / `packMarginHigh` at its ends. It is
  the same for either end plates. Since the pack clears every post across the box, a post's place
  along it does not matter: the end plates stand right beside the corner posts, and the depth takes
  no post at all.
- **`boxHeight`** is the bottom plate, the pack bay, the middle plate, the BMS bay
  (`bmsBayHeight`) and the top plate. The pack bay is the pack's height and its pads
  (`packPocketPadT`), less the two pocket depths.

As built, the box is 250.4 × 339.7 × 336.5 mm, with a 222.5 mm pack bay and a 66 mm BMS bay.

The plates are the stock 8 mm and the pocket's depth again (`plateThickness`), so a full 8 mm
stays under each pocket's floor. There is a mid-span post on each long side (`postsAlongDepth`):
the pack is over 20 kg of cells alone. Each is a square block (`intermediatePostStyle`): the
corner posts, beside the end plates, set the box's width, so a thin post would free no room. The
plates' edge chamfer is left off wherever a post stands (`plateChamferAtPosts`), so each post seats
on the full face out to its edge; the outer faces stay chamfered all round.

**The posts are rebated into the plates** (`postRebate`): each end seats in a pocket cut to the
post's own outline, `postRebateDepth` deep, `postRebateClearance` round it, which places the post as
the box goes together and holds it from sliding in from the plate's edge, and a mid-span post from
sliding along it. At the edge itself the rebate is open, the post's face flush with the plate's.
Each post is longer by what it seats, so the bays are as tall as without. The BMS bay's posts' feet
are the exception: they stand on the middle plate's top face, which prints on the bed, where a
rebate's roof would print over nothing.

## Fastening

**Hex joiners in the posts** (`postFastening: 'joiner'`): every post is cut with a hex bore its
full height, and the middle plate's column holes are cut hex to match, so each column is a hex
channel from the bottom plate to the top plate. Each column is held by two M5 cap screws, one up
through the bottom plate and one down through the top plate, meeting in an M5 coupling nut that
floats in the channel, wherever their lengths land it. So both outer plates carry plain round
counterbores, with no nut pockets on their faces, and twelve screws and six joiners hold the box.

Both outer plates print with their counterbores on the bed and their rebates up, the top plate
turned over. Each counterbore's roof steps in to its hole over `bridgeLayers` print layers, each
bridging the last, so neither plate needs supports; the counterbores are cut that much deeper, so
the heads still sit flush. Set `bridgeLayerHeight` to the layer height you print the plates at.

Any pair of screws will do whose tips miss each other and that each thread a nut's thickness into
the joiner: the bill of materials gives the range their two lengths may take together, and the
box checks `columnBoltLength`, `bmsColumnBoltLength` and `joinerLength` against it. A box made
taller or shorter takes longer or shorter screws. Buy joiners `joinerLength` long: DIN 6334's M5
coupling nut is shorter, and the box refuses the screws listed with it. Cap screws this long are
threaded only near their tips, which is all the joiner needs.

The screws and joiners are modelled ([`column.ts`](src/column.ts)), each joiner centred between its
screws' tips and turned as its channel is. The `exploded` view shows how they go in: each screw
home in its plate and on up the column, each joiner riding with what it lands in.

This is the two-bay version of the library's joiner fastening. Rigframe stacks bays only on one tie
rod per column, so the box is one frame of the pack bay's height, and the BMS bay's posts are a
second frame's of the same layout, rebated at their tops only and placed at the BMS floor at their
own height (`placePosts(z, h)`); the middle plate is the library's `middle` plate, rebated in its
underside only, its column holes cut hex here.

### Narrower joiners

| The cover, from below |
| --- |
| ![The joiner's cover as it prints, from below: a tall thin-walled hex sleeve standing on its cap, the cap's outer edge chamfered and a round hole through it for the bolt](media/joiner-cover.png) |

An M5 coupling nut 7 mm across the flats is free to turn in a channel cut for an 8 mm one, so it turns
with its bolts instead of holding still for them. Set `joinerCover`, and `joinerCoveredAf` to the
joiners in hand, and each goes in a printed cover ([`joiner-cover`](models/joiner-cover.brep.ts))
that fills the channel round it. The posts, the plates and the bolts stay as they are.

The cover is a hex sleeve the joiner's length, with a cap over the joiner's top end that stops it
sliding down, bored for the top plate's bolt. Push it onto the joiner by hand, then lower the two
down the column **cap up**, onto the bottom plate's bolt.

It is as snug as it can be and still go in: `joinerCoverFit` round the joiner and
`joinerCoverClearance` in the channel, each side. Print one first and try it in a post: raise
`joinerCoverClearance` if it sticks, lower it if it rattles.

⚠ **Slice it with Arachne walls.** What is left between the joiner and the channel is a wall one line
wide. Classic walls, Bambu Studio's default for the H2S, lay two lines there, one over the other, and
the wall swells and sticks.

## The pack pocket

| Bottom plate | Middle plate, as it prints: turned over, pocket up |
| --- | --- |
| ![The bottom plate: the pack pocket in its top face, a slot across each end for an end plate's foot and a channel between them for the cassettes, grooves round its edges for the panels, and a shallow rebate for each post, its column hole in it](media/bottom-plate.png) | ![The middle plate turned over, as it prints: the same pocket in its underside, facing up, its slots wider for the end plates' top bands, a shallow rebate for each post, a hex hole in it, the BMS's four mounting holes, each in a hex pocket for its nut, the B+ hole, the B−'s slot and the balance hole opening into it](media/middle-plate.png) |

**The pack is captive, with nothing fastened to it.** A pocket is cut `packPocketDepth` into the
bottom plate's top face and the middle plate's underside. The pack drops into the one and stands
on its floor; the other comes down over it and bears on it through rubber pads, `packPocketPadT`
thick as it squeezes them, on each cassette's lips and along each end plate's top. They are cut from
EPDM foam, `packPocketPadFoamT` thick as bought. The pads take up what the prints are out by; were
they crushed flat, the printed end plates' ribs would stop the pack `packPocketClearance` short of
the middle plate. It is held on every axis, and needs no cradle.

**Each end plate is captive in a slot of its own.** The pocket is as wide as the end plates only
where they land, at each end, and narrows between them to a channel as wide as the cassettes, so
each end plate is held both ways along the pack, by the slot's end wall and the step to the
channel, not only the pack as a whole. The bottom plate's slots take the end plates' feet,
`epThickness` thick; the middle plate's take their top bands, as thick as an aluminium plate under
its cap, its step `epCapThickness` further in where the cap wraps the plate's inner face. The pack
is the same length, its end plates in the same place, whatever its cells or end plates, so the
pockets are the same. A `packPocketClearance` runs round every wall: the pack drops in without
force.

## The BMS bay

![The BMS: a finned case on a bracket along each side, two mounting holes in each bracket beside the case, and a terminal boot either side at its connector end, its B− and P− cables turned round, out of each boot's cut-off far corner and along the case towards its far end](media/bms.png)

A **Daly smart BMS, LiFePO4 4S 250 A, 1 A active balance, Bluetooth**, the version without a fan,
lies flat on the middle plate. **Read [docs/bms.md](docs/bms.md) before wiring it**: landing its
balance leads in the wrong order destroys it. Its dimensions are measured off photographs of the
unit, to about a millimetre; check those marked ⚠ with callipers before printing the middle plate.
[`bms.ts`](src/bms.ts) models it from them: its case and fins, a bracket along each side, a terminal
boot either side at its connector end, its B− and P− cables turned round as the box has them, its
balance socket, and the temperature sensor's and the Bluetooth adapter's leads.

| Dimension | Value | Parameter |
| --- | ---: | --- |
| ⚠ Width over its B− and P− terminal boots | 150 mm | `bmsWidth` |
| ⚠ Its case, across and end to end, fins and all | 100 × 219 mm | `bmsBodyWidth`, `bmsBodyLength` |
| ⚠ Thickness, bracket undersides to fin tops | 32 mm | `bmsThickness` |
| Mounting holes, unthreaded, for M3 or M3.5 | 4 | `bmsBoltHoleD` |
| ⚠ Hole spacing, across its width and along its length | 112 × 183.5 mm | `bmsHoleSpacingW`, `bmsHoleSpacingL` |
| ⚠ The near pair, in from its connector end | 6 mm | `bmsHoleEndOffset` |
| ⚠ Its B− and P− cables, each off its centreline, and across | 67.5, 12 mm | `bmsCableXOff`, `bmsCableD` |
| ⚠ Each one's reach to its lug's hole: laid on past its connector end, and turned round on its stud past its far end | 205, 103 mm | `bmsCableReach`, `bmsCableReachBack` |
| ⚠ Each one's tightest bend at its centreline: 80 mm across the outside | 34 mm | `bmsCableBendR` |
| ⚠ Each one's lug, its hole's centre to the end of its barrel | 35 mm | `bmsLugLen` |
| ⚠ Its balance socket, off its centreline to the B− side | 32 mm | `bmsBalanceSocketXOff` |

It lies along the box, centred, its connector end towards the low end, its B− on the SB175's + side.
It does not fit across: the mid-span posts leave too little between them. Its B− and P− are turned
round on their studs, so each leaves its boot towards the far end ([The wiring](#the-wiring)). The
bay is `bmsBayHeight` tall: the unit, and room over it for its P−, the SB175's cables, and the
SB175's housing over its connector end with its bolts' nuts under it.

**It bolts down to the middle plate** with four M3 cap screws, `bmsBoltLength` long, through the
brackets beside its case. Each one's nut sits in a hex pocket in the plate's underside,
`bmsNutPocketDepth` deep, which keeps it from turning, so the bolt does up from above with one key.
The box checks that each bolt passes its nut and stops clear of what is under it, and the bill of
materials gives the range that fits. ⚠ Bolt the BMS on before the plate goes over the pack, and take
the plate off before you undo it: only its bolt holds a nut up in its pocket, and a loose one drops
onto the live busbars.

**The middle plate is cut for the cables.** Three holes join the two bays, each where its cable
crosses the plate. The B+ hole is beyond the BMS's connector end, `bmsPowerHoleSetback` from it,
twice `sb175CableBendR` to the B− side of the SB175's +, where its cable comes back across the BMS
to drop through it. The B−'s slot is beside its case on its B− side, past its boot: `bmsPowerHoleD`
wide, and as long as the B−'s slant through the plate needs, so it is placed by the B−'s route
rather than set. The balance hole is beyond its far end, `bmsBalanceHoleSetback` from it and in line
with its balance socket: the balance leads go down it to the cells, and the temperature sensor's
lead with them. Every one opens into the pocket's channel, clear of the end plates' slots, the
pocket's walls and the BMS's brackets and boots, so no cable drops onto an end plate.

## The SB175

| The top plate | The BMS bay's end panel at the SB175 |
| --- | --- |
| ![The top plate turned over, as it prints: its underside up, grooves round its edges, a shallow rebate for each post with its column hole in it, and the SB175's two mounting holes near one end](media/top-plate.png) | ![The BMS bay's end panel at the connector end: a strip, a lip standing up along each end, and a notch in its top edge for the SB175's nose, + and – either side of it and the output's rating under it, inlaid in a second colour](media/bms-sb175-panel.png) |

An **Anderson SB175** hangs under the top plate at the low end, centred across the box, its nose out
through a notch in the BMS bay's end panel and its mating face `sb175EdgeMargin` back from the box's
end: flush with it, as built. Behind the panel its housing reaches back over the BMS's connector
end, the bay tall enough for it to clear the BMS's top. Its size and mounting holes are from
Anderson's DS-SB175 datasheet (`sb175Body…`, `sb175HoleD`, `sb175HoleSpacing`, `sb175RearOffset`),
its nose from QuickCable's drawing of the housing (`sb175Nose…`), and the rest from Anderson's
photographs ([`sb175.ts`](src/sb175.ts)): a cavity for each contact in the nose's face; behind it a
lobe round each contact, ribbed along its outer side, and the web between the lobes carrying the
mounting holes, each with a hex pocket in its top; + marked on the right-hand lobe as you look at it from
behind; and a cable entry at the back of each lobe.

It hangs on two M6 cap screws, `sb175BoltLength` long. Each comes down through the top plate, its
head on a washer in a counterbore, and right through the housing into a nut and a washer under it,
against the web. ⚠ Do not put the nuts in the hex pockets: they open towards the top plate, so the
bolts would draw the nuts out of them and hold nothing. The counterbores are `sb175CounterboreDepth`
deep to the washer's seat, which puts the heads a little under the plate's face: any less, and a stock length would stop
short of its nut or come down onto the BMS. The box checks for both, and the bill of materials gives
the range that fits. The notch is the nose's size with `sb175PanelClearance` round it; the far end's
panel is plain.

The nuts are out of reach once the box is closed, so bolt the SB175 to the top plate before the
plate goes on; it comes off with the plate. Its − cable, cut to its route, lets the plate up no more
than about 80 mm at the far end while it is bolted to the P−. Undo the two lugs there, on the BMS's
top, and take the +'s contact out of the housing, before you lift the plate away.

Each of its two cables comes out of the housing's rear onto the BMS's top: the − on to the P−, the
+ turned back across the BMS and down over its connector end ([The wiring](#the-wiring)). With no
fan, nothing on its top needs the air. Set `sb175CableD` and `sb175CableBendR` for the cable in
hand: welding cable bends tighter than most.

## The wiring

The pack's negative is on its last cell, at the BMS's far end, and its positive on its first, at
the connector end. The cells' terminals alternate, and so do the busbars between them: with an
even number of cells both ends come out on the same side, the BMS's P− side. The pack draws each
busbar ([`pack.ts`](src/pack.ts)): a flat bar `stackBusbarThickness` thick from one cell's
terminal to the next's, as wide as the terminals and rounded round them, its holes over their studs
and a nut on each. Four heavy cables join the pack, the BMS and the SB175
([`wiring.ts`](src/wiring.ts)), each modelled as its route: a centreline through its corners, each
turned no tighter than the cable may bend, its lug straight on its end, the palm flat on what it is
bolted to ([`cables.ts`](src/cables.ts)).

- **The BMS's B−**, turned round on its stud, leaves its boot towards the far end, drops beside the
  case through its slot in the middle plate, and runs under the plate across the cells to the
  pack's negative, its lug turned on the terminal as far as the lead's length needs.
- **Its P−**, turned round too, climbs beside the case onto its top, and turns in across it back
  towards the connector end, as far back as its length takes it.
- **The SB175's −** comes out of its housing's rear and along the BMS's top to the P−, its lug
  bolted on the P−'s. ⚠ Insulate the joint: it lies on the BMS's case, whose anodising insulates
  only until it is scratched.
- **The SB175's +** comes out of its housing's rear onto the BMS's top, turns back across it to
  the B− side, a bend each way, and runs over its connector end, down through the B+ hole and
  across under the plate to the fuse on the pack's positive ([The fuse](#the-fuse)).

A lead cannot be cut, so the B− and the P− each take a route as long as it is, from its two reaches
(`bmsCableReach`, `bmsCableReachBack`). The B−'s lug turns on the terminal until its route clears
everything, the lead lying up to `bmsCableSlack` looser than its tightest bends. The SB175's two are
cut to their routes: the bill of materials gives each one's length from the housing's rear to the
middle of its lug's hole, its lug `sb175LugLen` long. Every route is checked clear of the plates,
the posts and panels, the cells, their terminals and busbars (`stackBusbarHeight` over the
terminals, at least the busbars and studs drawn), the fuse's holder, the BMS, its bolts' nuts and
heads, and every other cable. **Read [docs/bms.md](docs/bms.md) for the order to connect them in.**

## The panels

| Pack bay end | Pack bay side | BMS bay end | BMS bay side |
| --- | --- | --- | --- |
| ![The pack bay's end panel: a sheet on its outer face, a lip standing up along each end](media/pack-end-panel.png) | ![The pack bay's side panel: the same, narrower](media/pack-side-panel.png) | ![The BMS bay's end panel at the far end, as it prints: a strip, a lip along each end, and in its middle the Bluetooth adapter's threaded cup standing up off it, a slot through the cup's wall between two walls](media/bms-end-panel.png) | ![The BMS bay's side panel: a strip, a lip along each end, the cup behind its hand grab standing up off it to a ridge, ribs across from the cup to its top edge](media/bms-side-panel.png) |

**Every wall has a panel** (`panelSeatsInPosts` and the four `groove…` flags): every plate and post
is grooved, and each panel's thickness is the groove's less its clearance, so they cannot disagree.
Each bay has its own six panels at its own height; the mid-span posts split each long wall in two.
The BMS bay's end panel at the connector end is notched for the SB175's nose ([The
SB175](#the-sb175)); the one at the far end holds the Bluetooth adapter ([The Bluetooth
adapter](#the-bluetooth-adapter)). The two end panels at the SB175's end carry the lettering ([The
lettering](#the-lettering)). The `assembled` view leaves them out so the frame shows; `exploded`
slides each one out along its wall.

**A hand grab in each long side** ([`grab.ts`](src/grab.ts)): each of the BMS bay's four side
panels has a pocket in its middle to lift the battery by, `grabLength` by `grabHeight`, its
ceiling `grabDepth` in and `grabTop` under the top plate. The panel is too thin to carry the
lift, so it stands a cup off its inner face behind the pocket, its walls `grabWall` thick, and
`grabRibCount` ribs run from the cup's top to the top plate's underside, short of it by
`panelGrooveClearance` as the panel's top edge is of its groove's floor. Lifted, the panel rises
that far and bears on the plate through its ribs and its top edge, and the plate takes the load
into the columns. The pocket's floor rises from its opening at 45°, and past the ceiling a roof
falls at 45° to meet it at a ridge, the pocket's back; the ceiling's edge, where the fingers bear,
is chamfered at 45° (`grabEdge`). Laid on its outer face, the panel prints without supports and
nothing in it bridges. Print it with walls enough that the ribs come out solid. The ribs stand no
further into the box than the posts do; only the cup's ridge reaches in past them, below the
ceiling, over the middle plate and clear of the BMS, the SB175 and the Bluetooth adapter's cup.
The cables are routed round it. The bay is not much taller than the grab, so `grabTop` and
`grabHeight` share what it leaves. Each grab is centred on its panel, so the four are alike. The
pack's weight is in the middle of the box, between the grabs and well below them, so two grabs
diagonally opposite lift it level; the two at one end tip it.

**Each panel locks into its posts** (`panelLip`): every post groove is L-shaped, a recess at its
floor opening toward the inside of the box, and each panel has a lip down each end that drops into
it. A panel slides down into place before the plate above goes on, and its lips then hold its two
posts together: pulled away from either, a lip meets that post's shoulder. A panel prints on its
outer face, its lips up.

## The lettering

| The rating plate | Its lettering | The SB175's marks | Their lettering |
| --- | --- | --- | --- |
| ![The pack bay's end panel under the SB175, from the front: RIGFRAME and 4S LiFePO4 over a rule; 12.8 V and 280 Ah large, 3584 Wh under them; a rule, then cells, charge, cut-off and current in rows, each label at the left and its value at the right; a rule, and DO NOT CHARGE BELOW 0 °C; all inlaid in a second colour](media/pack-rating-panel.png) | ![The rating plate's lettering alone, as it fills its pocket](media/pack-rating-lettering.png) | ![The BMS bay's end panel at the SB175, from the front: + left of the notch for its nose and – right of it, and 12.8 V DC · 175 A MAX under it, inlaid in a second colour](media/bms-sb175-panel.png) | ![The SB175's marks alone, as they fill their pocket](media/bms-sb175-lettering.png) |

**A rating plate, and the SB175's marks** ([`lettering.ts`](src/lettering.ts)). The pack bay's end
panel under the SB175 carries the rating plate: a header, the pack's voltage and capacity as large
as the panel takes them, its energy; then its cells, its charge and cut-off voltages and its
current in rows; and the one warning a LiFePO4 pack must carry, against charging it cold. The BMS
bay's end panel above carries + and – either side of the SB175's nose, the + on the side its +
contact is, and the output's rating under it. Both face the box's front, so the battery reads as a
product from where it is plugged in.

**Every figure follows the parameters**: the voltage, capacity and energy from `stackCellCount`,
`cellVoltage` and `cellCapacityAh`; the charge and cut-off from `cellChargeVoltage` and
`cellCutoffVoltage`; the warning from `cellChargeTempMin`; the current the least of `bmsCurrent`,
`sb175Current` and `fuseCurrent`. Setting it checks every line inside its panel's window, between
the posts and plates and a margin in, clear of the others and of the SB175's notch, and no stroke
finer than two lines of a 0.4 mm nozzle; a line that does not fit throws a `DesignError` naming it.

**Set in D-DIN** Bold and Condensed Bold ([`fonts/`](fonts), under the
[SIL Open Font License](fonts/OFL.txt)), after DIN 1451, the lettering of German road signs.

**Inlaid flush, in a second colour**: each panel has a pocket `letteringDepth` deep in its outer
face, and the lettering is a part of its own that fills it, exported in the panel's frame as the
panel prints. The panel prints on that face, so the lettering is its first layers and nothing
bridges. In Bambu Studio, open the panel and its lettering together and load them as one object
of two parts, then give the lettering its own filament: the AMS changes colour for those layers
only.

## The Bluetooth adapter

| The BMS bay's far end panel | The cap |
| --- | --- |
| ![The BMS bay's end panel at the far end, as it prints: a strip, a lip along each end, and in its middle the Bluetooth adapter's cup standing up off it, threaded inside, the window through the strip at its bottom, and a slot through the cup's wall between two walls as tall as it](media/bms-end-panel.png) | ![The Bluetooth adapter's cap, as it prints: a short threaded disc, its bottom edge chamfered, a bar across its top](media/bt-cap.png) |

The BMS's Bluetooth adapter, a puck on a thin lead from the BMS's B− side, sits in a cup behind
the BMS bay's end panel at the far end, held by a cap screwed down onto it, its button under a
window through the panel ([`bluetooth.ts`](src/bluetooth.ts)). It is fitted from inside the bay,
and nothing screws into the panel.

The window, `btWindowD` across, is narrower than the adapter: the adapter's face rests on the
panel's inner face round it, and the window's edge is chamfered at 45° in the outer face. The cup
stands off the inner face round the adapter, its wall `btWall` thick outside its thread. The thread
is `btThreadDepth` deep at `btThreadPitch`, its flanks at 45° and its crest and root flat, its crest
`btClearance` off the adapter. It runs from the panel's inner face, whole turns up, to past the
cap's top, and over it a lead-in, `btThreadClearance` wider than its root, takes the cap before the
thread does. A slot through the cup's wall, `btClearance` wider than the plug each side, between two
walls `btWall` thick and as tall as the cup, takes the plug in the adapter's rim, and is open past
the plug's end for the lead. It runs to -x, the B− side, where the lead leaves the BMS.

To fit it, plug the lead into the adapter, drop the adapter into the cup from the bay, its plug
down the slot, and screw the cap down onto its back, clockwise as seen from the bay, finger-tight.
The slot stops the adapter turning with the cap. The cap's thread is `btCapHeight` long, at least a
turn, and `btThreadClearance` clear of the cup's each side; a bar across its top turns it. Screwed
down, the cap takes up the adapter's thickness, whatever it is. A push on the button bears on the
thread's flanks, and the thread's lead is far under its friction angle, so the push cannot turn the
cap; pulled straight, the cap is caught by the cup's thread.

Laid on its outer face, the panel prints without supports: nothing in the cup faces down more
steeply than 45°. The cap prints on its bottom face, its grip up, the edge round its bottom
chamfered at 45°, so its thread starts from nothing. The holder is centred on the bay's height,
`btOffset` along from the middle of the box.

| Dimension | Value | Parameter |
| --- | ---: | --- |
| ⚠ The adapter, across and thick | 37.5 × 6.5 mm | `btDiameter`, `btThickness` |
| ⚠ Its plug, across and thick | 11 × 5.5 mm | `btPlugWidth`, `btPlugThickness` |
| ⚠ Its plug, out from the adapter's rim to the end of its strain relief | 15 mm | `btPlugLength` |

Daly lists the adapter as 37 × 6.5 mm
([Daly's catalogue](https://static.ticimax.cloud/37661/uploads/dosyalar/daly.pdf)); a holder made
for it, 38 across, is a tight fit. Its plug is measured off that holder.

## Measure before you print

- ⚠ **The BMS's sizes and mounting pattern are the unit in hand**, not Daly's drawing.
- ⚠ **Measure its leads turned round** (`bmsCableReachBack`) and how tight they bend
  (`bmsCableBendR`): the B−'s route to the pack's negative clears the room kept under the BMS's far
  bracket for its bolt by little, and a lead more than about 6 mm longer or shorter than modelled finds no route.
- ⚠ **`columnBoltLength`, `bmsColumnBoltLength` and `joinerLength` are what you buy**: set them to
  the screws and joiners in hand, and the box checks they meet in the joiner. Joiners narrower than
  `joinerAcrossFlats` take covers: measure them for `joinerCoveredAf`.
- ⚠ **Measure the cells clamped**, at the state of charge they will be assembled at, and set
  `cellThickness`: the shims are cut from it. The box, the end plates and the rods are not.
- ⚠ **Measure the cells' width and height**, and print a cassette first: it is sized to the cell,
  `cassetteClearance` all round, and check the rods and their spacing against it.
- ⚠ **Check the busbars clear the cassettes' lips**: each lip stops short of the terminals'
  bosses, so a busbar much wider than the bosses would rest on it.
- ⚠ **Measure the terminals' studs**, their thread and how far they stand over the pole
  (`cellStudD`, `cellStudHeight`), before printing the fuse holder. The one on the pack's positive
  takes the most: the spacer, the fuse's tab, the balance lead's ring, a washer and a nut. As
  modelled it has no room to spare for the ring: a stud no taller takes the ring in the washer's
  place. Tapped terminals take studs screwed in: one that bottoms, forced, can damage the cell.
- ⚠ **Measure the SB175's + lug** (`sb175LugWidth`, `sb175LugThickness`, `sb175LugLen`): its palm
  lies on the fuse's tab beside its body, and a wide one does not fit. A lug for 50 mm² cable and an
  M6 bolt is 20 or 21 mm wide.
- ⚠ **Measure the SB175 under its mounting holes** (`sb175WebInset`): how far in from its underside
  the web is that its nuts bear on. It sets how long its bolts must be (`sb175BoltLength`) and how
  deep the top plate is counterbored for them (`sb175CounterboreDepth`), and is read from a
  thickness on Anderson's drawing that the drawing does not name.
- ⚠ **Measure the fuse** (`fuseLength`, `fuseHoleSpacing`, `fuseHoleD`, `fuseBody…`) if it is not
  Littelfuse's, then print its holder, after the cells are measured: the gap beside the end plate
  follows `cellThickness`.
- ⚠ **Print the middle plate first**, and check the BMS on its holes and its cables through the
  pass-throughs.
- ⚠ **Check the middle plate and an end plate together**: the end plate in the pocket, at its
  clearance, and the pads squeezed under it.
- ⚠ **Set the ratings to the cells and BMS in hand** (`cellVoltage`, `cellCapacityAh`,
  `cellChargeVoltage`, `cellCutoffVoltage`, `cellChargeTempMin`, `bmsCurrent`) before printing the
  lettered panels: the rating plate says what they are, and the BMS's settings must agree with it
  ([Set it up before the first charge](docs/bms.md#set-it-up-before-the-first-charge)).
- ⚠ **Measure the Bluetooth adapter and its plug** (`btDiameter`, `btThickness`, `btPlugWidth`,
  `btPlugThickness`, `btPlugLength`) before printing the BMS bay's far end panel: they are Daly's
  listing and a holder made for it, not the unit in hand.
- ⚠ **Screw the Bluetooth adapter's cap into its cup** before fitting the adapter: the thread's
  fit, `btThreadClearance`, is for a printer that holds its size.

## Checks and tests

`design(overrides, frameOverrides)` builds the battery from its parameters and checks every
placement first: the cells and their stack, made up to `stackLenMax`, each busbar's loop clear of
the terminals and each stud through its nut; the rods and their landings, each rod's washer, disc
springs and nut inside its pocket, and the springs pressed no further than three quarters flat by
the preload; the printed end plate's bands, ribs, corners and hand slot; the aluminium plate no
thinner than the landings; the cassettes round their cells and rods, their sleeves clear of each
other, their feet and their lips, their lips short of the terminals, and each short of its cell's
faces and clear of the end plates' caps; the pack and its pocket clear of the posts, the grooves and
the plate's edge, and each rod's hardware clear of the posts; the hand grabs clear of the posts,
their ribs with room under the top plate, and their cups over the middle plate and clear of the BMS,
the SB175 and the Bluetooth adapter's cup; the BMS's case, brackets, holes, cables, studs and socket
on the unit, the BMS clear of the posts and in its bay; every hole in the middle plate inside the
pocket and clear of the end plates and the BMS, each power hole wider than its cable; the BMS's
bolts' nuts whole in their pockets, with plate left over them, each bolt through its nut and no
further into the pack bay than the room kept for it; the SB175's nose, lobes and holes on its housing, the SB175 under the plate clear of the posts, the side panels
and the columns, its nose out through the BMS bay's end panel with its housing behind it, the notch
leaving the panel whole, and the housing clear of the BMS; the Bluetooth adapter's plug on it and
out past its cup's wall, the window narrower than the adapter, the thread with a flat at its crest
and root and the cap's reaching into the cup's, its lead shallow enough to hold, the cap at least a
turn of it, and the cup and its cap in the bay, on their panel, clear of the posts, the lips and the
BMS; the cells' ratings in order, and the lettering no deeper than half its panel; the pack's two
ends on the BMS's P− side; the busbars, their loops and the studs no taller than
`stackBusbarHeight`; the fuse on its stud and its bolt, each through its nut, its body off the
plastic, the lug beside it, and its far tab clear of the vent and the end plate; its holder's walls
in the room round the terminal, and its lid under the middle plate and the BMS's bolts, with too
little room to lift out; each heavy cable's route, as long as its lead or cut to it, bent no tighter
than it may and clear of everything round it. A change that breaks one throws a `DesignError` naming
the parameter to change. The lettering's lines are checked when it is first set, as that needs its
fonts.

`make test` runs the fit cases, and the checks on what the viewer lists and links:

| File | Checks |
| --- | --- |
| [`pack.test.ts`](tests/pack.test.ts) | The rods `rodBatteryClearance` off the cells, probed from both sides, clean through both end plates, printed or aluminium, and every cassette; a washer on each landing `epThickness` out from the end plate's inner face, `rodDiscCount` disc springs bearing on each other and a nut, the rod flush with the nut and the same rod whichever end plates; each spring's load DIN 2093's, the springs pressed to `stackPreloadKgf`, each rod its share, and the bill of materials giving the height to tighten them to; the printed end plate's pockets open to its side edge, its bands and ribs `epRibHeight` off the slab, its top band, rounded corners and hand slot, probed from both sides; the aluminium end plate flat, or machined back round its edges to `epThickness`, and the cap over its top band; the cassette, one to each cell, short of its faces, its cell on its floor, `cassetteClearance` off its walls and under its lips, its wall between each rod and the cell, its foot and its top, probed from both sides; the end plates, the cap and the cassette each printing without supports; the stack made up to `stackLenMax` by its shims, thinner cells leaving the pack and its rods as they are; nothing in the pack running into anything else, whichever its end plates; a looped busbar across each joint on its two terminals, the sides alternating and the pack's two ends left free, each stud up through it and a nut on it; each terminal's pole, stud and stepped plastic, and the vent, probed from both sides; the pads on the cassettes' lips and the end plates' tops; each part's closed form, as built and otherwise; every pack check, passing and failing with its own message |
| [`battery-box.test.ts`](tests/battery-box.test.ts) | Both bays' posts, panels and plates clear of the pack and the BMS; each rod `postRodGap` off the posts and its nuts, washers and disc springs `postNutGap`, the pack pushed against either pocket wall; the pack standing on the bottom pocket's floor, its pads on the middle pocket's ceiling, `packPocketClearance` off each pocket wall, each end plate off the step to the channel and the cassettes off the channel's sides, probed both ways; a pack of aluminium end plates, flat or machined, in the same box, pockets and rods, as captive; a bolt clean up every column; each column's two bolts as long as the bill of materials has them, their tips apart and each a nut's thickness into the joiner centred between them, the joiner able to pass the whole column and through the middle plate, all clear of the plates and posts, fitted and exploded; a narrower joiner turning in its channel bare and held in its cover, the cover's fits probed from both sides, its cap stopping it on the joiner and passing the bolt, the cover able to pass the whole column and printing without supports; every post's ends in their rebates, `postRebateDepth` deep, on the post's whole section out to the plates' edges, held by `postRebateClearance`, the BMS bay's posts' feet on the middle plate's face, the chamfer kept between the posts and on the outer faces; each plate as it prints, the middle and the top ones turned over, with nothing facing down off the bed but the middle plate's panel grooves' roofs and the outer plates' counterbores', stepped in over bridging layers, the heads flush; the BMS's bolts down through its brackets and the middle plate, each head on its bracket, each nut in a hex pocket it cannot turn in, bearing on what is left of the plate, all of them clear of everything round them; the B+ hole past its connector end, two bends to -x of the SB175's +, the B−'s slot beside its case in line with its B−, both at -x; its balance hole in line with its socket; its cables dropping clear of the end plates; no two holes in the middle plate meeting; the heavy cables: the pack's ends on the P− side, each cell's terminals taken once, the busbars drawn inside the blocks the cables are routed round, each lead leaving its boot turned round and as long as it is, the B− at most `bmsCableSlack` shorter, each bent no tighter than it may, its lug's palm flat on what it is bolted to, its hole over the stud or the bolt, the SB175's two out of its housing's rear onto the BMS, and each, as a solid, clear of the plates, posts, panels, pack, busbars, the fuse and its holder, the BMS, its nuts, the SB175 and the others but where two lugs are bolted together, riding with the middle plate; each panel clear of its posts and plates, and held by both its posts, a lip meeting the shoulder of either it is pulled away from; a hand grab in the middle of each of the BMS bay's side panels, its pocket probed to its size, its floor, its roof and its edge's chamfer at 45°, floor and roof meeting at a ridge, only its cup's ridge past the posts, over the middle plate and clear of the BMS, the SB175, the Bluetooth adapter and the cables, its ribs bearing on the top plate as the panel's top edge does on its groove's floor; the SB175 hung under the top plate, flush with the box's end, clear of the posts, the panels and the BMS, its nose through the notched end panel and the far one plain, its bolts through the plate and through it, past their nuts and short of the BMS, each one's head under the plate's face in its counterbore, its washer on what is left of the plate and its nut bearing on the web as the bolt draws them together, all of them clear of everything round them; the Bluetooth adapter in its cup on the far end panel, clear of the panel and its cap, held by the panel and the cap at once and by the cup's thread or the slot's walls past its fit, its button under the window, dropped into the cup from the bay with its plug down the slot, which is open past the plug's end; the cup's thread whole turns, its crest, root and lead-in probed, the cap's clear of it by `btThreadClearance` across and along, rising a pitch a turn as it is turned out and caught by the cup's pulled straight or turned the other way; the panel and the cap printing without supports, the threads' flanks and the chamfers, all that faces down in them, probed at 45°; and the adapter and its cap clear of all else; each part's closed form ([`volumes.ts`](src/volumes.ts)), a threaded one to its spline's tolerance; every box check; the box sized for the longest stack, a shorter one leaving it, its pockets, its end plates and its rods as they are; the bill of materials, the printed or the aluminium end plates, the shims only where the stack is short, the pads' foam as bought and as squeezed, a nut on every terminal, a bolt through the fuse and one where the P- and the SB175's - lugs meet, the SB175's bolts measured, the Bluetooth adapter's cap and nothing to fasten it, and the SB175's cables measured along their routes |
| [`fuse.test.ts`](tests/fuse.test.ts) | The fuse ([`fuse.ts`](src/fuse.ts)): its size, its holes over the stud and the bolt; each part of both its joints bearing on the next, no plastic between; its holder on its tape, `fuseClearance` off the terminal, the cassette and either end plate, and `fuseVentGap` off the vent, probed from both sides, stopping against the cassette either way it is turned; its lid in its rebate, clear of the middle plate as the pack rises and meeting it before it can lift out; all of it clear of everything in the box, the BMS bolt's nut over it too, with either end plates; coming apart straight up; the holder and the lid printing without supports; every fuse check, passing, with the thickest and the thinnest cells too, and failing with its own message |
| [`bms.test.ts`](tests/bms.test.ts) | The BMS ([`bms.ts`](src/bms.ts)): its size; on its brackets, off the plate between them; its mounting holes through its brackets beside its case, `bmsHoleSpacingW` by `bmsHoleSpacingL`, `bmsHoleEndOffset` in from its connector end; its B− and P− cables turned round, out of its boots' cut-off far corners towards its far end, `bmsCableXOff` either side; its balance socket at -x; its leads on its B− side; the stud each cable is bolted to, its two reaches the one lead, and its length either way; without its cables' roots, they stop at its boots, and nothing past its near bracket; its blocks holding all of it but its thin leads; its fins |
| [`sb175.test.ts`](tests/sb175.test.ts) | The SB175's housing ([`sb175.ts`](src/sb175.ts)): the datasheet's size; its nose clear of its base, flush with its top; its mounting holes right through it, `sb175RearOffset` from its rear, an M6 nut dropping into the pocket over each and nothing over it to hold it there, the web `sb175WebInset` up under each with room for a washer; a contact cavity and a cable entry in each lobe; the ribs; + on the lobe at -x |
| [`lettering.test.ts`](tests/lettering.test.ts) | The lettering ([`lettering.ts`](src/lettering.ts), [`typeset.ts`](src/typeset.ts)): an outline's area, worked from its curves, the kernel's; a glyph the font lacks, a line too long for its window and one on a keep-out each refused by name; the figures the parameters make, the current the least of the BMS's, the SB175's and the fuse's; each lettering filling its pocket flush, `letteringDepth` deep, inside its window, the SB175's clear of its notch and its + on the side its + cable leaves from; as each prints, its panel's first layers; `letteringDepth` up to half the panel and no further |
| [`parts.test.ts`](tests/parts.test.ts) | The printed parts ([`parts.ts`](src/parts.ts)) are the models, counted as the bill of materials counts them, flat on the bed and inside it, and export; each view places what it should, and explodes as the models do |
| [`web.test.ts`](tests/web.test.ts) | The viewer's form has a field for every parameter it can set, each grouped and documented; its links round-trip into `design()` (no kernel) |

## How it is built

The pattern is the one Rigframe's
[`custom-deck`](https://github.com/macropin/rigframe/tree/main/examples/custom-deck) example
shows:

1. **The frame** is `rigframe(frameParams)`, sized to the pack.
2. **Stock parts are kept as they are**: the posts (`frame.placedPost`, `frame.placePosts`), the
   panels and their lips (`panelBoxes`, `lipBoxes`, `frame.panelPart`), which the notched panel, the
   side panels' hand grabs and the Bluetooth adapter's holder are built on, and the plates the
   pocketed and drilled ones are cut from (`frame.plate(role)`).
3. **The pack's parts are its own**: the end plates and the cassettes are drawn from the pack's
   rod layout, not the library's `plate()`, and the pockets they seat in are cut from the stock
   plates.
4. **Every cut is placed against the frame's own layout** — `frame.fastenerCenters`,
   `frame.placements`, `frame.wallRects` — and checked clear of it before anything is built.
5. **Each part declares `expected`** — its bounds, and its volume in closed form — so
   `brep verify --check` catches a change.

## This repository

| Path | Contents |
| --- | --- |
| `src/` | The battery: [`battery-box.ts`](src/battery-box.ts) (the frame, the pocket, the BMS and the SB175, the views, the bill of materials), [`bms.ts`](src/bms.ts) (the BMS), [`sb175.ts`](src/sb175.ts) (the SB175's housing), [`grab.ts`](src/grab.ts) (the side panels' hand grabs), [`bluetooth.ts`](src/bluetooth.ts) (the Bluetooth adapter's holder and its cap), [`column.ts`](src/column.ts) (the column bolts, the joiners and their covers), [`pack.ts`](src/pack.ts) (the cells, the cassettes, the end plates, printed or aluminium, and the rods), [`fuse.ts`](src/fuse.ts) (the fuse on the pack's positive, its holder and its lid), [`wiring.ts`](src/wiring.ts) (the pack's ends, its busbars and the heavy cables' routes), [`cables.ts`](src/cables.ts) (a cable's route: its length, its bends, what it clears, its solid), [`volumes.ts`](src/volumes.ts) (each part's closed form), [`parts.ts`](src/parts.ts) (the printed parts and the views), [`lettering.ts`](src/lettering.ts) (the rating plate and the SB175's marks), [`typeset.ts`](src/typeset.ts) (text set in its font and measured), [`fonts.ts`](src/fonts.ts) and [`fonts-node.ts`](src/fonts-node.ts) (the fonts, and loading them in Node) |
| `fonts/` | D-DIN Bold and Condensed Bold, for the lettering, under the [SIL Open Font License](fonts/OFL.txt) |
| `models/` | Each printed part and view, and the BMS, for the `brep` CLI |
| `media/` | The previews, rendered from the models, and the picture of the battery as built |
| `tests/` | The fit cases and the viewer's checks |
| `web/` | The [viewer](#the-viewer) |
| `scripts/` | The kernel and TypeScript hooks for Node, the preview renderer, the picture's renderer, the bill of materials |
| `docs/` | [Development](docs/development.md): the toolchain, Rigframe as a dependency, the tests, the viewer, CI. [The BMS](docs/bms.md): its wiring order and its cautions |

Rigframe is a dependency, taken from [its repository](https://github.com/macropin/rigframe) at the
commit `package-lock.json` pins. [LICENSE](LICENSE): BSD 3-Clause; the fonts in `fonts/`, the
[SIL Open Font License](fonts/OFL.txt).
