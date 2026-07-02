// pack-in-box.scad — the LF280K x4 compression assembly fitted inside an
// openscad-modular-box instance, located by pockets in thickened top/bottom
// plates. Follows the "consume as a library" pattern from
// openscad-modular-box/examples/: include both files, override box.scad's
// globals, set part="none" to suppress both libraries' own render switches,
// then compose manually (the plates are customised, so frame_assembly() is
// not used — same as the radio-go-box example).
//
// This is a fit-check, not a fully finished enclosure: there are no
// terminal/busbar access cutouts in the box panels — see README.md for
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
// Pack location: the top and bottom plates are thickened by pack_pocket_depth
// (8mm) and a pocket the size of the pack's footprint — ep_width wide (x),
// assembly_len long (y, the two end plates + the cell stack) — is cut
// pack_pocket_depth into each plate's INNER face. The pack seats
// pack_pocket_depth into the bottom pocket and its top edge seats the same
// depth into the top plate's pocket, so once the box is bolted together the
// pack is fully captive on every axis — no separate cradle parts. The 6 rods
// protrude rod_protrusion beyond each end plate face but sit far above the
// pocket walls (the lowest rod row is ~50mm up the plate), so they overhang
// the groove's end walls without touching anything.
//
// Box sizing — box_width clears every post, so box_depth doesn't have to:
// box.scad's own posts sit flush with the plate edge (inset 0). A corner post
// occupies a small post_size x post_size footprint AT the corner — it has BOTH
// an x-range ([0,post_size] or [box_width-post_size,box_width]) AND a y-range
// ([0,post_size] or [box_depth-post_size,box_depth]) — so it only collides with
// something if BOTH ranges overlap. box_width below is sized so the pack's
// x-range sits ENTIRELY clear of every post's x-range, corner posts included.
// Once that's true, a corner post's y-range doesn't matter any more: it can
// share the exact same y as the pack's end plate and still not collide, because
// their x-ranges never overlap. So box_depth only needs to fit the pack's own
// length plus the pocket's end walls — not 2x the post size on top of that.
//
// Every claim above is checked, not just reasoned about: `part="collision_check"`
// renders `intersection(){ union() place_posts(...); union() seated_pack(); }`,
// which must be EMPTY. tests/run.py's `post_pack_clear` case runs this on
// every change.

include <battery-assembly.scad>
include <../openscad-modular-box/box.scad>

// box_width: the minimum that clears every post. Unlike box_depth (see below),
// the width HAS to carry the post clearance: the corner posts overlap the
// pack's y-range at both ends and the mid-depth posts overlap it at mid-span,
// so the pack must clear them all in x. Per side that is post_size (25) + a
// 2mm post-to-pack gap = 27mm. ep_width is referenceable here
// (battery-assembly.scad is included before box.scad — see the quirk note
// below), but post_size is not (box.scad's own later variable), hence the
// literal 27: recompute if you change post_size.
box_width           = ep_width + 2 * 27;   // 213.7 + 54 = 267.7
plate_corner_radius = 20;
post_size           = 25;    // must be >= plate_corner_radius
posts_along_width   = 0;
posts_along_depth   = 1;     // mid-span post on the long (depth) edges: the pack
                              // is heavy (4x 5.42kg cells + 2 printed end plates).
                              // Its x-position is clear of the pack regardless of
                              // box_depth — see header comment.

// The stock 8mm plate + the pocket depth, so a full 8mm of material remains
// under/over the pocket floor. (A literal: plate_thickness's own default and
// pack_pocket_depth are both unreferenceable at this evaluation point — see
// the quirk note below.)
plate_thickness     = 16;

// box_depth: just the pack's rod-tip-to-rod-tip length (assembly_len +
// 2*rod_protrusion = 310.5 + 2*5 = 320.5mm) plus a margin each end — NOT post
// clearance (see header comment). The margins are sized so the pocket's end
// walls come out 8mm thick, accounting for the fact that the pocket must
// swallow the end plates' RIB grids too (they protrude ep_rib_height = 6mm
// beyond each plate's outer face, right down at pocket level — a real
// collision the pocket-fit check caught when the pocket only covered the
// plate faces).
// box_depth MUST be a literal, not an expression referencing
// pack_margin_low/high: when the outer file reassigns a variable a library
// already defines (box_depth defaults to 165 in box.scad), OpenSCAD evaluates
// the override expression AT THE LIBRARY'S ORIGINAL DEFINITION SITE, so it can
// only reference variables already defined by that point in evaluation order.
// battery-assembly.scad's assembly_len/rod_protrusion qualify (it's included
// before box.scad); this file's own pack_margin_low/high do not (they come
// after the include), and even box.scad's own later variables like
// plate_thickness do not (defined below box_depth inside box.scad). Verified
// with isolated repros. If you change pack_margin_low/high or rod_protrusion,
// recompute this literal to match.
pack_margin_low  = 9.5;
pack_margin_high = 9.5;
box_depth        = 339.5;    // = assembly_len(310.5) + 2*rod_protrusion(10) + 9.5 + 9.5

