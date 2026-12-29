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

module plate() {
    linear_extrude(thickness)
        offset(corner, $fn = 48) offset(-corner) square([width, height]);
}

module letters(depth) {
    linear_extrude(depth)
        translate([margin, margin])
            text_box(words, [width - 2 * margin, height - 2 * margin], font = font, max_size = max_size);
}

// A value below 0 cuts the letters into the plate.
if (raised >= 0) {
    plate();
    translate([0, 0, thickness]) letters(max(raised, 0.01));
} else {
    difference() {
        plate();
        translate([0, 0, thickness + raised]) letters(1 - raised);
    }
}
