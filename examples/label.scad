// A label with raised letters, for drawers, boxes, plants and spools. Open it and change the values on the right.
use <../text_box.scad>

words = "Screws M3 x 12, stainless steel";
width = 70;       // [10:1:300]
height = 25;      // [5:1:200]
thickness = 2;    // [0.4:0.2:10]
raised = 0.8;     // [-5:0.2:5]
margin = 3;       // [0:0.5:20]
corner = 3;       // [0:0.5:20]
font = "Liberation Sans:style=Bold";
max_size = 14;    // [2:0.5:100]

room = [width, height] - 2 * [margin, margin];
floor = min(0.4, thickness / 2);   // stays under letters that are cut into the plate

module plate() {
    round = min(corner, min(width, height) / 2 - 0.01);
    linear_extrude(thickness)
        offset(round, $fn = 48) offset(-round) square([width, height]);
}

module letters(depth) {
    if (min(room) > 0)
        linear_extrude(depth)
            translate([margin, margin])
                text_box(words, room, font = font, max_size = max_size);
}

// A value below 0 cuts the letters into the plate.
if (raised < 0) {
    difference() {
        plate();
        translate([0, 0, max(floor, thickness + raised)]) letters(thickness);
    }
} else {
    plate();
    if (raised > 0) translate([0, 0, thickness]) letters(raised);
}
