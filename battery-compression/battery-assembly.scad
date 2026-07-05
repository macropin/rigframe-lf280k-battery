// battery-assembly.scad — LF280K x4 compression assembly
// ===========================================================================
// Two end plates clamp a 4-cell EVE LF280K stack (side by side along the cells'
// 72mm thickness, with 0.5mm yellow fibreglass separators between cells and on
// both outer faces) in compression, held by 6 M6 threaded rods.
//
// Coordinate system (millimetres). Deliberately mirrors openscad-modular-box's
// own convention of "the stacking axis is z", so the end plate can call
// openscad-modular-box's plate() module directly (its thickness always runs
// along ITS OWN z) with no rotation needed inside this file:
//   x in [0, ep_width]  — the cell's width axis  (173.7mm + left/right margins)
//   y in [0, ep_height] — the cell's height axis. The cell is BOTTOM-ALIGNED
//                          (y=0 to cell_height_total, no margin below it);
//                          ep_terminal_clearance adds extra plate height above
//                          the cell only, for terminals/busbars to clear.
//                          Terminals face +y, i.e. "up" in this local frame.
//   z in [0, assembly_len] — the axis the 4 cells sit side-by-side along and the
//                          6 M6 rods run parallel to.
// pack-in-box.scad rotates this whole assembly 90 degrees so the cells stand
// upright (terminals actually up) when it's placed inside a box.
//
// Both cell terminals and the vent live entirely on the cell's [x,z] top face
// (y = height) — see the repo root README.md for the datasheet reference — so
// they never intersect the clamped [x,y] faces or the rod holes, which sit
// entirely outside the cell footprint (see rod_layout() in lib/rods.scad).
// ===========================================================================

/* [Cell reference (EVE LF280K datasheet)] */
// Cell width
cell_width         = 173.7;
// Cell body height (excludes terminals)
cell_height_body   = 204.6;
// Cell total height (includes terminals)
cell_height_total  = 207.5;
// Cell thickness (per-cell contribution to the stack axis)
cell_thickness     = 72.0;
// Terminal-to-terminal spacing
cell_tab_distance  = 123.0;
// Cell weight (informational only)
cell_weight_kg     = 5.42;

/* [Stack] */
// Number of cells in the stack
stack_cell_count   = 4;
// Yellow fibreglass separator thickness (between cells and on both outer faces)
stack_separator_t  = 0.5;

/* [End plate] */
// NOTE: the plate's left/right margin (ep_margin) is no longer a free
// parameter — it is DERIVED (see [Hidden]) from the rod's exact 1.5mm
// battery clearance plus the nut/washer landing the rod needs outboard, so
// the plate is exactly as wide as those two requirements demand and no wider.
// Extra plate height ABOVE the cell (cell is bottom-aligned — see the file
// header), for terminals/busbars to clear. Plate height = cell_height_total +
// this.
ep_terminal_clearance = 25;
// Plate thickness
ep_thickness       = 10;
// Plate corner radius (cosmetic / edge-break only, not load bearing)
ep_corner_radius   = 6;
// Plate outer-edge chamfer
ep_edge_chamfer    = 1.5;
// Printed-in stiffening ribs on the outer face: evenly-spaced vertical ribs (0 = none)
ep_rib_count_v     = 3;
// Printed-in stiffening ribs on the outer face: evenly-spaced horizontal ribs (0 = none)
ep_rib_count_h     = 7;
// Rib thickness
ep_rib_thickness   = 4;
// Rib height (protrusion off the outer face)
ep_rib_height      = 6;

/* [Rods] */
// Rod nominal diameter (M6)
rod_diameter       = 6;
// Clearance from the ROD'S SURFACE to the battery (the cell edge) — exactly
// this, no more, no less: the rod centre sits rod_diameter/2 + this outside
// the cell footprint, and the plate margin derives from it (see [Hidden]).
rod_battery_clearance = 1.5;
// Clearance added to the rod hole diameter
rod_hole_clearance = 0.6;
// M6 hex nut across-flats (10mm) + fit clearance. No pocket is cut for it (see
// lib/end_plate.scad) — it's used only to size the ribs' keepout zone, a flat
// landing area for the nut/washer on the plate's outer face.
rod_nut_af         = 11.0;
// Rod stock proud of each end plate's outer face. With no pocket to recess the
// nut into (removed — see lib/end_plate.scad), the nut sits proud on the
// flat outer face; 5mm is the standard M6 hex nut thickness (ISO 4032), so the
// rod ends flush with the nut's outer face once fully threaded on — no extra
// witness thread beyond the nut. Also shrinks the assembly's overall length
// (see pack-in-box.scad: it drives the box's longest dimension).
rod_protrusion     = 5;

