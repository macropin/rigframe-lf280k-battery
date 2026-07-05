// pack-in-box.scad — the LF280K x4 compression assembly fitted inside a
// two-level openscad-modular-box instance: the pack in the lower bay (located
// by pockets in thickened plates) and a Daly Smart BMS bay above it. Follows
// the "consume as a library" pattern from openscad-modular-box/examples/:
// include both files, override box.scad's globals, set part="none" to suppress
// both libraries' own render switches, then compose manually (the plates are
// customised and the two bays have different heights, so neither
// frame_assembly() nor the library's equal-bay `levels` parameter is used —
// this is the library README's documented "unequal bays" recipe).
//
// This is a fit-check, not a fully finished enclosure: there are no
// terminal/busbar access cutouts in the box panels, and no wire pass-through
// in the middle plate (the BMS mounting holes ARE drilled) — see README.md
// for follow-up work.
//
// battery-assembly.scad builds the compression assembly with the STACK axis
// along its own local z (see that file's header) so its end plates can call
// openscad-modular-box's plate() directly. Physically the cells must stand
// upright with terminals up, so here the assembly is rotated 90 degrees about X:
//   local x (cell width)  -> box x (box_width)
//   local z (stack axis)  -> box y (box_depth, the box's long dimension)
//   local y (cell height) -> box z (vertical, up)
//
// Levels (bottom to top):
//   bottom plate (16, pack pocket in its top face)
//   bay 1: the pack, bay1_post_h = ep_height - 2*pack_pocket_depth posts
//   middle plate (16, pack pocket in its BOTTOM face; BMS sits on its top)
//   bay 2: the BMS, bms_bay_height posts
//   top plate (16, head-counterbored like the bottom — see fastening below)
//
// Fastening: post_fastening="joiner" — every post carries a full-height hex
// cut capturing a hex joiner (coupling nut); cap bolts thread into the
// joiners through the plates. BOTH outer plates get a plain ROUND head
// counterbore (the library's the_plate() drops the hex nut pocket outside
// through mode — no hex rebates on the outer faces). Per column, bottom to
// top: a cap bolt up through the bottom plate into bay 1's joiner; a short
// M5 stud through the middle plate's plain hole coupling bay 1's joiner to
// bay 2's (bolts from both middle-plate faces would collide on the shared
// axis inside it — the stud is the two-bay extension of the library's
// single-bay joiner scheme); a cap bolt down through the top plate into
// bay 2's joiner.
//
// BMS bay: sized for a Daly Smart BMS, LiFePO4 4S 250A 1A-active-balance BT,
// per the user's measurements of the actual unit (see the [BMS bay]
// parameters). It lies flat on the middle plate, long axis along y (its body
// does NOT fit across x between the mid-depth posts — only ~203.4mm clear),
// centred both ways, and is bolted down through 4 holes drilled in the middle
// plate matching the unit's own (unthreaded, M3/M3.5) mounting holes.
// bms_bay_height defaults to 40mm: the unit is 32mm thick, so the originally
// proposed 30mm bay would NOT fit it, and its fans want air above them —
// 40mm gives 8mm of that.
//
// Pack location: bottom and middle plates are thickened by pack_pocket_depth
// (8mm) and a pocket the size of the pack's footprint — ep_width wide (x),
// assembly_len long (y) plus the end plates' protruding rib grids — is cut
// pack_pocket_depth into each facing surface. The pack seats ~7.5mm into both
// (a pack_pocket_clearance = 0.5mm vertical fit gap at each floor, matching
// the lateral pocket clearance), so once the box is rodded together it is
// captive on every axis with a light slip fit. The pack's 6 M6 rods protrude
// rod_protrusion beyond each end plate face but sit far above the pocket
// walls, so they overhang them without touching.
//
// Box sizing — box_width clears every post, so box_depth doesn't have to:
// box.scad's own posts sit flush with the plate edge (inset 0). A corner post
// occupies a small post_size x post_size footprint AT the corner — it has BOTH
// an x-range AND a y-range, so it only collides with something if BOTH ranges
// overlap. box_width below is sized so the pack's x-range sits ENTIRELY clear
// of every post's x-range, corner posts included; box_depth then only needs to
// fit the pack's own length plus the pocket's end walls.
//
// Every claim above is checked, not just reasoned about: `part=
// "collision_check"` (posts of both bays vs the pack AND the BMS) and
// `part="pocket_check"` (pocketed plates vs the pack) must both render EMPTY;
// tests/run.py runs both on every change.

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
box_width           = ep_width + 2 * 27;   // ~199.4 + 54 = ~253.4
plate_corner_radius = 20;
post_size           = 25;    // must be >= plate_corner_radius
posts_along_width   = 0;
posts_along_depth   = 1;     // mid-span post on the long (depth) edges: the pack
                              // is heavy (4x 5.42kg cells + 2 printed end plates).
                              // Its x-position is clear of the pack regardless of
                              // box_depth — see header comment.