// box_height: the pack seats pack_pocket_depth into BOTH plates' pockets, so
// the pocket-floor-to-pocket-floor distance must equal ep_height:
// box_height = ep_height + 2*(plate_thickness - pack_pocket_depth) =
// ep_height + 2*(16 - 8). ep_height is referenceable here
// (battery-assembly.scad is included before box.scad — see the quirk note
// above), but plate_thickness/pack_pocket_depth are not, hence the literal 8
// (= 16 - 8): recompute if you change either.
box_height          = ep_height + 2 * 8;   // 232.5 + 16 = 248.5

part = "none";   // suppress both box.scad's AND battery-assembly.scad's own
                  // render switches (they share this variable) — pack_part below
                  // drives this file's own switch instead.

/* [Pack pocket] */
// Pocket depth into each plate's inner face (= the extra plate thickness, so
// the remaining material under the pocket floor equals the stock 8mm plate)
pack_pocket_depth     = 8;
// Fit clearance between the pack and the pocket walls (per side)
pack_pocket_clearance = 0.5;

/* [Hidden] */
// Total physical length of the compression assembly including both rods'
// protrusion (nut + thread) beyond the outer face of each end plate.
total_len = assembly_len + 2 * rod_protrusion;
// Pocket footprint (plate-local x/y): the pack's end plates + stack PLUS the
// rib grids that protrude ep_rib_height beyond each end plate's outer face
// (the ribs run the plate's full height, so they reach pocket level), plus
// fit clearance. Centred in x; in y the pack's end-plate faces sit at
// pack_margin_low + rod_protrusion (see seated_pack), so the pocket starts
// a rib-height + clearance before that.
pocket_w  = ep_width + 2 * pack_pocket_clearance;
pocket_l  = assembly_len + 2 * (ep_rib_height + pack_pocket_clearance);
pocket_x0 = (box_width - pocket_w) / 2;
pocket_y0 = pack_margin_low + rod_protrusion - ep_rib_height - pack_pocket_clearance;

// The compression assembly, rotated upright and seated in the bottom plate's
// pocket (its base sits pack_pocket_depth below the plate's inner face). Not
// exploded — it always sits seated, regardless of the frame's gap.
module seated_pack() {
    translate([(box_width - ep_width) / 2, pack_margin_low,
                plate_thickness - pack_pocket_depth])
        translate([0, total_len - rod_protrusion, 0])
            rotate([90, 0, 0])
                compression_assembly(0);
}

// A top or bottom plate with the pack pocket cut into its INNER face. The
// bottom plate's inner face is z = plate_thickness; the top plate is built
// upright (outer face at z = t — see lib/plate.scad), so its inner face is
// z = 0.
module pocketed_plate(role) {
    eps = 0.01;
    z0 = role == "bottom" ? plate_thickness - pack_pocket_depth : -eps;
    difference() {
        the_plate(role);
        translate([pocket_x0, pocket_y0, z0])
            cube([pocket_w, pocket_l, pack_pocket_depth + eps]);
    }
}

// The box frame with pocketed plates + the seated pack. `gap` spreads the
// frame apart for the exploded view with the same distribution as box.scad's
// frame_assembly(gap): bottom plate fixed, posts ride 1 gap, top plate 2 gaps.
module pack_in_box(gap = 0) {
    color("Gainsboro") pocketed_plate("bottom");
    place_posts(plate_thickness + gap);
    translate([0, 0, box_height - plate_thickness + 2 * gap])
        color("Gainsboro") pocketed_plate("top");
    seated_pack();
}

// Debug/test (pack_part="collision_check"): the frame's posts intersected with
// the seated pack — each side is wrapped in its own union() so intersection()
// sees exactly 2 operands (each side has several sibling shapes; without this,
// intersection() ANDs every child pairwise and the result is trivially empty
// regardless of whether anything actually collides — the same gotcha noted in
// battery-assembly.scad's pack_rod_clearance_check()). Expect empty.
module pack_collision_check() {
    intersection() {
        union() place_posts(plate_thickness);
        union() seated_pack();
    }
}

// Debug/test (pack_part="pocket_check"): the pocketed plates intersected with
// the seated pack — empty iff the pockets are cut exactly where the pack (and
// its protruding rib grids) actually sits. This caught a real bug once: the
// pocket originally covered only the end-plate faces, and the ribs (which run
// the plate's full height, down to pocket level) punched into the pocket's
// end walls. Same explicit-union() intersection discipline as above.
module pack_pocket_check() {
    intersection() {
        union() {
            pocketed_plate("bottom");
            translate([0, 0, box_height - plate_thickness]) pocketed_plate("top");
        }
        union() seated_pack();
    }
}

pack_part = "assembled";  // [assembled, exploded, collision_check, pocket_check]
if      (pack_part == "assembled")      pack_in_box(0);
else if (pack_part == "exploded")       pack_in_box(explode_gap);
else if (pack_part == "collision_check") pack_collision_check();
else if (pack_part == "pocket_check")    pack_pocket_check();
