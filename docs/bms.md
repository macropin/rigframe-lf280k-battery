# Daly Smart BMS — LiFePO4 4S 250A, 1A active balance, Bluetooth

[← README](../README.md)

The BMS housed in the box's second level (see
[The BMS bay](../README.md#the-bms-bay)). This unit is the **1A active-balance
(100BALANCE) Bluetooth variant, without a cooling fan**;
the closest official Daly document is the product specification for the 4S
250A form factor,
[DL-R05W-F04S0250ATJ](https://static.ticimax.cloud/37661/uploads/dosyalar/daly.pdf)
(the 30mA passive-balance version — same board format, so its dimensions,
wiring and protection behaviour carry over; the balance current is the one
spec that differs).

## Key dimensions (measured from the actual unit)

These supersede the generic 221 × 130 × 32mm drawing in the datasheet. They
are measured off photographs of the unit on an A3 cutting mat, to about a
millimetre, and are the values modelled by the `bms…` parameters in
[battery-box.ts](../src/battery-box.ts) and the unit itself in
[bms.ts](../src/bms.ts). Check the hole pattern and the thickness with
callipers before printing the middle plate.

| Dimension | Value | Model parameter |
|---|---|---|
| Width over the B− and P− terminal boots | 150 mm | `bmsWidth` |
| Case width, fins and all | 100 mm | `bmsBodyWidth` |
| Case length, end to end | 219 mm | `bmsBodyLength` |
| Thickness, bracket undersides to fin tops | 32 mm | `bmsThickness` |
| Mounting holes | 4x unthreaded, fit M3 or M3.5 | `bmsBoltHoleD` |
| Hole spacing, across the width | 112 mm | `bmsHoleSpacingW` |
| Hole spacing, along the length | 183.5 mm | `bmsHoleSpacingL` |
| Hole offset from the connector end | 6 mm | `bmsHoleEndOffset` |
| B− and P− cables: centre off the centreline, and across | 67.5 mm, 12 mm | `bmsCableXOff`, `bmsCableD` |
| Each one's reach to its lug's hole, laid on past the connector end | 205 mm | `bmsCableReach` |
| The same, turned round on its stud, past the far end | 103 mm | `bmsCableReachBack` |
| Each one's tightest bend at its centreline (80 mm across the outside, Ø12 cable) | 34 mm | `bmsCableBendR` |
| Each one's lug, hole centre to the end of its barrel | 35 mm (estimated) | `bmsLugLen` |
| Balance socket, off the centreline to the B− side | 32 mm | `bmsBalanceSocketXOff` |

The case stands on two brackets, one along each side; the four holes are in
the brackets, two in each, just outside the case, the near pair at the
connector end. The two terminal boots stand out from the case's sides at that
end, and the thick cables come out of them and run on past it: **B− (blue)
on one side, P− (black) on the other**. Each is a lead with a lug on its end,
bolted to a stud under its boot: turned round on its stud, it leaves the
boot's far end instead, towards the BMS's far end. In the box both are turned
round. The two reaches, laid straight each way, place the stud and give the
lead's length. The balance socket is in the far end,
towards the B− side. Two thin leads leave the B− side near the far end: the
temperature sensor's, nearer the corner, and the Bluetooth adapter's. The box's
middle plate is drilled with the hole pattern; the unit bolts down with 4x
M3 cap screws (`bmsBoltLength`), their nuts in hex pockets in the plate's
underside. Bolt it on before the plate goes over the pack.

⚠ **Daly's current 1A active-balance unit is a different case.** The 4S 250A
BMS with a built-in 1A active balancer that Daly sells now is smaller: about
196 × 109 × 26mm by its sellers' listings
([B0F8NP28XT](https://www.amazon.com/DALY-BMS-12V-250A-Management/dp/B0F8NP28XT),
[B0DL33DY8Q](https://www.amazon.com/DALY-Balance-12V-24V-Bluetooth-Protection/dp/B0DL33DY8Q)),
not a Daly drawing. The unit here is the older board format of the
specification above: its label reads R05W1. A replacement bought today will
not fit the middle plate's holes: measure it and set the `bms…` parameters
before printing.
Daly publishes no CAD model or hole drawing for either.

The bay is `bmsBayHeight` tall: the unit, and room over it for its P−, the
SB175's two cables, which come out of its housing's rear onto its top, and the
SB175's housing, hung under the top plate over its connector end, its bolts'
nuts under it (see [The wiring](../README.md#the-wiring)). With no fan, nothing
on its top needs the air.

## Key electrical parameters (from the Daly 4S 250A specification)

| Parameter | Value |
|---|---|
| Continuous charge / discharge current | 250 A |
| Charge voltage | 14.6 V |
| Over-charge detect / release (per cell) | 3.7 V / 3.6 V |
| Over-discharge detect / release (per cell) | 2.6 V / 2.7 V |
| Over-current detect (charge / discharge) | 400 A / 600 A |
| Short-circuit protection | 320 µs detect, off-load release |
| Balance current | **1 A active** (this variant; the passive datasheet unit is 30 mA) |
| Main circuit internal resistance | < 20 mΩ |
| Working current / sleep current | 15 mA / 50 µA |
| Charge / discharge temp protection | -5…55 °C / -30…60 °C |
| Communication | Bluetooth (SMART BMS / DalyBMS app), UART, RS485 |

Common-port design: charge and discharge both pass through **B− / P−**. The
BMS sits in the pack's negative path; battery positive goes to the load/charger
through [the fuse](../README.md#the-fuse).

## Connecting — the order matters, and can destroy the BMS

Daly's own manual is explicit: **wiring the balance leads in the wrong order
destroys the unit and voids the warranty.** The balance-lead sense pins are
only rated for one-cell-per-step voltages; a lead landed on the wrong cell
puts several cells' worth of voltage across a single sense input.

Connect in this order:

1. **Main negative first.** Connect the BMS's large **B− cable to the pack's
   total negative** terminal: in this box, cell 4's, at the BMS's far end, on
   its P− side. Nothing else is connected yet.
2. **Balance leads, in strict ascending order, at the cells.** With the
   balance connector **not yet plugged into the BMS**, land the leads:
   - **Black → pack total negative** (the same node as B−).
   - **1st red → cell 1 positive** (the first cell up from total negative).
   - **2nd red → cell 2 positive**, and so on up the stack to cell 4.
3. **Verify with a multimeter before plugging in.** At the balance connector,
   measure each pin against the black lead. Each successive pin must read
   **one cell-voltage higher than the last** (~3.3 V per step at mid
   charge — roughly 3.3 / 6.6 / 9.9 / 13.2 V). If any pin reads *lower* than
   the previous pin, or steps by much more than one cell voltage, a lead is
   on the wrong terminal — **stop and fix it**. Only when the ladder reads
   correctly, plug the balance connector into the BMS.
4. **Power the unit on.** The Bluetooth module and MOSFETs stay inactive
   until a charger / power supply is connected between **P− and battery
   positive**, at least **0.6 V above the pack voltage**. Until then the BMS
   appears dead — this is normal, not a fault.

## Set it up before the first charge

Daly's defaults are not the rating plate's. Once the unit is awake, set in the
app:

- **Charge low-temperature protection at `cellChargeTempMin` or warmer.**
  Daly's specification stops charging only below −5 °C, and a LiFePO4 cell
  charged below freezing plates lithium. The sensor reads only where it is:
  fix it to a cell, clear of its vent and terminals.
- **Cell under-voltage protection at `cellCutoffVoltage`**, or set
  `cellCutoffVoltage` to what the BMS trips at: Daly's default is 2.6 V a
  cell, so the two disagree until one is set to the other.
- **Charge and discharge over-current protection at the plate's current**, the
  least of `bmsCurrent`, `sb175Current` and `fuseCurrent`: Daly's trips far
  above what the SB175, its cables and the fuse carry.
- **Cell over-voltage protection above `cellChargeVoltage`**, as Daly's is,
  and the charger at no more than the plate's charge voltage.

Decide them before printing the lettered panels: the rating plate's figures
come from the same parameters.

## Disconnecting — reverse order

1. **Unplug the balance connector from the BMS first.**
2. Then remove the balance leads from the cells.
3. **Remove the main B− cable last.**

Never break the B− connection while the balance connector is still plugged
in: the sense pins would then be the only ground reference and can be
damaged by the resulting potential shifts.

## Other cautions (from Daly's specification)

- Do not mix BMS chemistry ranges — a LiFePO4 BMS cannot be used on Li-po
  or Li-ion voltage ranges.
- Use the Daly-supplied cables; do not substitute others.
- Take anti-static precautions when handling the board.
- Do not let the heat-dissipation surface / metal heat sink contact the cell
  bodies or nickel strips — the anodised layer is insulating only until
  scratched, and heat conducted into a cell is a safety issue. (In this box
  the BMS is mounted on the middle plate, a full bay above the cells — this is
  satisfied by construction.)
- Do not connect two Daly BMS units in series. Parallel is permitted if each
  unit alone can carry the full load current.
- If behaviour is ever abnormal, stop using the unit until verified.

## Cable routing in the box

The pack's negative is on cell 4, at the BMS's far end, and its positive on
cell 1, at its connector end, both on the BMS's P− side: the busbars run
cell 1 to 2 and cell 3 to 4 on the B− side, cell 2 to 3 on the P− side. The
middle plate has three cable holes besides the four mounting holes, joining
the BMS bay to the pack bay; see [The wiring](../README.md#the-wiring) for the
routes and the parameters that place them.

- **B−**: turned round on its stud, out of its boot towards the far end,
  down beside the case through a slot in the middle plate, then under the
  plate across the cells to the pack's negative on cell 4. Its lug turns on
  the terminal to clear the far mounting bolt; the lead lies a few
  millimetres looser than its tightest bends.
- **P−**: turned round too, up beside the case onto its top, and back across
  it towards the connector end. The SB175's − comes out of its housing's
  rear and is bolted to it there, lug on lug: insulate the joint, since it
  lies on the case.
- **B+**: the SB175's + cable comes out of its housing's rear onto the BMS's
  top, turns back across it, and runs over its connector end and down the B+
  hole to the fuse on the pack's positive, on cell 1.
  It does not pass through the BMS.
- **Balance leads and the temperature sensor**: down through the balance hole,
  past the far end, to the cells. The last, on the pack's total positive, goes
  on cell 1's stud under its nut, on the cell's side of the fuse.
- **Bluetooth adapter**: in its cup on the BMS bay's end panel at the far
  end, its button under the window through the panel, its cap screwed down
  onto it. Its lead runs to it along the bay, into the open end of the plug's
  slot.

No cable crosses another. `bmsCableBendR` is the leads' tightest bend at the
cable's centreline: half their tightest loop measured across its outside, less
half the cable.
