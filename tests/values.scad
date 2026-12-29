// What text_box_fit() answers. A wrong answer stops OpenSCAD with an error.
use <../text_box.scad>

function lines(text, box = [80, 30], max_lines = undef) = text_box_fit(text, box, max_lines = max_lines).lines;
module same(name, is, should) { assert(is == should, str(name, ": ", is, " instead of ", should)); }

same("one word", lines("Toronto"), ["Toronto"]);
same("a wide box", lines("one two three", [200, 10]), ["one two three"]);
same("a narrow box", lines("one two three", [10, 80]), ["one", "two", "three"]);
same("spaces", lines("  two   spaces  "), ["two spaces"]);
same("a new line that is asked for", lines("one\ntwo three", [200, 10]), ["one", "two three"]);
same("it stays, whatever the limit", lines("one\ntwo three", max_lines = 1), ["one", "two three"]);
same("the most lines", lines("one two three four", [20, 80], 2), ["one two", "three four"]);
same("a number", lines(12.5), ["12.5"]);
same("Japanese breaks between signs", lines("注意してください", [20, 20]), ["注意して", "ください"]);
same("no line begins with a full stop", len([for (l = lines("注意。注意。注意。注意。", [8, 60])) if (l[0] == "。") l]), 0);
same("nor with one of the keyboard", len([for (l = lines("注意)注意.注意!注意”", [8, 60])) if (len(search(l[0], ").!”")) > 0) l]), 0);
same("none ends with an opening bracket", len([for (l = lines("注意(あ)注意「あ」", [4, 90])) if (len(search(l[len(l) - 1], "(「")) > 0) l]), 0);
same("a voice mark stays with its sign", lines("か\u3099か\u3099", [2, 90]), ["か\u3099", "か\u3099"]);
same("an accent, too", lines("中\u0301国", [2, 90]), ["中\u0301", "国"]);
same("a flag stays whole", len(lines("\U01F3F4\U0E0067\U0E0062\U0E007F ok", [4, 90])), 2);
same("the wide space", lines("東京\u3000大阪", [10, 80]), ["東", "京", "大", "阪"]);
same("a place to break inside a word", lines("Donaudampf\u200Bschiff", [10, 30]), ["Donaudampf", "schiff"]);
same("it is not seen in a wide box", lines("Donaudampf\u200Bschiff", [200, 10]), ["Donaudampfschiff"]);
same("an empty line", lines("one\n\ntwo"), ["one", "", "two"]);
same("it counts for the most lines", len(lines("one\n\ntwo three four five", [20, 200], 4)), 4);
same("no empty ones at the ends", lines("\n\none\n"), ["one"]);
same("only signs without ink", text_box_fit("\u00A0\n\u00A0", [80, 30]).size, 0);
same("they take no room", text_box_fit("Hello\n\u00A0", [80, 30]).size, text_box_fit("Hello", [80, 30]).size);
same("short words in one line", lines("i i", [8.7, 26]), ["i i"]);
same("wide spacing", text_box_fit("M M", [68, 26], spacing = 3).lines, ["M M"]);
same("Hebrew runs from right to left by itself", text_box_fit("שלום עולם", [80, 30], "Liberation Sans").size,
     text_box_fit("שלום עולם", [80, 30], "Liberation Sans", direction = "rtl").size);
same("nothing", text_box_fit("", [80, 30]).lines, []);
same("only spaces", text_box_fit("  ", [80, 30]).size, 0);
same("the largest size", text_box_fit("Hello there", [80, 30], max_size = 3).size, 3);

wide = text_box_fit("Hello there", [80, 30], spacing = 1.5);
assert(wide.size < text_box_fit("Hello there", [80, 30]).size && wide.width < 80.01);
tight = text_box_fit("one two three four", [30, 30], line_spacing = 0.8);
assert(tight.size > text_box_fit("one two three four", [30, 30]).size);
twice = text_box_fit("Do not feed the printer", [160, 60]);
assert(abs(twice.size - 2 * text_box_fit("Do not feed the printer", [80, 30]).size) < 0.001);


// The numbers beside the size, against what OpenSCAD itself says about the lines.
three = text_box_fit("one two three", [10, 80]);
inks = [for (line = three.lines) textmetrics(line, size = three.size)];
function near(a, b) = abs(a - b) < 0.001;
assert(near(three.width, max([for (ink = inks) ink.size.x])) && near(three.width, 10));
assert(near(three.pitch, fontmetrics(size = three.size).interline));
assert(near(three.low, inks[2].position.y - 2 * three.pitch));
assert(near(three.height, inks[0].position.y + inks[0].size.y - three.low));

echo("all as expected");
