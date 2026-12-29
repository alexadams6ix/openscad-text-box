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

for (const raised of [0.8, -0.6]) {
  const label = run(join(root, 'examples', 'label.scad'), join(work, `label${raised}.stl`), '-D', `raised=${raised}`);
  const heights = [...label.text.matchAll(/vertex \S+ \S+ (\S+)/g)].map(([, z]) => +z);
  tell(`label, raised ${raised}`, label.ok && near(Math.max(...heights), raised > 0 ? 2.8 : 2), label.ok ? '' : label.words);
}

rmSync(work, { recursive: true });
process.exitCode = failed ? 1 : 0;
