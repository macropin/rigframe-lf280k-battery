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
// Box sizing — box_width clears every post, so box_depth doesn't have to:
// box.scad's own posts sit flush with the plate edge (inset 0). A corner post
// occupies a small post_size x post_size footprint AT the corner — it has BOTH
// an x-range ([0,post_size] or [box_width-post_size,box_width]) AND a y-range
// ([0,post_size] or [box_depth-post_size,box_depth]) — so it only collides with
// something if BOTH ranges overlap. box_width below is sized so the pack's
// x-range (and the cradle rails just outside it) sits ENTIRELY clear of every
// post's x-range, corner posts included. Once that's true, a corner post's
// y-range doesn't matter any more: it can share the exact same y as the pack's
// end plate and still not collide, because their x-ranges never overlap. So
// box_depth only needs to fit the pack's own length (assembly_len +
// 2*rod_protrusion) plus a couple of small margins — not 2x the post size on
// top of that. (An earlier pass gave box_depth its own ~25mm+margin allowance
// per end "to clear the corner posts", which turned out to be unnecessary once
// box_width already does that job — the pack's end plates now sit right beside
// the corner posts, not inset from them.)
//
// Every claim above is checked, not just reasoned about: `part="collision_check"`
// renders `intersection(){ union() place_posts(...); union() { seated_pack();
// pack_cradle(); } }`, which must be EMPTY. tests/run.py's `post_pack_clear`
// case runs this on every change.

include <battery-assembly.scad>
include <../openscad-modular-box/box.scad>

// box_width: the minimum that clears every post. Unlike box_depth (see below),
// the width HAS to carry the post clearance: the corner posts overlap the
// pack's y-range at both ends and the mid-depth posts overlap it at mid-span,
// so the pack and its cradle rails must clear them all in x. Per side that is
// post_size (25) + cradle rail (cradle_wall 4 + cradle_clearance 1) + a 2mm
// post-to-rail gap = 32mm. ep_width is referenceable here (battery-assembly.scad
// is included before box.scad — see the quirk note below), but post_size and
// the cradle_* values are not (box.scad's own later variable / this file's own
// variables), hence the literal 32: recompute if you change post_size,
// cradle_wall or cradle_clearance.
box_width           = ep_width + 2 * 32;   // 213.7 + 64 = 277.7
plate_corner_radius = 20;
post_size           = 25;    // must be >= plate_corner_radius
posts_along_width   = 0;
posts_along_depth   = 1;     // mid-span post on the long (depth) edges: the pack
                              // is heavy (4x 5.42kg cells + 2 printed end plates).
                              // Its x-position is clear of the pack regardless of
                              // box_depth — see header comment.

// box_depth: just the pack's own length (assembly_len + 2*rod_protrusion = 310.5 +
// 2*5 = 320.5mm) plus two small margins — NOT post clearance (see header comment).
// The margins are asymmetric: pack_margin_low (12mm) must fit the cradle's
// end-stop tab (cradle_stop_len + cradle_clearance, defined below) plus a hair;
// pack_margin_high (5mm) is just wall/assembly tolerance, since nothing else
// needs room at that end. box_depth MUST be a literal, not an expression
// referencing pack_margin_low/high: when the outer file reassigns a variable a
// library already defines (box_depth defaults to 165 in box.scad), OpenSCAD
// evaluates the override expression AT THE LIBRARY'S ORIGINAL DEFINITION SITE,
// so it can only reference variables already defined by that point in
// evaluation order. battery-assembly.scad's assembly_len/rod_protrusion qualify
// (it's included before box.scad); this file's own pack_margin_low/high do not
// (they come after the include), and even box.scad's own later variables like
// plate_thickness do not (defined below box_depth inside box.scad). Verified
// with isolated repros. If you change pack_margin_low/high or rod_protrusion,
// recompute this literal to match.
pack_margin_low  = 12;
pack_margin_high = 5;
box_depth        = 337.5;    // = assembly_len(310.5) + 2*rod_protrusion(10) + 12 + 5

// box_height: the interior height (between the bottom and top plates' inner
// faces) exactly equals the compression end plates' height, so the panels span
// floor to lid flush, with no headroom — the terminal clearance the cells need
// is already inside ep_height (the plate is ep_terminal_clearance taller than
// the cell). ep_height is referenceable here (battery-assembly.scad is included
// before box.scad, so it's defined by box_height's evaluation point — see the
// quirk note above), but plate_thickness is NOT: box.scad defines it AFTER
// box_height in its own file, so it's still undef when this override is
// evaluated. Hence the literal 8 (box.scad's plate_thickness default) —
// recompute if you ever override plate_thickness.
box_height          = ep_height + 2 * 8;   // 232.5 + 16 = 248.5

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

// The compression assembly, rotated upright and seated at the low-y end of the
// box's bottom plate (not centred in y — see pack_margin_low/high above). Not
// exploded — it always sits seated, regardless of the frame's gap.
module seated_pack() {
    translate([(box_width - ep_width) / 2, pack_margin_low, plate_thickness])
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
    pack_y0 = pack_margin_low;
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
