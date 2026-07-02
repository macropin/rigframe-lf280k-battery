// lib/cell.scad — reference-only cell + separator solids.
//
// These are NOT printed parts: the cells are real hardware and the separators are
// off-the-shelf fibreglass sheet. They exist purely so battery-assembly.scad can
// render a recognisable fit-check of the compression assembly.
//
// Local axes match the assembly's own convention (see battery-assembly.scad):
// x = cell width, y = cell height (terminals at y = height_body..height_total),
// z = cell thickness (the stacking axis). Positioned with its minimum corner at
// the origin, same convention as chamfered_slab().

// A cell body block plus two terminal bosses on the top (y = height_body) face,
// spaced tab_distance apart, centred on x. Boss diameter (27.4mm) is the LF280K
// terminal boss size from the datasheet's dimensional drawing.
module cell(width, height_body, height_total, thickness, tab_distance) {
    boss_d = 27.4;
    boss_h = height_total - height_body;
    color("YellowGreen", 0.9)
        cube([width, height_body, thickness]);
    for (side = [-1, 1])
        translate([width / 2 + side * tab_distance / 2, height_body, thickness / 2])
            color("DarkGray")
                rotate([-90, 0, 0])
                    cylinder(h = boss_h, d = boss_d);
}

// A flat separator sheet spanning one cell's width x height_body footprint.
module separator(width, height_body, thickness) {
    color("Gold", 0.6) cube([width, height_body, thickness]);
}