post_fastening      = "joiner";    // hex joiner (coupling nut) captured in each
                              // post, cap bolts from the outer plates — which
                              // therefore get round head counterbores, not hex
                              // nut pockets (see header)

// Wall panels on all four sides: the grooves are ALWAYS cut (into the plates
// via the_plate()/all_panel_rects(), and into the posts in place_posts_h()
// below), so every rendered plate and post carries them. Whether the panels
// themselves are DRAWN in the composed views is this file's own
// show_side_panels toggle further down — the previews show just the grooves.
panel_seats_in_posts = true;
groove_front         = true;
groove_back          = true;
groove_left          = true;
groove_right         = true;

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

// box_height, bottom to top: bottom plate (16) + pack bay (ep_height - 2*8 +
// 2*0.5, the pack seats ~7.5 into the bottom and middle pockets and floats
// pack_pocket_clearance = 0.5 off each pocket floor — see seated_pack) +
// middle plate (16) + BMS bay (40) + top plate (16) = ep_height + 73.
// ep_height is referenceable here (battery-assembly.scad is included before
// box.scad — see the quirk note above), but plate_thickness / pack_pocket_depth
// / pack_pocket_clearance / bms_bay_height are not, hence the literal 73
// (= 2*(16-8) + 2*0.5 + 16 + 40): recompute if you change any of them.
box_height          = ep_height + 73;   // 232.5 + 73 = 305.5

part = "none";   // suppress both box.scad's AND battery-assembly.scad's own
                  // render switches (they share this variable) — pack_part below
                  // drives this file's own switch instead.

/* [Pack pocket] */
// Pocket depth into the bottom/middle plate's facing surface (= the extra
// plate thickness, so the remaining material equals the stock 8mm plate)
pack_pocket_depth     = 8;
// Fit clearance between the pack and the pocket walls (per side)
pack_pocket_clearance = 0.5;

/* [BMS bay] */
// Daly Smart BMS LiFePO4 4S 250A 1A-active-balance BT — dimensions measured
// from the ACTUAL unit (slightly larger than Daly's generic 4S 250A datasheet
// drawing of 221 x 130 x 32):
// Width, INCLUDING the B+ and B- connectors
bms_width          = 150;
// Body length (the unit itself)
bms_body_length    = 225;
// Safer along-length clearance to allow for cable bending at the ends
bms_clearance_length = 270;
// Thickness (includes the cooling fans)
bms_thickness      = 32;
// 4 unthreaded mounting holes (fit an M3 or M3.5 bolt): spaced 112mm across
// the narrow (width) dimension and 184mm along the longest dimension, the
// near pair aligned to the battery-connector end of the BMS, offset 8mm.
bms_hole_spacing_w  = 112;
bms_hole_spacing_l  = 184;
bms_hole_end_offset = 8;
// Clearance hole drilled in the middle plate (M3.5 close fit; M3 also fits)
bms_bolt_hole_d     = 3.7;
// Clear height of the BMS bay (between the middle plate's top face and the
// top plate's underside). The BMS is 32mm thick, so 30mm would NOT fit —
// 40mm covers it plus 8mm of airflow over the fans.
bms_bay_height = 40;

