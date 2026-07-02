// lib/end_plate.scad — the compression end plate: a rounded-rect slab (reusing
// openscad-modular-box's plate()/chamfered_slab()) with a 6-hole M6 rod pattern
// and printed-in stiffening ribs on the outer face.
//
// Depends on lib/util.scad (chamfered_slab), lib/fasteners.scad (plate_pocket,
// nut_pocket_void) and lib/plate.scad (plate()) already being included — see
// battery-assembly.scad.

// w, h, t: plate width / height / thickness. r, ch: corner radius / edge chamfer.
// centers: rod hole positions, [[x,y], ...] (see rod_layout()). hole_d: rod
// clearance hole diameter. nut_af / nut_depth: hex nut pocket sized to the rod's
// nut, recessed into the OUTER face at every rod.
// rib_count_v / rib_count_h / rib_t / rib_h: a printed-in stiffening rib grid on
// the outer face — rib_count_v evenly-spaced vertical ribs crossed with
// rib_count_h evenly-spaced horizontal ribs (self-supporting walls — no
// overhangs, prints flat with no supports).
// top: false => outer (nut-pocket / rib) face is z=0; true => outer face is z=t —
// mirrors openscad-modular-box's the_plate("bottom"/"top") convention, so the two
// end plates of a stack are the same module called with opposite `top`.
module end_plate(w, h, t, r, ch, centers, hole_d, nut_af, nut_depth,
                 rib_count_v, rib_count_h, rib_t, rib_h, top = false) {
    union() {
        plate(w, h, t, r, ch, centers, hole_d,
              false, 0, 0, !top,           // no head counterbore
              [], 0,                        // no panel grooves
              true, nut_af, nut_depth,      // hex nut pocket at every rod, outer face
              false);
        end_plate_ribs(w, h, t, centers, nut_af, rib_count_v, rib_count_h, rib_t, rib_h, top);
    }
}

// A grid of rib_count_v evenly-spaced vertical ribs crossed with rib_count_h
// evenly-spaced horizontal ribs on the plate's outer face, clipped clear of
// every rod's nut-pocket boss (a keepout disc, nut circumscribed radius + a
// small wall margin) so the ribs never intrude on a hole.
module end_plate_ribs(w, h, t, centers, nut_af, rib_count_v, rib_count_h, rib_t, rib_h, top) {
    if ((rib_count_v > 0 || rib_count_h > 0) && rib_h > 0) {
        z0 = top ? t : -rib_h;
        keepout_r = nut_af / 2 / cos(30) + 2;   // hex nut circumscribed radius + wall margin
        translate([0, 0, z0])
            difference() {
                union() {
                    for (i = [1 : rib_count_v])
                        translate([i * w / (rib_count_v + 1) - rib_t / 2, 0, 0])
                            cube([rib_t, h, rib_h]);
                    for (j = [1 : rib_count_h])
                        translate([0, j * h / (rib_count_h + 1) - rib_t / 2, 0])
                            cube([w, rib_t, rib_h]);
                }
                for (c = centers)
                    translate([c[0], c[1], -1])
                        cylinder(h = rib_h + 2, r = keepout_r);
            }
    }
}
