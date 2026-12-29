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
same("nothing", text_box_fit("", [80, 30]).lines, []);
same("only spaces", text_box_fit("  ", [80, 30]).size, 0);
same("the largest size", text_box_fit("Hello there", [80, 30], max_size = 3).size, 3);

wide = text_box_fit("Hello there", [80, 30], spacing = 1.5);
assert(wide.size < text_box_fit("Hello there", [80, 30]).size && wide.width < 80.01);
tight = text_box_fit("one two three four", [30, 30], line_spacing = 0.8);
assert(tight.size > text_box_fit("one two three four", [30, 30]).size);
twice = text_box_fit("Do not feed the printer", [160, 60]);
assert(abs(twice.size - 2 * text_box_fit("Do not feed the printer", [80, 30]).size) < 0.001);

echo("all as expected");