/* [Display] */
// What to render
part = "assembled"; // [assembled, exploded, end_plate, cell, rod_clearance, bom]
// Gap between parts in the exploded view
explode_gap = 30;

/* [Hidden] */
$fn = 48;
// Rod x geometry, inboard to outboard: the cell edge, then exactly
// rod_battery_clearance (1.5mm) of air to the rod's surface, then the rod
// (rod_diameter/2 to its centre), then the nut/washer landing — the nut's
// corner radius (across-flats incl. fit, converted to across-corners) plus a
// 2mm wall to the plate's side edge. The plate margin is the sum of all of
// it, so the plate is exactly as wide as the rod train requires.
rod_nut_r    = rod_nut_af / 2 / cos(30);                       // ~6.35
rod_inset    = rod_nut_r + 2;                                  // rod centre from plate side edge (~8.35)
ep_margin    = rod_inset + rod_diameter / 2 + rod_battery_clearance;  // cell edge from plate side edge (~12.85)
ep_width     = cell_width + 2 * ep_margin;                     // ~199.4
ep_height    = cell_height_total + ep_terminal_clearance;
rod_hole_d   = rod_diameter + rod_hole_clearance;
// The 3 rods in each side column are spaced one quarter of the cell's height
// apart, centred on the cell's own vertical middle. The cell is bottom-aligned
// (y=0), so its middle is simply cell_height_total/2 — no offset:
// ep_terminal_clearance only adds plate height ABOVE the cell and doesn't move
// the cell (or the rods centred on it) at all. See rod_layout() in lib/rods.scad.
rod_spacing  = cell_height_total / 4;
rod_center_y = cell_height_total / 2;
stack_len    = stack_cell_count * cell_thickness + (stack_cell_count + 1) * stack_separator_t;
assembly_len = stack_len + 2 * ep_thickness;

// BOSL2 + the openscad-modular-box modules this assembly reuses. Included
// directly (not via box.scad) so this file never sees box.scad's own parameter
// names at all — see pack-in-box.scad for the one place both get combined.
include <../openscad-modular-box/BOSL2/std.scad>
include <../openscad-modular-box/lib/util.scad>
include <../openscad-modular-box/lib/fasteners.scad>
include <../openscad-modular-box/lib/plate.scad>
include <lib/cell.scad>
include <lib/rods.scad>
include <lib/end_plate.scad>

// --- parameter validation ---------------------------------------------------
module validate_assembly() {
    assert(stack_cell_count >= 1, "stack_cell_count must be at least 1");
    assert(stack_separator_t >= 0, "stack_separator_t must be non-negative");
    assert(rod_battery_clearance > 0, "rod_battery_clearance must be positive");
    // The exact rod-to-battery clearance holds by construction (ep_margin and
    // rod_inset both derive from it); this pins the derivation against
    // accidental edits to either formula.
    assert(abs((ep_margin - rod_inset - rod_diameter / 2) - rod_battery_clearance) < 1e-9,
           "ep_margin / rod_inset derivation broke the exact rod-to-battery clearance");
    assert(rod_hole_d < rod_nut_af, "rod_hole_d must be smaller than rod_nut_af");
    assert(ep_terminal_clearance >= 0, "ep_terminal_clearance must be non-negative");
    assert(rod_spacing > 0, "rod_spacing must be positive");
    assert(rod_center_y - rod_spacing - (rod_nut_r + 2) >= 0,
           "the bottom rod's nut/washer landing area runs off the plate's bottom edge (reduce rod_spacing)");
    assert(rod_center_y + rod_spacing + (rod_nut_r + 2) <= ep_height,
           "the top rod's nut/washer landing area runs off the plate's top edge (reduce rod_spacing or increase ep_terminal_clearance)");
    assert(ep_thickness > 0, "ep_thickness must be positive");
    assert(ep_corner_radius > 0 && ep_corner_radius <= min(ep_width, ep_height) / 2,
           "ep_corner_radius must fit the plate footprint");
    assert(ep_edge_chamfer >= 0 && ep_edge_chamfer < ep_thickness / 2,
           "ep_edge_chamfer must be between 0 and half ep_thickness");
    assert(ep_rib_count_v >= 0, "ep_rib_count_v must be non-negative");
    assert(ep_rib_count_h >= 0, "ep_rib_count_h must be non-negative");
    assert(ep_rib_height >= 0, "ep_rib_height must be non-negative");
    assert(stack_len > 0, "stack_len must be positive");
}

