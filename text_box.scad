// text_box: the largest text that fits into a box. It breaks the lines where that gives the biggest letters.
//
//   use <text_box.scad>
//   text_box("Do not feed the printer after midnight", [80, 30]);
//
// Needs OpenSCAD 2026.11 or newer, for textmetrics(), fontmetrics() and object().
// MIT License, Copyright (c) 2026 Imagera, https://github.com/alexadams6ix/openscad-text-box

/**
 * Draws the text inside the box that goes from [0, 0] to `box`.
 *
 * text         what to write. "\n" always starts a new line, "\n\n" leaves one empty
 * box          [width, height] of the room
 * font         as in text()
 * max_size     no letters bigger than this
 * max_lines    no more lines than this, unless the "\n" in the text ask for more
 * halign       "left", "center" or "right"
 * valign       "top", "center" or "bottom"
 * line_spacing 1 is the distance the font asks for
 * center       true puts the middle of the box on [0, 0]
 * spacing, language, script   as in text()
 * direction    as in text(), but only "ltr" and "rtl"
 */
module text_box(text, box, font = "", max_size = undef, max_lines = undef, halign = "center", valign = "center",
                line_spacing = 1, center = false, spacing = 1, direction = "", language = "en", script = "") {
    fit = text_box_fit(text, box, font, max_size, max_lines, line_spacing, spacing, direction, language, script);
    rise = (valign == "top" ? 1 : valign == "bottom" ? 0 : 0.5) * (box.y - fit.height) - fit.low;
    translate(center ? -box / 2 : [0, 0])
        for (i = [0:1:len(fit.lines) - 1]) {
            ink = textmetrics(fit.lines[i], size = fit.size, font = font, spacing = spacing, direction = direction,
                              language = language, script = script);
            left = (halign == "right" ? 1 : halign == "left" ? 0 : 0.5) * (box.x - ink.size.x) - ink.position.x;
            translate([left, rise - i * fit.pitch])
                text(fit.lines[i], size = fit.size, font = font, spacing = spacing, direction = direction,
                     language = language, script = script);
        }
}

/** What text_box() draws: .size of the letters, .lines, .pitch from line to line, and the .width and .height it fills. */
function text_box_fit(text, box, font = "", max_size = undef, max_lines = undef, line_spacing = 1, spacing = 1,
                      direction = "", language = "en", script = "") =
    assert(!is_undef(text), "text_box: the text is missing")
    assert(is_list(box) && len(box) == 2 && _tb_real(box[0]) && _tb_real(box[1]), "text_box: box is [width, height], both above 0")
    assert(is_undef(max_size) || _tb_real(max_size), "text_box: max_size is above 0")
    assert(is_undef(max_lines) || (_tb_real(max_lines) && max_lines >= 1), "text_box: max_lines is 1 or more")
    assert(_tb_real(line_spacing), "text_box: line_spacing is above 0")
    assert(_tb_real(spacing), "text_box: spacing is above 0")
    assert(direction == "" || direction == "ltr" || direction == "rtl", "text_box: direction is \"ltr\" or \"rtl\"")
    let (
        measure = function (line) textmetrics(line, size = _tb_unit(), font = font, spacing = spacing, direction = direction,
                                              language = language, script = script),
        words = _tb_words(str(text)),
        inks = [for (word = words) measure(word[0])]
    )
    // Some signs, like a no-break space, have a width and nothing to draw.
    len([for (ink = inks) if (_tb_drawn(ink)) ink]) == 0
        ? object(size = 0, lines = [], pitch = 0, width = 0, height = 0, low = 0) :
    let (
        widths = [for (ink = inks) ink.advance.x],
        // From one word to the next: the space, and what the two letters beside it do to each other.
        gaps = [for (i = [0:len(words) - 1])
            i == 0 ? 0 : measure(_tb_join(words, i - 1, i)).advance.x - widths[i - 1] - widths[i]],
        // Where each word would end if all stood in one line.
        ends = [for (i = 0, sum = widths[0]; i < len(words); i = i + 1, sum = i < len(words) ? sum + gaps[i] + widths[i] : 0) sum],
        // How much of a line's width can be empty at its two ends.
        edges = max(0, max([for (ink = inks) ink.position.x]))
              + max(0, max([for (ink = inks) ink.advance.x - ink.position.x - ink.size.x])),
        lead = fontmetrics(size = _tb_unit(), font = font),
        pitch = line_spacing * (lead.interline > 0 ? lead.interline : lead.max.ascent - lead.max.descent),
        most = is_undef(max_size) ? 1e9 : max_size,
        look = function (limit) _tb_look(words, widths, ends, limit, box, pitch, measure, most),

        shortest = max(widths),
        longest = max(shortest, max(ends)),
        rows = function (limit) max(_tb_rows(words, _tb_starts(words, widths, ends, limit))) + 1,
        allowed = max(rows(longest), is_undef(max_lines) ? 1e9 : max_lines),
        // One good answer first: where the lines are about as wide for the box as they are high.
        first = look(_tb_least(shortest, longest, function (limit)
            let (n = rows(limit)) n <= allowed && n * pitch * box.x <= limit * box.y)),
        // Whatever is larger than that has no more lines than this. (Two for flat signs in the first and last line.)
        enough = min(allowed, 3 + box.y * _tb_unit() / (first.size * pitch)),
        best = _tb_best(look, _tb_least(shortest, longest, function (limit) rows(limit) <= enough), box.x * _tb_unit(), edges),
        grow = best.size / _tb_unit()
    )
    object(size = best.size, lines = best.lines, pitch = pitch * grow, width = best.width * grow, height = best.height * grow,
           low = best.low * grow);

// ---- From here on: how it works. ----