/* [BMS cable holes] */
// Pass-throughs drilled in the middle plate so the BMS cables reach the pack
// bay below. All three sit in clear plate PAST the BMS bolt holes (a 20mm hole
// won't fit in the 8mm gap between the near bolt row and the body edge, so
// they go beyond the body end), over the cells' terminal-clearance zone,
// clear of the seated pack's end plates, the rod holes and the pocket walls.
// Two POWER holes (B- / P-), past the BMS's connector ("bottom", low-y) end.
// Symmetric about the plate centreline and aligned with the BMS bolt-hole
// columns (x = centre +/- bms_hole_spacing_w/2), so each power cable drops
// straight down alongside its nearest mounting bolt. Larger than the balance
// hole (the heavy B-/P- cables). Setback = body-edge-to-hole-centre.
bms_power_hole_d       = 22;
bms_power_hole_setback = 25;
// One BALANCE hole (the balance loom), past the far ("top", high-y) end,
// offset to the left.
bms_balance_hole_d       = 22;
bms_balance_hole_setback = 15;
bms_balance_hole_x_off   = 40;

/* [SB175 connector (top plate)] */
// An Anderson SB175 high-current connector mounts on the TOP plate's outer
// face, at the same (low-y) end as the BMS leads below. Housing dimensions
// and mounting-hole pattern from Anderson's official DS-SB175 datasheet:
// housing 79.5 x 53.1 x 28.6mm, 2x mounting holes 0.26" [6.6mm] through the
// housing on its long-axis centreline, spaced 1.13" [28.6mm], the first
// 0.44" [11.2mm] from the mating face. Mounted centred in x, mating face
// toward the low-y plate edge, cables exiting toward mid-plate.
sb175_body_len     = 79.5;
sb175_body_w       = 53.1;
sb175_body_h       = 28.6;
sb175_hole_d       = 6.6;    // matches the housing's own holes; M6 bolts
sb175_hole_spacing = 28.6;
sb175_face_offset  = 11.2;   // mating face -> first hole centre
// Mating face's distance in from the plate's low-y edge
sb175_edge_margin  = 10;
// Cable pass-through behind the connector, toward mid-plate: diameter and
// body-rear-to-hole-centre setback (room for the heavy cables to bend down)
sb175_cable_hole_d       = 22;
sb175_cable_hole_setback = 25;

/* [Side panels] */
// Draw the wall panels in the composed views? The grooves are always cut into
// the plates and posts regardless; this only controls whether the panels
// themselves are rendered (kept off in the committed previews so they don't
// obscure the frame — the exploded preview turns them on with a big
// side_panel_offset so they float clear off to the sides).
show_side_panels  = false;
// Slide each drawn panel outward along its wall's normal (visualisation only)
side_panel_offset = 0;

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
// Level z's (see the header's bottom-to-top list). bay1_post_h includes
// 2*pack_pocket_clearance so the pocket-floor-to-floor span exceeds the pack
// height by that much — the pack floats pack_pocket_clearance off each floor
// (see seated_pack).
bay1_post_h = ep_height - 2 * pack_pocket_depth + 2 * pack_pocket_clearance;  // pack bay posts (217.5)
mid_z       = plate_thickness + bay1_post_h;          // middle plate bottom face (233.5)
bms_floor_z = mid_z + plate_thickness;                // middle plate top face (249.5)
top_z       = bms_floor_z + bms_bay_height;           // top plate bottom face (289.5)
// BMS placement: body centred in x and y, battery-connector end facing low y.
// The 270mm cable-bend clearance zone (centred on the body) must fit between
// the corner posts: box_depth - 2*post_size = 289.5 >= 270. The mounting-hole
// pattern is referenced from the connector end: near pair at
// bms_hole_end_offset, far pair bms_hole_spacing_l further, both pairs
// bms_hole_spacing_w apart centred across the body's width.
bms_x0 = (box_width - bms_width) / 2;
bms_y0 = (box_depth - bms_body_length) / 2;
// BMS cable-hole centres (middle-plate local x/y). Power pair: below the
// connector-end body edge (bms_y0), right of centre; balance: above the far
// body edge (bms_y0 + bms_body_length), left of centre.
bms_power_hole_y   = bms_y0 - bms_power_hole_setback;
bms_balance_hole_y = bms_y0 + bms_body_length + bms_balance_hole_setback;
bms_power_hole_xs  = [box_width / 2 - bms_hole_spacing_w / 2,
                      box_width / 2 + bms_hole_spacing_w / 2];