// --- assembly ----------------------------------------------------------------

// Single source of truth for the 6 rod centres on this plate footprint.
function rod_centers() = rod_layout(ep_width, rod_inset, rod_center_y, rod_spacing);

// One end plate. top=false is the assembly's first plate (z=0..ep_thickness,
// outer face at z=0); top=true is the last plate (outer face at z=t).
module the_end_plate(top = false) {
    end_plate(ep_width, ep_height, ep_thickness, ep_corner_radius, ep_edge_chamfer,
              rod_centers(), rod_hole_d, rod_nut_af,
              ep_rib_count_v, ep_rib_count_h, ep_rib_thickness, ep_rib_height,
              ep_terminal_clearance, top);
}

// 4 cells + 5 separators (reference geometry only), centred in the plate's
// x margin band and bottom-aligned in y (see the file header), starting at
// z=0.
module battery_stack() {
    for (i = [0 : stack_cell_count])
        translate([ep_margin, 0, i * (cell_thickness + stack_separator_t)])
            separator(cell_width, cell_height_body, stack_separator_t);
    for (i = [0 : stack_cell_count - 1])
        translate([ep_margin, 0, stack_separator_t + i * (cell_thickness + stack_separator_t)])
            cell(cell_width, cell_height_body, cell_height_total, cell_thickness, cell_tab_distance);
}

// The full compression assembly: 2 end plates + the cell stack + 6 rods. `gap`
// spreads the parts apart for the exploded view (mirrors box.scad's
// frame_assembly(gap): plate 0 stays put, the stack rides up by 1 gap, plate 1
// rides up by 2 gaps).
module compression_assembly(gap = 0) {
    color("Gainsboro") the_end_plate(false);
    translate([0, 0, ep_thickness + gap])
        battery_stack();
    translate([0, 0, ep_thickness + stack_len + 2 * gap])
        color("Gainsboro") the_end_plate(true);
    rod_len = assembly_len + 2 * gap + 2 * rod_protrusion;
    for (c = rod_centers())
        translate([c[0], c[1], -rod_protrusion])
            rod_stock(rod_diameter, rod_len);
}

// Test/debug (part="rod_clearance"): intersect the cell stack with a rod of the
// nominal diameter at every column. Empty iff every rod clears the cell footprint
// over the whole stack length.
//
// Both sides are wrapped in their own explicit union() so intersection() always
// sees exactly 2 operands. battery_stack() and the rod loop each emit several
// sibling shapes; intersection() ANDs together EVERY child it's given (not the
// union of one side against the union of the other), and a module call with
// multiple top-level children inlines them as separate siblings of the
// surrounding boolean op rather than as one pre-unioned blob. Without the
// explicit union() wrappers, the disjoint cells/separators/rods would all be
// ANDed pairwise against each other and the result would be trivially empty
// regardless of whether a rod actually clears the stack.
module pack_rod_clearance_check() {
    ov = 1;
    intersection() {
        union() battery_stack();
        union()
            for (c = rod_centers())
                translate([c[0], c[1], -ov])
                    cylinder(h = stack_len + 2 * ov, d = rod_diameter);
    }
}

// --- bill of materials -------------------------------------------------------
module assembly_bom_report() {
    n_rod = len(rod_centers());
    echo(str("BOM|end_plate|2|", ep_thickness, "mm printed, ribbed"));
    echo(str("BOM|cell|", stack_cell_count, "|EVE LF280K, customer-supplied"));
    echo(str("BOM|separator|", stack_cell_count + 1, "|", stack_separator_t, "mm yellow fibreglass"));
    echo(str("BOM|rod|", n_rod, "|M", rod_diameter, " threaded rod, ~", assembly_len + 2 * rod_protrusion, "mm"));
    echo(str("BOM|nut|", 2 * n_rod, "|M", rod_diameter, " hex nut, 2 per rod"));
}

// --- render ------------------------------------------------------------------
validate_assembly();

if      (part == "assembled")     compression_assembly(0);
else if (part == "exploded")      compression_assembly(explode_gap);
else if (part == "end_plate")     the_end_plate(false);
else if (part == "cell")          cell(cell_width, cell_height_body, cell_height_total, cell_thickness, cell_tab_distance);
else if (part == "rod_clearance") pack_rod_clearance_check();
else if (part == "bom")           assembly_bom_report();