// Texts are measured once at this size. Letters grow evenly.
function _tb_unit() = 10;

function _tb_real(value) = is_num(value) && value > 0 && value < 1 / 0;

function _tb_drawn(ink) = ink.size.x > 0 && ink.size.y > 0;

// Tries each width at which the lines break differently, up to where the lines are too wide to give larger letters.
// Between two such widths nothing changes, so the best size is among them.
function _tb_best(look, limit, room, edges, best = undef) =
    let (
        now = look(limit),
        larger = is_undef(best) || now.size > best.size * (1 + 1e-9),
        simpler = !is_undef(best) && now.size > best.size * (1 - 1e-9) && len(now.lines) < len(best.lines),
        kept = larger || simpler ? now : best
    )
    is_undef(now.next) || (now.next - edges) * kept.size > room * (1 + 1e-6) ? kept
    : _tb_best(look, now.next, room, edges, kept);

// The text with no line wider than the limit, and the next limit that lets a word move up.
function _tb_look(words, widths, ends, limit, box, pitch, measure, most) =
    let (
        starts = _tb_starts(words, widths, ends, limit),
        rows = _tb_rows(words, starts),
        last = len(starts) - 1,
        lines = [for (k = [0:last]) each concat(
            [for (empty = [1:1:k == 0 ? 0 : rows[k] - rows[k - 1] - 1]) ""],
            [_tb_join(words, starts[k], k < last ? starts[k + 1] - 1 : len(words) - 1)])],
        inks = [for (row = rows) let (ink = measure(lines[row])) if (_tb_drawn(ink)) [ink, row]],
        width = max([for (i = inks) i[0].size.x]),
        high = max([for (i = inks) i[0].position.y + i[0].size.y - i[1] * pitch]),
        low = min([for (i = inks) i[0].position.y - i[1] * pitch]),
        next = [for (k = [1:1:last]) if (words[starts[k]][2] == 0) ends[starts[k]] - ends[starts[k - 1]] + widths[starts[k - 1]]]
    )
    object(size = min(most, _tb_unit() * min(box.x / width, box.y / (high - low))), lines = lines, width = width,
           height = high - low, low = low, next = len(next) > 0 ? min(next) : undef);

// The smallest limit that is good. If one is good, all larger ones are, and `high` is.
function _tb_least(low, high, good, steps = 40) =
    steps == 0 ? high :
    steps == 40 && good(low) ? low :
    let (middle = (low + high) / 2)
    good(middle) ? _tb_least(low, middle, good, steps - 1) : _tb_least(middle, high, good, steps - 1);

// The words that begin a line when no line is wider than the limit.
function _tb_starts(words, widths, ends, limit) =
    [for (i = 0, first = 0, new = true;
          i < len(words);
          i = i + 1,
          new = i < len(words) && (words[i][2] > 0 || ends[i] - ends[first] + widths[first] > limit + 1e-6),
          first = new ? i : first)
        if (new) i];

// The number of the line each of them stands in. Empty lines count.
function _tb_rows(words, starts) =
    [for (k = 0, row = 0; k < len(starts); k = k + 1, row = row + (k < len(starts) ? max(1, words[starts[k]][2]) : 0)) row];

function _tb_join(words, from, to) =
    chr([for (i = [from:to]) each concat(i > from && words[i][1] ? [32] : [], words[i][3])]);

// [word, is there a space before it, how many "\n" are before it, its signs as numbers]
function _tb_words(text) =
    let (
        codes = [for (sign = text) ord(sign)],
        n = len(codes),
        empty = [for (code = codes) len(search(code, _tb_spaces())) > 0],
        alone = [for (code = codes) _tb_alone(code)],
        shut = [for (sign = text) _tb_closing(sign)],
        open = [for (sign = text) _tb_opening(sign)],
        // Chinese and Japanese have no spaces: a line may break between two signs, but not before a closing one.
        apart = function (i) empty[i] || empty[i + 1]
            || ((alone[i] || alone[i + 1]) && !shut[i + 1] && !open[i] && !_tb_belongs(codes[i + 1]) && codes[i] != 8205),
        starts = [for (i = [0:1:n - 1]) if (!empty[i] && (i == 0 || apart(i - 1))) i],
        stops = [for (i = [0:1:n - 1]) if (!empty[i] && (i == n - 1 || apart(i))) i]
    )
    [for (k = [0:1:len(starts) - 1])
        let (
            signs = [for (i = [starts[k]:stops[k]]) codes[i]],
            between = k == 0 ? [] : [for (i = [stops[k - 1] + 1:1:starts[k] - 1]) codes[i]]
        )
        [chr(signs), len([for (code = between) if (code != 8203) code]) > 0, len([for (code = between) if (code == 10) code]), signs]];

// Tab, new line, return, space, the wide space of Japanese, and U+200B: a place to break without a space.
function _tb_spaces() = [9, 10, 13, 32, 12288, 8203];

function _tb_alone(code) =
    (code >= 11904 && code <= 40959) || (code >= 63744 && code <= 64255) || (code >= 65280 && code <= 65376)
    || (code >= 131072 && code <= 205743);

// Accents, voice marks, variants and joiners: they are part of the sign before them.
function _tb_belongs(code) =
    (code >= 768 && code <= 879) || (code >= 8400 && code <= 8447) || code == 12441 || code == 12442 || code == 8205
    || (code >= 65024 && code <= 65039) || (code >= 917536 && code <= 917999);

function _tb_closing(sign) = len(search(sign, "、。，．・：；？！ー」』）】〉》〕］｝〟｠”’.,:;?!)]}%ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々")) > 0;

function _tb_opening(sign) = len(search(sign, "「『（【〈《〔［｛〝｟“‘([{")) > 0;