bms_balance_hole_x = box_width / 2 - bms_balance_hole_x_off;
// SB175 placement (top-plate local x/y): centred in x, mating face
// sb175_edge_margin in from the low-y edge, so the body spans y
// [sb175_edge_margin, sb175_edge_margin + sb175_body_len]. The two mounting
// bolts land in the BMS bay's free zone IN FRONT of the BMS body (which
// starts at bms_y0 = 57.25 — both bolt y's are below that); the cable hole
// behind the body sits over the BMS, so the cables route sideways in the
// 8mm gap above it toward its terminals.
sb175_x        = box_width / 2;
sb175_hole_ys  = [sb175_edge_margin + sb175_face_offset,
                  sb175_edge_margin + sb175_face_offset + sb175_hole_spacing];
sb175_cable_hole_y = sb175_edge_margin + sb175_body_len + sb175_cable_hole_setback;

// The compression assembly, rotated upright and seated in the bottom plate's
// pocket. Its base floats pack_pocket_clearance above the bottom pocket floor
// and its top the same distance below the middle pocket floor (the pocket span
// exceeds the pack height by 2*pack_pocket_clearance — see bay1_post_h). This
// is a real vertical fit gap matching the lateral pocket clearance, and it
// keeps the pack's end-plate faces off the pocket floors, so the fit-check
// intersections stay clean (no coincident-face slivers). Not exploded — it
// always sits seated, regardless of the frame's gap.
module seated_pack() {
    translate([(box_width - ep_width) / 2, pack_margin_low,
                plate_thickness - pack_pocket_depth + pack_pocket_clearance])
        translate([0, total_len - rod_protrusion, 0])
            rotate([90, 0, 0])
                compression_assembly(0);
}

// Reference block for the Daly BMS (fit-check only, not a printed part):
// lying flat on the middle plate, long axis along y, centred in x and y,
// battery-connector end facing low y.
// `shrink` insets the block on every side; the fit checks pass a hair of it
// so that the intended face-on-face CONTACT with the plate it rests on isn't
// reported as an overlap (a coincident-face intersection renders as a
// degenerate zero-volume shell, which would fail the expect-empty test).
module seated_bms(shrink = 0) {
    color("FireBrick")
        translate([bms_x0 + shrink, bms_y0 + shrink, bms_floor_z + shrink])
            cube([bms_width       - 2 * shrink,
                  bms_body_length - 2 * shrink,
                  bms_thickness   - 2 * shrink]);
}

// The 4 BMS mounting-hole negatives, drilled through the middle plate
// (middle-plate local z 0..plate_thickness): matching the unit's own
// unthreaded holes so it can be bolted down with M3/M3.5 bolts and nuts (the
// nut ends up in the pack bay's terminal-clearance zone, ~25mm above the cell
// tops — clear of everything).
module bms_hole_cuts() {
    eps = 0.01;
    for (hx = [-bms_hole_spacing_w / 2, bms_hole_spacing_w / 2])
        for (i = [0, 1])
            translate([box_width / 2 + hx,
                       bms_y0 + bms_hole_end_offset + i * bms_hole_spacing_l,
                       -eps])
                cylinder(h = plate_thickness + 2 * eps, d = bms_bolt_hole_d);
}

// The 3 BMS cable pass-throughs drilled through the middle plate: two power
// holes (connector end, right) + one balance hole (far end, left). See the
// [BMS cable holes] parameters.
module bms_cable_hole_cuts() {
    eps = 0.01;
    for (x = bms_power_hole_xs)                       // heavy B-/P- cables
        translate([x, bms_power_hole_y, -eps])
            cylinder(h = plate_thickness + 2 * eps, d = bms_power_hole_d);
    translate([bms_balance_hole_x, bms_balance_hole_y, -eps])   // balance loom
        cylinder(h = plate_thickness + 2 * eps, d = bms_balance_hole_d);
}

