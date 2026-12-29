// The answer against each possible way to break the text. Filling the lines from the top gives the largest letters nearly
// always. Where it does not, the larger ones would come from lines like "Do / not feed the printer / after midnight".
use <../text_box.scad>

texts = ["Do not feed the printer after midnight", "Toronto", "SPOOL 3 PLA dark green 1.75 mm", "a bb ccc dddd eeeee ffffff ggggggg",
         "Kitchen light", "gyp qjg yyy ace mmm", "Dr. med. vet. Maria Lindqvist-Oberholzer", "1 2 3 4 5 6 7 8", "W i W i W i",
         "AVAVA To Ta Ye LT"];
boxes = [[80, 30], [30, 80], [200, 10], [20, 20], [60, 40], [10, 100]];
fonts = ["", "Liberation Serif:style=Italic"];

function words(text) =
    let (cuts = [-1, each search(" ", text, 0)[0], len(text)])
    [for (i = [0:len(cuts) - 2]) chr([for (k = [cuts[i] + 1:1:cuts[i + 1] - 1]) ord(text[k])])];
function join(words, a, b) = a == b ? words[a] : str(words[a], " ", join(words, a + 1, b));
function lines(words, way) =
    let (n = len(words), starts = [0, for (i = [1:1:n - 1]) if (floor(way / pow(2, i - 1)) % 2 == 1) i])
    [for (k = [0:len(starts) - 1]) join(words, starts[k], k + 1 < len(starts) ? starts[k + 1] - 1 : n - 1)];
function size(lines, box, font) =
    let (
        pitch = fontmetrics(size = 10, font = font).interline,
        inks = [for (line = lines) textmetrics(line, size = 10, font = font)],
        width = max([for (ink = inks) ink.size.x]),
        high = max([for (i = [0:len(inks) - 1]) inks[i].position.y + inks[i].size.y - i * pitch]),
        low = min([for (i = [0:len(inks) - 1]) inks[i].position.y - i * pitch])
    )
    10 * min(box.x / width, box.y / (high - low));

shares = [for (font = fonts, text = texts, box = boxes)
    let (words = words(text), all = [for (way = [0:pow(2, len(words) - 1) - 1]) size(lines(words, way), box, font)])
    text_box_fit(text, box, font).size / max(all)];
exact = len([for (share = shares) if (share > 0.9999) share]);
echo(cases = len(shares), largest = exact, smallest_share = min(shares));
assert(max(shares) < 1.0001 && min(shares) > 0.93 && exact >= 0.95 * len(shares));
