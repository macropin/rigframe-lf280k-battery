// lib/end_plate.scad — the compression end plate: a rounded-rect slab (reusing
// openscad-modular-box's plate()/chamfered_slab()) with a 6-hole M6 rod pattern
// and printed-in stiffening ribs on the outer face.
//
// Depends on lib/util.scad (chamfered_slab), lib/fasteners.scad (plate_pocket)
// and lib/plate.scad (plate()) already being included — see battery-assembly.scad.
//
// No nut pocket/counterbore of any kind: every rod hole is a plain clearance
// hole straight through the plate, and the nut sits proud on the outer face
// (see battery-assembly.scad's rod_protrusion comment for the length that
// implies). `nut_af` is kept as a parameter purely to size the ribs' keepout —
// the nut/washer still needs a flat, unribbed landing area to seat against,
// even without a pocket to sit in.

// w, h, t: plate width / height / thickness. r, ch: corner radius / edge chamfer.
// centers: rod hole positions, [[x,y], ...] (see rod_layout()). hole_d: rod
// clearance hole diameter. nut_af: the rod's nut across-flats — used only to
// size the ribs' keepout zone (see above), not to cut any pocket.
// rib_count_v / rib_count_h / rib_t / rib_h: a printed-in stiffening rib grid on
// the outer face — rib_count_v evenly-spaced vertical ribs crossed with
// rib_count_h evenly-spaced horizontal ribs (self-supporting walls — no
// overhangs, prints flat with no supports).
// rib_top_offset: the ribs stop this far below the plate's top edge (the grid
// covers y 0..h-rib_top_offset). Pass the terminal-clearance band's height so
// the ribs stiffen only the cell region and the headroom band stays flat.
// top: false => outer (rib) face is z=0; true => outer face is z=t — mirrors
// openscad-modular-box's the_plate("bottom"/"top") convention, so the two end
// plates of a stack are the same module called with opposite `top`.
module end_plate(w, h, t, r, ch, centers, hole_d, nut_af,
                 rib_count_v, rib_count_h, rib_t, rib_h, rib_top_offset = 0, top = false) {
    union() {
        plate(w, h, t, r, ch, centers, hole_d,
              false, 0, 0, !top,           // no head counterbore
              [], 0,                        // no panel grooves
              false, 0, 0,                  // no nut pocket — nut sits proud on the outer face
              false);
        end_plate_ribs(w, h, t, centers, nut_af, rib_count_v, rib_count_h,
                       rib_t, rib_h, rib_top_offset, top);
    }
}

// A grid of rib_count_v evenly-spaced vertical ribs crossed with rib_count_h
// evenly-spaced horizontal ribs on the plate's outer face, covering y from the
// bottom edge up to h - rib_top_offset (the offset leaves the top band —
// the terminal clearance — flat), clipped clear of every rod's nut/washer
// landing area (a keepout disc, nut circumscribed radius + a small wall
// margin) so the ribs never intrude on a hole or block the nut from seating
// flat. The horizontal ribs span only BETWEEN the two rod columns (not the
// full plate width): with the rod centres sitting exactly a keepout radius
// from the plate's side edges, a full-width rib clipped by the keepout disc
// would leave a zero-width tangent sliver at the edge — degenerate,
// non-manifold geometry (this actually happened) — and the thin nut-landing
// strips outboard of the rods don't need stiffening anyway.
module end_plate_ribs(w, h, t, centers, nut_af, rib_count_v, rib_count_h,
                      rib_t, rib_h, rib_top_offset, top) {
    rib_span = h - rib_top_offset;          // ribbed region height, from y=0 up
    cxs = [for (c = centers) c[0]];
    hx0 = min(cxs);                          // horizontal ribs span the rod columns
    hx1 = max(cxs);
    if ((rib_count_v > 0 || rib_count_h > 0) && rib_h > 0 && rib_span > 0) {
        z0 = top ? t : -rib_h;
        keepout_r = nut_af / 2 / cos(30) + 2;   // hex nut circumscribed radius + wall margin
        translate([0, 0, z0])
            difference() {
                union() {
                    for (i = [1 : rib_count_v])
                        translate([i * w / (rib_count_v + 1) - rib_t / 2, 0, 0])
                            cube([rib_t, rib_span, rib_h]);
                    for (j = [1 : rib_count_h])
                        translate([hx0, j * rib_span / (rib_count_h + 1) - rib_t / 2, 0])
                            cube([hx1 - hx0, rib_t, rib_h]);
                }
                for (c = centers)
                    translate([c[0], c[1], -1])
                        cylinder(h = rib_h + 2, r = keepout_r);
            }
    }
}