// The SB175's hole negatives, drilled through the top plate (top-plate local
// z 0..plate_thickness): the 2 M6 mounting holes matching the housing's own
// Ø6.6 pattern, plus the Ø22 cable pass-through behind the body.
module sb175_hole_cuts() {
    eps = 0.01;
    for (y = sb175_hole_ys)
        translate([sb175_x, y, -eps])
            cylinder(h = plate_thickness + 2 * eps, d = sb175_hole_d);
    translate([sb175_x, sb175_cable_hole_y, -eps])
        cylinder(h = plate_thickness + 2 * eps, d = sb175_cable_hole_d);
}

// The top plate (head counterbores in joiner mode) with the SB175's
// mounting + cable holes.
module top_plate() {
    difference() {
        the_plate("top");
        sb175_hole_cuts();
    }
}

// Reference block for the SB175 housing (fit-check only): standing on the top
// plate's outer face, mating face toward the low-y edge. Same `shrink`
// convention as seated_bms() for the fit checks' resting contact.
module seated_sb175(shrink = 0) {
    color("DimGray")
        translate([sb175_x - sb175_body_w / 2 + shrink,
                   sb175_edge_margin + shrink,
                   top_z + plate_thickness + shrink])
            cube([sb175_body_w - 2 * shrink,
                  sb175_body_len - 2 * shrink,
                  sb175_body_h - 2 * shrink]);
}

// A plate with the pack pocket cut into the face that meets the pack: the
// bottom plate's top face (z = plate_thickness), or the middle plate's bottom
// face (z = 0). "middle" uses box.scad's middle-plate role: a plain
// through-hole at every column (the through-rod passes straight through it) —
// and additionally gets the 4 BMS mounting holes and the 3 BMS cable
// pass-throughs drilled through it.
module pocketed_plate(role) {
    eps = 0.01;
    z0 = role == "bottom" ? plate_thickness - pack_pocket_depth : -eps;
    difference() {
        the_plate(role);
        translate([pocket_x0, pocket_y0, z0])
            cube([pocket_w, pocket_l, pack_pocket_depth + eps]);
        if (role == "middle") { bms_hole_cuts(); bms_cable_hole_cuts(); }
    }
}

// Both tiers of posts. box.scad's own place_posts() uses the global
// post_height (derived from box_height as a single bay), so this local mirror
// of it takes the height explicitly — the two bays are different heights (the
// library README's "unequal bays" recipe: same footprint and layout per bay,
// only the post length varies). Like the original, each post gets the wall
// panel grooves cut through it (the wall_rects() footprints, extruded the
// full post height).
module place_posts_h(z, h) {
    tools = wall_rects();
    for (p = post_layout(box_width, box_depth, 0, post_size,
                         posts_along_width, posts_along_depth)) {
        is_corner = (p[2] == 0 && p[3] == 0);
        cang = (p[0] > box_width / 2)
               ? (p[1] > box_depth / 2 ? 180 :  90)
               : (p[1] > box_depth / 2 ? 270 :   0);
        translate([0, 0, z])
            color("SteelBlue")
            difference() {
                translate([p[0] - post_size / 2, p[1] - post_size / 2, 0])
                    if (is_corner)
                        rotate_about_centre(cang)
                            corner_post(h, post_size, corner_inner_chamfer, corner_round,
                                        post_bore_d, bolt_engagement, bored_through, joiner_mode);
                    else
                        post(h, post_size, post_bore_d, bolt_engagement, bored_through, joiner_mode);
                for (t = tools)
                    translate([t[0], t[1], -1])
                        cube([t[2] - t[0], t[3] - t[1], h + 2]);
            }
    }
}

// One bay's wall panels, seated in the grooves. Panel sizes derive from the
// grooves via the library's panel_boxes() (so they can never disagree), fed
// this bay's own height — box.scad's place_panels() assumes equal bays, which
// ours aren't. `out` slides each panel outward along its wall's normal
// (visualisation only — used by the exploded preview so the panels float
// clear of the frame instead of obscuring it).
module place_bay_panels(base_z, bay_h, out = 0) {
    boxes = panel_boxes(wall_rects(), panel_groove_width, panel_groove_depth,
                        panel_groove_clearance, plate_thickness, bay_h);
    for (b = boxes) {
        thin_x = b[3] < b[4];   // left/right wall (thickness runs along x)
        dx = thin_x  ? (b[0] < box_width / 2 ? -out : out) : 0;
        dy = !thin_x ? (b[1] < box_depth / 2 ? -out : out) : 0;
        translate([b[0] + dx, b[1] + dy, base_z + b[2]])
            color("BurlyWood") panel([b[3], b[4], b[5]]);
    }
}

