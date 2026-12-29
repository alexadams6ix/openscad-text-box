// Four plates, one call each. The words and the boxes differ, the size follows.
use <../text_box.scad>

module plate(words, box) {
    color("gold") linear_extrude(3) offset(4, $fn = 60) offset(-4) square(box);
    color("yellowgreen") translate([4, 4, 3]) linear_extrude(1.6)
        text_box(words, box - [8, 8], font = "Liberation Sans:style=Bold");
}

translate([0, 40]) plate("Do not feed the printer after midnight", [100, 50]);
plate("Screws M3 x 12", [62, 34]);
translate([68, 0]) plate("PLA dark green 1.75 mm", [32, 34]);
translate([106, 0]) plate("Basil Mint Thyme Sage", [30, 90]);
