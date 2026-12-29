# text_box for OpenSCAD

Writes a text as large as it fits into a box, and breaks the lines where that gives the biggest letters. For labels, signs, spool tags and name plates where the words change and the size should not be your problem.

```openscad
use <text_box.scad>

linear_extrude(1)
    text_box("Do not feed the printer after midnight", [80, 30]);
```

![Four yellow plates with green letters: each text fills its plate, in two to four lines](examples/plates.png)

It needs OpenSCAD 2026.11 or newer. Older editions lack `textmetrics()`, the function that says how large a text will be, or have it only as an experiment.

## Install

Put `text_box.scad` beside your own file, or into [your library folder](https://en.wikibooks.org/wiki/OpenSCAD_User_Manual/Libraries#Library_locations).

## text_box(text, box, …)

Draws the text inside the box that goes from `[0, 0]` to `box`. The result is flat, like that of `text()`.

| Parameter | Default | What it does |
|---|---|---|
| `text` | | the words. `"\n"` always starts a new line, `"\n\n"` leaves one empty |
| `box` | | `[width, height]` |
| `font` | the font of OpenSCAD | as in `text()` |
| `max_size` | none | no letters larger than this, so short words don't get huge |
| `max_lines` | none | no more lines than this, unless the `"\n"` in the text ask for more |
| `halign` | `"center"` | `"left"`, `"center"` or `"right"` |
| `valign` | `"center"` | `"top"`, `"center"` or `"bottom"` |
| `line_spacing` | `1` | 1 is the distance the font asks for |
| `center` | `false` | `true` puts the middle of the box on `[0, 0]` |
| `spacing`, `language`, `script` | | as in `text()` |
| `direction` | from the text | `"ltr"` or `"rtl"`. Text from top to bottom is not supported |

The box is filled by the letters themselves. Room above an "a" or below a word without a "g" does not count, so the text sits in the middle for the eye.

Chinese and Japanese have no spaces: there a line can end after each sign, but none begins with a full stop or a closing bracket. In a long word you can allow a break with `"\u200B"`: `"Donaudampf\u200Bschifffahrt"`. No hyphen is added.

## text_box_fit(text, box, …)

A function with the same parameters, without `halign`, `valign` and `center`. It draws nothing and tells you what would be drawn:

```openscad
fit = text_box_fit("Do not feed the printer after midnight", [80, 30]);
echo(fit.size);    // 6.68
echo(fit.lines);   // ["Do not feed", "the printer", "after midnight"]
echo(fit.width, fit.height, fit.pitch);   // the room it takes, and the step from line to line
```

That gives several labels the same letters, the largest that fit on each of them:

```openscad
words = ["Salt", "Black pepper", "Bay leaves"];
size = min([for (word = words) text_box_fit(word, [40, 12]).size]);
for (i = [0:2]) translate([0, i * 15]) text_box(words[i], [40, 12], max_size = size);
```

## Examples

[examples/plates.scad](examples/plates.scad) draws the picture above. [examples/label.scad](examples/label.scad) is a plate with raised or cut letters. Open it in OpenSCAD and change the words and measures in the Customizer.

## Good to know

- The size also depends on the font. Name one with `font`, or the same file can look different on another computer.
- Small letters may be too thin for your printer. `echo(text_box_fit(…).size)` tells you before you print.
- It fills the lines from the top and tries each width at which that gives different lines. Against all possible ways to break 10 texts in 6 boxes and 2 fonts, it found the largest letters in 115 of 120 cases. In the other 5 they are up to 6 percent smaller, because the largest would need lines like "Do / not feed the printer / after midnight".
- A word is never cut by itself. A long one sets the size for all.
- A label takes a moment. 400 words took 2 seconds on a MacBook with an M3 Pro.

## Tests

GitHub runs them on each push in OpenSCAD 2026.11-RC1: the answers of the function, the comparison above, the example with its sliders at their ends, and the outline of 162 drawn texts, which has to stay inside its box and touch it. The fonts there have no Chinese or Japanese letters: for these only the places of the breaks are tested.

```bash
node tests/run.mjs path/to/openscad.js path/to/liberation-fonts
```

`openscad.js` is in the "WebAssembly-node-module" download of [OpenSCAD's releases](https://github.com/openscad/openscad/releases).

## Who makes this

The team of [Imagera](https://imagera.ai), an AI studio for pictures and videos. The library has nothing to do with it and needs no account. The code was written with AI assistance (Claude Code). Questions and wrong results: please open an issue.

MIT license, see [LICENSE](LICENSE).
