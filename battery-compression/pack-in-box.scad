// pack-in-box.scad — the LF280K x4 compression assembly fitted inside an
// openscad-modular-box instance, plus a printed cradle to locate it. Follows the
// "consume as a library" pattern from openscad-modular-box/examples/: include
// both files, override box.scad's globals, set part="none" to suppress both
// libraries' own render switches, then compose manually.
//
// This is a fit-check, not a fully finished enclosure: there are no
// terminal/busbar access cutouts in the box panels, and the cradle only
// restrains lengthwise (Y) sliding at one end — see README.md for both as
// follow-up work.
//
// battery-assembly.scad builds the compression assembly with the STACK axis
// along its own local z (see that file's header) so its end plates can call
// openscad-modular-box's plate() directly. Physically the cells must stand
// upright with terminals up, so here the assembly is rotated 90 degrees about X:
//   local x (cell width)  -> box x (box_width)
//   local z (stack axis)  -> box y (box_depth, the box's long dimension)
//   local y (cell height) -> box z (vertical, up)
//
// Box sizing: box.scad's own posts sit flush with the plate edge (inset 0), so
// the 4 corner posts occupy a post_size-wide strip at every edge, and (with
// posts_along_depth=1) two more posts sit mid-span on the box's left/right
// (x=0/x=box_width) edges. A first pass sized the box from the pack's own
// footprint alone (ep_width/total_len + ~15-20mm) WITHOUT checking that against
// the post footprints — an actual solid intersection render caught a real
// ~8.85mm collision on both axes (verified with `intersection(){ union()
// place_posts(...); union() seated_pack(); }`, which must render EMPTY). The
// margins below are sized to clear post_size(25) plus the cradle rails/stop
// (see below), not just the pack itself.
//
// box_depth (the long axis) is bounded below by the pack's own length
// (assembly_len = 2 x end plates + the cell stack, ~310.5mm) PLUS the corner
// posts (25mm) that sit at BOTH ends of this axis — that post tax is
// unavoidable while the cells stand upright (this axis then must be a
// horizontal, "footprint" axis, since terminals-up requires the cell HEIGHT
// axis to be vertical instead). rod_protrusion (below, in battery-assembly.scad)
// was trimmed from 15mm to 5mm — a real minimum, not just an eyeballed cut: the
// nut is already recessed rod_nut_depth (5mm) INTO the plate via its pocket, so
// rod_protrusion is only the witness thread beyond the nut/plate face, not
// length the nut needs to sit on. Reorienting so the pack's long axis runs
// along box_height instead would drop the post tax entirely, but only by laying
// the cells on their side (terminals sideways, not up) — not done here; ask
// first if you want that traded off.

include <battery-assembly.scad>
include <../openscad-modular-box/box.scad>

box_width           = 278;   // clears the depth-edge posts (25mm) + cradle rails, each side
box_depth           = 390;   // clears the corner posts (25mm) at each end, each side — the
                              // longest dimension; can't get under ~385-390mm while the
                              // cells stand upright (see header comment above)
box_height          = 290;   // ep_height + ~2x20mm headroom for BMS/busbars on top
plate_corner_radius = 20;
post_size           = 25;    // must be >= plate_corner_radius
posts_along_width   = 0;
posts_along_depth   = 1;     // mid-span post on the long (depth) edges: the pack
                              // is heavy (4x 5.42kg cells + 2 printed end plates)

part = "none";   // suppress both box.scad's AND battery-assembly.scad's own
                  // render switches (they share this variable) — pack_part below
                  // drives this file's own switch instead.

/* [Cradle] */
// Lip rail wall thickness (restrains the pack from sliding laterally, x-axis)
cradle_wall       = 4;
// Lip rail / end-stop height off the bottom plate
cradle_height     = 15;
// Fit clearance between the pack's edge and the cradle (per side)
cradle_clearance  = 1;
// End-stop tab length along the depth (y) axis
cradle_stop_len   = 10;
// End-stop tab width (centred on box_width, kept clear of the corner posts —
// see the header comment; the corner posts occupy the outer post_size strip on
// each side, so the stop must be narrower than box_width - 2*post_size)
cradle_stop_width = 100;

// Total physical length of the compression assembly including both rods'
// protrusion (nut + washer + thread) beyond the outer face of each end plate.
total_len = assembly_len + 2 * rod_protrusion;

// The compression assembly, rotated upright and centred on the box's bottom
// plate. Not exploded — it always sits seated, regardless of the frame's gap.
module seated_pack() {
    translate([(box_width - ep_width) / 2, (box_depth - total_len) / 2, plate_thickness])
        translate([0, total_len - rod_protrusion, 0])
            rotate([90, 0, 0])
                compression_assembly(0);
}

// Two lip rails along the pack's long edges (restrain lateral/x sliding) plus
// one end-stop tab at the low-y end (restrains gross lengthwise/y sliding in
// that direction only — the open end still needs a strap or bracket once the
// pack is installed; see README.md).
module pack_cradle() {
    pack_x0 = (box_width - ep_width) / 2;
    pack_x1 = pack_x0 + ep_width;
    pack_y0 = (box_depth - total_len) / 2;
    color("Silver") {
        translate([pack_x0 - cradle_clearance - cradle_wall, pack_y0, plate_thickness])
            cube([cradle_wall, total_len, cradle_height]);
        translate([pack_x1 + cradle_clearance, pack_y0, plate_thickness])
            cube([cradle_wall, total_len, cradle_height]);
        translate([box_width / 2 - cradle_stop_width / 2,
                    pack_y0 - cradle_clearance - cradle_stop_len, plate_thickness])
            cube([cradle_stop_width, cradle_stop_len, cradle_height]);
    }
}

module pack_in_box(gap = 0) {
    frame_assembly(gap);
    seated_pack();
    pack_cradle();
}

// Debug/test (pack_part="collision_check"): the frame's posts intersected with
// the seated pack AND the cradle — every source is wrapped in its own union()
// so intersection() sees exactly 2 operands (each side has several sibling
// shapes; without this, intersection() ANDs every child pairwise and the result
// is trivially empty regardless of whether anything actually collides — the
// same gotcha noted in battery-assembly.scad's pack_rod_clearance_check()).
// Expect empty.
module pack_collision_check() {
    intersection() {
        union() place_posts(plate_thickness);
        union() { seated_pack(); pack_cradle(); }
    }
}

pack_part = "assembled";  // [assembled, exploded, collision_check]
if      (pack_part == "assembled")      pack_in_box(0);
else if (pack_part == "exploded")       pack_in_box(explode_gap);
else if (pack_part == "collision_check") pack_collision_check();