// The two-level box + pack + BMS (+ optionally the wall panels). `gap`
// spreads the stack apart for the exploded view (each element one step
// further up, mirroring box.scad's frame_assembly(gap) distribution; each
// bay's panels ride with that bay's posts). The pack stays seated in the
// bottom pocket; the BMS rides with the middle plate it sits on.
module pack_in_box(gap = 0) {
    color("Gainsboro") pocketed_plate("bottom");
    place_posts_h(plate_thickness + gap, bay1_post_h);
    if (show_side_panels)
        place_bay_panels(gap, bay1_post_h + 2 * plate_thickness, side_panel_offset);
    translate([0, 0, 2 * gap]) {
        color("Gainsboro") translate([0, 0, mid_z]) pocketed_plate("middle");
        seated_bms();
    }
    place_posts_h(bms_floor_z + 3 * gap, bms_bay_height);
    if (show_side_panels)
        place_bay_panels(mid_z + 3 * gap, bms_bay_height + 2 * plate_thickness, side_panel_offset);
    translate([0, 0, 4 * gap]) {
        translate([0, 0, top_z])
            color("Gainsboro") top_plate();   // head-counterbored plate + SB175 holes
        seated_sb175();                        // rides with the plate it bolts to
    }
    seated_pack();
}

// Debug/test (pack_part="collision_check"): both bays' posts intersected with
// the seated pack AND the BMS — each side is wrapped in its own union() so
// intersection() sees exactly 2 operands (each side has several sibling
// shapes; without this, intersection() ANDs every child pairwise and the
// result is trivially empty regardless of whether anything actually collides —
// the same gotcha noted in battery-assembly.scad's pack_rod_clearance_check()).
// Expect empty.
module pack_collision_check() {
    intersection() {
        union() {
            place_posts_h(plate_thickness, bay1_post_h);
            place_posts_h(bms_floor_z, bms_bay_height);
            // panels seated (regardless of the show_side_panels display toggle)
            place_bay_panels(0, bay1_post_h + 2 * plate_thickness);
            place_bay_panels(mid_z, bms_bay_height + 2 * plate_thickness);
        }
        union() { seated_pack(); seated_bms(0.01); }
    }
}

// Debug/test (pack_part="pocket_check"): the pocketed plates (and the plain
// top plate) intersected with the seated pack + BMS — empty iff the pockets
// are cut exactly where the pack (and its protruding rib grids) actually sits
// and the BMS fits its bay. This caught a real bug once: the pocket
// originally covered only the end-plate faces, and the ribs (which run the
// plate's full height, down to pocket level) punched into the pocket's end
// walls. Same explicit-union() intersection discipline as above.
module pack_pocket_check() {
    intersection() {
        union() {
            pocketed_plate("bottom");
            translate([0, 0, mid_z]) pocketed_plate("middle");
            translate([0, 0, top_z]) top_plate();
        }
        union() { seated_pack(); seated_bms(0.01); }
    }
}

pack_part = "assembled";  // [assembled, exploded, middle_plate, top_plate, panels, collision_check, pocket_check]
if      (pack_part == "assembled")      pack_in_box(0);
else if (pack_part == "exploded")       pack_in_box(explode_gap);
else if (pack_part == "middle_plate")   pocketed_plate("middle");   // pack pocket underneath + BMS holes
else if (pack_part == "top_plate")      top_plate();                // bolt counterbores + SB175 mounting/cable holes
else if (pack_part == "panels") {       // both bays' wall panels, seated (for export/inspection)
    place_bay_panels(0, bay1_post_h + 2 * plate_thickness);
    place_bay_panels(mid_z, bms_bay_height + 2 * plate_thickness);
}
else if (pack_part == "collision_check") pack_collision_check();
else if (pack_part == "pocket_check")    pack_pocket_check();
