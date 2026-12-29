// text_box: the largest text that fits into a box. It breaks the lines where that gives the biggest letters.
//
//   use <text_box.scad>
//   text_box("Do not feed the printer after midnight", [80, 30]);
//
// Needs OpenSCAD 2026.11 or newer, for textmetrics() and fontmetrics().
// MIT License, Copyright (c) 2026 Imagera, https://github.com/alexadams6ix/openscad-text-box

/**
 * Draws the text inside the box that goes from [0, 0] to `box`.
 *
 * text         what to write. "\n" always starts a new line
 * box          [width, height] of the room
 * font         as in text()
 * max_size     no letters bigger than this
 * max_lines    no more lines than this
 * halign       "left", "center" or "right"
 * valign       "top", "center" or "bottom"
 * line_spacing 1 is the distance the font asks for
 * center       true puts the middle of the box on [0, 0]
 * spacing, direction, language, script   as in text()
 */
module text_box(text, box, font = "", max_size = undef, max_lines = undef, halign = "center", valign = "center",
                line_spacing = 1, center = false, spacing = 1, direction = "ltr", language = "en", script = "latin") {
    fit = text_box_fit(text, box, font, max_size, max_lines, line_spacing, spacing, direction, language, script);
    if (len(fit.lines) > 0) {
        inks = [for (line = fit.lines) _tb_ink(line, fit.size, font, spacing, direction, language, script)];
        room = box - [0, fit.height];
        rise = (valign == "top" ? 1 : valign == "bottom" ? 0 : 0.5) * room.y - fit.low;
        translate(center ? -box / 2 : [0, 0])
            for (i = [0:len(inks) - 1]) {
                left = (halign == "right" ? 1 : halign == "left" ? 0 : 0.5) * (box.x - inks[i][1].x) - inks[i][0].x;
                translate([left, rise - i * fit.pitch])
                    text(fit.lines[i], size = fit.size, font = font, spacing = spacing, direction = direction,
                         language = language, script = script);
            }
    }
}

/** What text_box() draws: .size of the letters, .lines, .pitch from line to line, and the .width and .height it fills. */
function text_box_fit(text, box, font = "", max_size = undef, max_lines = undef, line_spacing = 1, spacing = 1,
                      direction = "ltr", language = "en", script = "latin") =
    assert(is_list(box) && len(box) == 2 && min(box) > 0, "text_box: box is [width, height], both above 0")
    assert(is_undef(max_size) || max_size > 0, "text_box: max_size is above 0")
    assert(is_undef(max_lines) || max_lines >= 1, "text_box: max_lines is 1 or more")
    let (words = _tb_words(str(text)))
    len(words) == 0 ? object(size = 0, lines = [], pitch = 0, width = 0, height = 0, low = 0) :
    let (
        ink = function (line) _tb_ink(line, _tb_unit(), font, spacing, direction, language, script),
        wide = function (line) textmetrics(line, size = _tb_unit(), font = font, spacing = spacing, direction = direction,
                                           language = language, script = script).advance.x,
        pitch = fontmetrics(size = _tb_unit(), font = font).interline * line_spacing,
        widths = [for (word = words) wide(word[0])],
        gap = wide("n n") - wide("nn"),
        gaps = [for (word = words) word[1] ? gap : 0],
        best = _tb_best(words, widths, gaps, max(widths), box, pitch, ink,
                        is_undef(max_size) ? 1e9 : max_size, is_undef(max_lines) ? 1e9 : max_lines),
        grow = best[0] / _tb_unit()
    )
    object(size = best[0], lines = best[1], pitch = pitch * grow, width = best[2].x * grow, height = best[2].y * grow,
           low = best[3] * grow);

// ---- From here on: how it works. ----

// Texts are measured once at this size. Letters grow evenly.
function _tb_unit() = 10;

// [lower left corner, size] of what is really drawn.
function _tb_ink(line, size, font, spacing, direction, language, script) =
    let (m = textmetrics(line, size = size, font = font, spacing = spacing, direction = direction, language = language,
                         script = script))
    [m.position, m.size];

