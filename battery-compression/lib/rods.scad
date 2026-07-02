// lib/rods.scad — M6 tie-rod layout and reference solid.
//
// Mirrors openscad-modular-box's post_layout()/post_centers() pattern: a single
// pure function is the source of truth for where the rods go, reused by both the
// end plate's fastener holes and the rod solids placed in the assembly.

// A 2x3 grid: one column of 3 rods along the plate's left side, one column of 3
// along its right side, each column's outer rods inset from the plate's
// top/bottom edges by `inset` and its middle rod on the plate's mid-height.
// `inset` is also the rod's distance from the nearest cell edge when the plate
// is sized as cell size + 2*inset (see battery-assembly.scad's ep_margin /
// rod_inset) — so every rod sits centred in a uniform margin band on the LEFT
// and RIGHT of the cell footprint. The rod's x stays fixed at `inset` /
// `w - inset` regardless of y, so every rod clears the cell footprint on the x
// axis alone (the cell only occupies the middle band in x) — the mid-height rod
// is free to sit at y = h/2, inside the cell's own y-range, without penalty.
// w, h: end plate width / height. inset: rod centre distance from the nearest edge.
function rod_layout(w, h, inset) = [
    [inset,     inset],
    [inset,     h / 2],
    [inset,     h - inset],
    [w - inset, inset],
    [w - inset, h / 2],
    [w - inset, h - inset],
];

// Plain reference cylinder for one rod (for visual/BOM purposes only — not a
// modelled thread).
module rod_stock(d, len) {
    color("DimGray") cylinder(h = len, d = d);
}
