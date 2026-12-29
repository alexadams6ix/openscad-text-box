// node tests/run.mjs <openscad.js of the "WebAssembly-node-module" download> <folder with the Liberation fonts>
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [program, fonts] = process.argv.slice(2).map((path) => resolve(path));
const root = fileURLToPath(new URL('..', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'text-box-'));
copyFileSync(program, join(work, 'openscad.mjs'));
writeFileSync(
  join(work, 'fonts.conf'),
  `<?xml version="1.0"?><fontconfig><dir>${fonts}</dir><cachedir>${work}/cache</cachedir></fontconfig>`,
);
// OpenSCAD ends the whole process after its work, so each drawing gets one of its own.
writeFileSync(join(work, 'one.mjs'), `
  import OpenSCAD from './openscad.mjs';
  const env = { FONTCONFIG_FILE: ${JSON.stringify(join(work, 'fonts.conf'))}, OPENSCADPATH: ${JSON.stringify(root)} };
  const scad = await OpenSCAD({ noInitialRun: true, preRun: [(module) => Object.assign(module.ENV, env)] });
  scad.callMain(process.argv.slice(2));
`);

/** The words are read as well: a failed assert() in an echo file ends with code 0. */
function run(file, out, ...options) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(work, 'one.mjs'), file, '-o', out, ...options], { encoding: 'utf8' });
  const text = existsSync(out) ? readFileSync(out, 'utf8') : '';
  const words = `${stdout}\n${stderr}\n${out.endsWith('.echo') ? text : ''}`;
  return { ok: status === 0 && text !== '' && !/^(ERROR|WARNING|DEPRECATED)/m.test(words), text, words: words.trim() };
}

let failed = 0;
function tell(name, ok, more = '') {
  failed += ok ? 0 : 1;
  console.log(`${ok ? 'ok    ' : 'FAILED'} ${name} ${more}`);
}

for (const name of ['values', 'all_breaks']) {
  const { ok, text, words } = run(join(root, 'tests', `${name}.scad`), join(work, `${name}.echo`));
  tell(name, ok && !text.includes('ERROR'), ok ? text.trim() : words);
}

// The drawn outline itself, not what textmetrics() says about it: 162 texts, 200 apart.
const texts = ['Do not feed the printer after midnight', 'Toronto', 'gyp qjg yyy', '(f) j ÄÖ Åg', 'one\\ntwo three', 'W'];
const drawings = [];
for (const text of texts) {
  for (const box of [[80, 30], [30, 80], [20, 20]]) {
    for (const halign of ['left', 'center', 'right']) {
      for (const valign of ['top', 'center', 'bottom']) {
        drawings.push({ text, box, halign, valign, x: [Infinity, -Infinity], y: [Infinity, -Infinity] });
      }
    }
  }
}
const place = (i) => [(i % 20) * 200, Math.floor(i / 20) * 200];
writeFileSync(join(work, 'all.scad'), `use <text_box.scad>\n${drawings.map(({ text, box, halign, valign }, i) =>
  `translate([${place(i)}]) text_box("${text}", [${box}], halign = "${halign}", valign = "${valign}");`).join('\n')}`);
const { ok, text: drawn, words } = run(join(work, 'all.scad'), join(work, 'all.svg'));
if (ok) {
  for (const [, x, y] of drawn.matchAll(/[ML] (-?[\d.e-]+),(-?[\d.e-]+)/g)) {
    const i = Math.round((x - 50) / 200) + 20 * Math.round((-y - 40) / 200);
    const [left, bottom] = place(i);
    drawings[i].x = [Math.min(drawings[i].x[0], x - left), Math.max(drawings[i].x[1], x - left)];
    drawings[i].y = [Math.min(drawings[i].y[0], -y - bottom), Math.max(drawings[i].y[1], -y - bottom)];
  }
}
const near = (a, b) => Math.abs(a - b) < 0.05;
const odd = drawings.filter(({ box, halign, valign, x, y }) => {
  const inside = x[0] > -0.05 && y[0] > -0.05 && x[1] < box[0] + 0.05 && y[1] < box[1] + 0.05;
  const fills = near(x[1] - x[0], box[0]) || near(y[1] - y[0], box[1]);
  const across = { left: near(x[0], 0), right: near(x[1], box[0]), center: near(x[0], box[0] - x[1]) }[halign];
  const upright = { bottom: near(y[0], 0), top: near(y[1], box[1]), center: near(y[0], box[1] - y[1]) }[valign];
  return !(inside && fills && across && upright);
});
tell('outlines', ok && odd.length === 0, ok ? `${drawings.length} drawn, ${odd.length} odd ${JSON.stringify(odd.slice(0, 3))}` : words);