// Tries each width at which the lines break differently, from the longest word up to everything in one line.
// Between two such widths nothing changes, so the best size is among them.
function _tb_best(words, widths, gaps, limit, box, pitch, ink, max_size, max_lines, best = undef) =
    let (
        starts = _tb_starts(words, widths, gaps, limit),
        count = len(starts),
        ends = [for (k = [0:count - 1]) k + 1 < count ? starts[k + 1] - 1 : len(words) - 1],
        lines = [for (k = [0:count - 1]) _tb_join(words, starts[k], ends[k])],
        inks = [for (line = lines) ink(line)],
        width = max([for (i = inks) i[1].x]),
        high = max([for (k = [0:count - 1]) inks[k][0].y + inks[k][1].y - k * pitch]),
        low = min([for (k = [0:count - 1]) inks[k][0].y - k * pitch]),
        size = min(max_size, _tb_unit() * min(width > 0 ? box.x / width : 1e9, high > low ? box.y / (high - low) : 1e9)),
        bigger = is_undef(best) || size > best[0] * (1 + 1e-9),
        simpler = !is_undef(best) && size > best[0] * (1 - 1e-9) && count < len(best[1]),
        now = count <= max_lines && (bigger || simpler) ? [size, lines, [width, high - low], low] : best,
        // The next width: the first one that lets a word move up.
        next = [for (k = [1:1:count - 1]) if (!words[starts[k]][2])
            _tb_sum(widths, gaps, starts[k - 1], ends[k - 1]) + gaps[starts[k]] + widths[starts[k]]]
    )
    // From here on the lines only get wider. The tenth is for signs that lean out of their own width.
    len(next) > 0 && (is_undef(now) || min(next) * 0.9 * now[0] < box.x * _tb_unit())
        ? _tb_best(words, widths, gaps, min(next), box, pitch, ink, max_size, max_lines, now)
    : is_undef(now) ? [size, lines, [width, high - low], low] : now;

function _tb_sum(widths, gaps, from, to) =
    [for (i = from, sum = widths[from]; i <= to; i = i + 1, sum = i <= to ? sum + gaps[i] + widths[i] : sum) sum][to - from];

// The words that begin a line when no line is wider than the limit.
function _tb_starts(words, widths, gaps, limit) =
    [for (i = 0, new = true, x = widths[0];
          i < len(words);
          i = i + 1,
          new = i < len(words) && (words[i][2] || x + gaps[i] + widths[i] > limit + 1e-6),
          x = i < len(words) ? (new ? widths[i] : x + gaps[i] + widths[i]) : 0)
        if (new) i];

function _tb_join(words, from, to) =
    chr([for (i = [from:to]) each concat(i > from && words[i][1] ? [32] : [], [for (sign = words[i][0]) ord(sign)])]);

// [word, is there a space before it, does it always start a line]
function _tb_words(text) =
    let (
        n = len(text),
        empty = [for (sign = text) sign == " " || sign == "\t" || sign == "\n" || sign == "\r"],
        alone = [for (sign = text) _tb_alone(ord(sign))],
        // Chinese and Japanese have no spaces: a line may break between two signs, but not before a closing one.
        apart = function (i) empty[i] || empty[i + 1] || ((alone[i] || alone[i + 1]) && !_tb_closing(text[i + 1])
                                                          && !_tb_opening(text[i])),
        starts = [for (i = [0:1:n - 1]) if (!empty[i] && (i == 0 || apart(i - 1))) i],
        ends = [for (i = [0:1:n - 1]) if (!empty[i] && (i == n - 1 || apart(i))) i]
    )
    [for (k = [0:1:len(starts) - 1])
        [
            chr([for (i = [starts[k]:ends[k]]) ord(text[i])]),
            k > 0 && starts[k] > ends[k - 1] + 1,
            k > 0 && len([for (i = [ends[k - 1] + 1:1:starts[k] - 1]) if (text[i] == "\n") i]) > 0
        ]];

function _tb_alone(code) =
    (code >= 11904 && code <= 40959) || (code >= 63744 && code <= 64255) || (code >= 65280 && code <= 65376) || code >= 131072;

function _tb_closing(sign) = len(search(sign, "、。，．・：；？！ー」』）】〉》〕］｝ぁぃぅぇぉっゃゅょァィゥェォッャュョ")) > 0;

function _tb_opening(sign) = len(search(sign, "「『（【〈《〔［｛")) > 0;
