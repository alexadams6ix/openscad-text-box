// The same rules as text_box.scad, so that the page shows what OpenSCAD draws. test/compare.mjs holds the two against each other.
const SPACES = new Set([9, 10, 13, 32, 12288, 8203]);
const CLOSING = new Set('、。，．・：；？！ー」』）】〉》〕］｝〟｠”’.,:;?!)]}%ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々');
const OPENING = new Set('「『（【〈《〔［｛〝｟“‘([{');
const within = (code, ...ranges) => ranges.some(([from, to]) => code >= from && code <= to);
const alone = (code) => within(code, [11904, 40959], [63744, 64255], [65280, 65376], [131072, 205743]);
const belongs = (code) => within(code, [768, 879], [8400, 8447], [12441, 12442], [8205, 8205], [65024, 65039], [917536, 917999]);

/** [{ word, spaced: a space before it, breaks: new lines before it }] */
export function split(text) {
  const signs = [...text];
  const codes = signs.map((sign) => sign.codePointAt(0));
  const words = [];
  let spaced = false;
  let breaks = 0;
  signs.forEach((sign, i) => {
    if (SPACES.has(codes[i])) {
      spaced ||= codes[i] !== 8203;
      breaks += codes[i] === 10 ? 1 : 0;
      return;
    }
    const before = codes[i - 1];
    const apart = i === 0 || SPACES.has(before)
      || ((alone(before) || alone(codes[i])) && !CLOSING.has(sign) && !OPENING.has(signs[i - 1]) && !belongs(codes[i]) && before !== 8205);
    if (apart) words.push({ word: sign, spaced: words.length > 0 && spaced, breaks: words.length > 0 ? breaks : 0 });
    else words.at(-1).word += sign;
    spaced = false;
    breaks = 0;
  });
  return words;
}

/**
 * The largest letters for a box. `measure(line)` tells, for letters of size 1: { x, y, width, height } of the ink and its `advance`.
 * Each word of the answer knows its line, so that the page can let it travel there.
 */
export function fit(text, [boxWidth, boxHeight], measure, pitch, maxSize = Infinity, maxLines = Infinity) {
  const words = split(text);
  const none = { size: 0, lines: [], pitch: 0, width: 0, height: 0, low: 0 };
  if (!words.some(({ word }) => measure(word).width > 0)) return none;
  const join = (from, to) => words.slice(from, to + 1).map(({ word, spaced }, i) => (i > 0 && spaced ? ' ' : '') + word).join('');
  const widths = words.map(({ word }) => measure(word).advance);
  const ends = [];
  widths.forEach((width, i) => ends.push(i === 0 ? width : ends[i - 1] + measure(join(i - 1, i)).advance - widths[i - 1]));

  const look = (limit) => {
    const rows = [];
    let next = Infinity;
    words.forEach(({ breaks }, i) => {
      const row = rows.at(-1);
      const end = row && ends[i] - ends[row.from] + widths[row.from];
      if (row && breaks === 0 && end <= limit + 1e-7) row.to = i;
      else {
        if (row && breaks === 0) next = Math.min(next, end);
        rows.push({ from: i, to: i, at: row ? row.at + Math.max(1, breaks) : 0 });
      }
    });
    const inks = rows.map((row) => ({ ...measure(join(row.from, row.to)), at: row.at })).filter(({ width, height }) => width > 0 && height > 0);
    const width = Math.max(...inks.map((ink) => ink.width));
    const high = Math.max(...inks.map((ink) => ink.y + ink.height - ink.at * pitch));
    const low = Math.min(...inks.map((ink) => ink.y - ink.at * pitch));
    return { size: Math.min(maxSize, boxWidth / width, boxHeight / (high - low)), rows, width, height: high - low, low, next };
  };

  const count = ({ rows }) => rows.at(-1).at + 1;
  const allowed = Math.max(count(look(Infinity)), maxLines);
  let best;
  for (let limit = Math.max(...widths); Number.isFinite(limit);) {
    const now = look(limit);
    const larger = !best || now.size > best.size * (1 + 1e-9);
    const simpler = best && now.size > best.size * (1 - 1e-9) && now.rows.length < best.rows.length;
    if (count(now) <= allowed && (larger || simpler)) best = now;
    limit = now.next;
  }
  const { size } = best;
  const lines = Array(count(best)).fill('');
  for (const row of best.rows) lines[row.at] = join(row.from, row.to);
  return { size, lines, pitch: pitch * size, width: best.width * size, height: best.height * size, low: best.low * size };
}