// Each line by itself: in its order from the top, none on another, and each at its own side.
const nth = {};
for (const halign of ['left', 'center', 'right']) {
  const file = join(work, `lines-${halign}.scad`);
  writeFileSync(file, `use <text_box.scad>\ntext_box("Hill\\nHi\\n\\nHillfill", [60, 200], halign = "${halign}", center = true);`);
  const { ok: fine, text: svg, words: said } = run(file, join(work, `lines-${halign}.svg`));
  const letters = [...svg.matchAll(/M [^z]+z/g)].map(([path]) => {
    const points = [...path.matchAll(/(-?[\d.e-]+),(-?[\d.e-]+)/g)].map(([, x, y]) => [+x, -y]);
    return { left: Math.min(...points.map(([x]) => x)), right: Math.max(...points.map(([x]) => x)), low: Math.min(...points.map(([, y]) => y)), high: Math.max(...points.map(([, y]) => y)) };
  }).sort((a, b) => b.high - a.high);
  const rows = [];
  for (const letter of letters) {
    const row = rows.find(({ low, high }) => letter.low < high && letter.high > low);
    if (row) Object.assign(row, { left: Math.min(row.left, letter.left), right: Math.max(row.right, letter.right), low: Math.min(row.low, letter.low), high: Math.max(row.high, letter.high) });
    else rows.push({ ...letter });
  }
  const [hill, hi, side] = rows;
  const straight = rows.length === 3 && rows.every(({ left, right }) =>
    ({ left: near(left, side.left), right: near(right, side.right), center: near(left + right, 0) })[halign]);
  // "Hi" is the shortest line, and the empty line makes the second step twice the first.
  const steps = straight && near(2 * (hill.low - hi.low), hi.low - side.low) && hi.right - hi.left < hill.right - hill.left;
  tell(`lines, ${halign}`, fine && steps && near(side.left, -30) && near(side.right, 30) && near(hill.high, -side.low), fine ? JSON.stringify(rows) : said);
}

// What cannot be drawn is said in words, and nothing else is said before it.
for (const [call, says] of [
  ['undef, [80, 30]', 'the text is missing'], ['"a", [80, 0]', 'box is'], ['"a", [80, "30"]', 'box is'], ['"a", [10, 0 / 0]', 'box is'],
  ['"a", [10, 1 / 0]', 'box is'], ['"a", 80', 'box is'], ['"a", [80, 30], max_size = 0', 'max_size'], ['"a", [80, 30], max_size = "10"', 'max_size'],
  ['"a", [80, 30], max_lines = 0', 'max_lines'], ['"a", [80, 30], line_spacing = 0', 'line_spacing'], ['"a", [80, 30], spacing = -1', 'spacing'],
  ['"a", [80, 30], direction = "ttb"', 'direction'],
]) {
  nth[says] = (nth[says] ?? 0) + 1;
  const file = join(work, `stop-${says.split(' ')[0]}${nth[says]}.scad`);
  writeFileSync(file, `use <text_box.scad>\ntext_box(${call});`);
  const { ok: drawnAnyway, words: said } = run(file, file.replace('.scad', '.svg'));
  tell(`stops: ${call}`, !drawnAnyway && said.includes(`text_box: ${says}`) && !said.includes('WARNING'), said.includes(`text_box: ${says}`) ? '' : said.slice(0, 300));
}

// [what is set, the heights at which the label has corners]
for (const [set, floors] of [
  ['raised=0.8', [0, 2, 2.8]], ['raised=-0.6', [0, 1.4, 2]], ['raised=0', [0, 2]], ['raised=-5', [0, 0.4, 2]], ['raised=-0.4;thickness=0.4', [0, 0.2, 0.4]],
  ['margin=15', [0, 2]], ['corner=20', [0, 2, 2.8]], ['height=5;margin=1', [0, 2, 2.8]],
]) {
  const label = run(join(root, 'examples', 'label.scad'), join(work, `label-${set}.stl`), '-D', set);
  const heights = [...new Set([...label.text.matchAll(/vertex \S+ \S+ (\S+)/g)].map(([, z]) => Math.round(z * 1000) / 1000))].sort((a, b) => a - b);
  tell(`label, ${set}`, label.ok && String(heights) === String(floors), label.ok ? String(heights) : label.words);
}

rmSync(work, { recursive: true });
process.exitCode = failed ? 1 : 0;
