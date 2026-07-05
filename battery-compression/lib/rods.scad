// lib/rods.scad — M6 tie-rod layout and reference solid.
//
// Mirrors openscad-modular-box's post_layout()/post_centers() pattern: a single
// pure function is the source of truth for where the rods go, reused by both the
// end plate's fastener holes and the rod solids placed in the assembly.

// A 2x3 grid: one column of 3 rods along the plate's left side, one column of 3
// along its right side, each column spaced `spacing` apart and centred on
// `center_y` (see battery-assembly.scad: one quarter of the cell's height,
// centred on the cell's vertical middle). `x_inset` is the rod centre's
// distance from the plate's side edge — battery-assembly.scad derives it (and
// the plate margin) so the rod's SURFACE sits exactly rod_battery_clearance
// off the cell edge on the inboard side, with the nut/washer landing on the
// outboard side. The rod's x stays fixed at `x_inset` / `w - x_inset`
// regardless of y, so every rod clears the cell footprint on the x axis alone
// (the cell only occupies the middle band in x) — the centre rod is free to
// sit at y = center_y, inside the cell's own y-range, without penalty.
// w: end plate width. x_inset: rod centre distance from the nearest side edge.
// center_y / spacing: the 3 rods in each column sit at
// center_y - spacing, center_y, center_y + spacing.
function rod_layout(w, x_inset, center_y, spacing) = [
    [x_inset,     center_y - spacing],
    [x_inset,     center_y],
    [x_inset,     center_y + spacing],
    [w - x_inset, center_y - spacing],
    [w - x_inset, center_y],
    [w - x_inset, center_y + spacing],
];

// Plain reference cylinder for one rod (for visual/BOM purposes only — not a
// modelled thread).
module rod_stock(d, len) {
    color("DimGray") cylinder(h = len, d = d);
}
