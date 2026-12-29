// node docs/test/compare.mjs <openscad.js> <folder with the Liberation fonts> <Chrome> : the page's sizes against those of text_box_fit().
// Needs puppeteer-core, PUPPETEER_FROM=<a package.json beside it>.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [program, fonts, chrome] = process.argv.slice(2).map((path) => resolve(path));
const root = fileURLToPath(new URL('../..', import.meta.url));
const texts = ['Do not feed the printer after midnight', 'Screws M3 x 12', 'PLA dark green 1.75 mm', 'Basil Mint Thyme Sage', 'W', 'gyp qjg yyy',
  'one\ntwo three four', 'Salt\n\nPepper', 'Donaudampf\u200Bschifffahrt', 'AVAVA To We Yo', 'Crème brûlée, façade & co.', 'Привет мир и всем', 'a  b   c',
  'The quick brown fox jumps over the lazy dog while the printer hums along in the corner'];
const boxes = [[80, 30], [30, 80], [20, 20], [62, 34], [100, 12], [150, 90]];
const limits = [[undefined, undefined], [5, undefined], [undefined, 2]];
const cases = texts.flatMap((text) => boxes.flatMap((box) => limits.map(([size, lines]) => ({ text, box, size, lines }))));

const work = mkdtempSync(join(tmpdir(), 'text-box-page-'));
copyFileSync(program, join(work, 'openscad.mjs'));
writeFileSync(join(work, 'fonts.conf'), `<?xml version="1.0"?><fontconfig><dir>${fonts}</dir><cachedir>${work}/cache</cachedir></fontconfig>`);
writeFileSync(join(work, 'one.mjs'), `import OpenSCAD from './openscad.mjs';
const env = { FONTCONFIG_FILE: ${JSON.stringify(join(work, 'fonts.conf'))}, OPENSCADPATH: ${JSON.stringify(root)} };
const scad = await OpenSCAD({ noInitialRun: true, preRun: [(module) => Object.assign(module.ENV, env)] });
scad.callMain(process.argv.slice(2));`);
writeFileSync(join(work, 'all.scad'), `use <text_box.scad>\n${cases.map(({ text, box, size, lines }) =>
  `let (f = text_box_fit(${JSON.stringify(text)}, [${box}], font = "Liberation Sans:style=Bold"${size ? `, max_size = ${size}` : ''}${lines ? `, max_lines = ${lines}` : ''})) echo(f.size, f.width, f.height, len(f.lines), str(f.lines));`).join('\n')}`);
const { status, stderr } = spawnSync(process.execPath, [join(work, 'one.mjs'), join(work, 'all.scad'), '-o', join(work, 'all.echo')], { encoding: 'utf8' });
const said = readFileSync(join(work, 'all.echo'), 'utf8').split('\n').filter((line) => line.startsWith('ECHO'));
if (status !== 0 || said.length !== cases.length) throw new Error(`OpenSCAD: ${said.length} of ${cases.length} ${stderr.slice(0, 500)}`);

const kinds = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer(({ url }, answer) => {
  const path = join(root, 'docs', url === '/' ? 'index.html' : url.split('?')[0]);
  try { const body = readFileSync(path); answer.writeHead(200, { 'content-type': kinds[extname(path)] ?? 'text/plain' }).end(body); } catch { answer.writeHead(404).end(); }
}).listen(0);
const puppeteer = createRequire(resolve(process.env.PUPPETEER_FROM ?? 'package.json'))('puppeteer-core');
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const drawn = await page.evaluate(async (all) => {
  const [{ fit }, { measurer, PITCH }] = await Promise.all([import('/src/fit.js'), import('/src/measure.js')]);
  await document.fonts.load('700 20px "Liberation Sans Bold"');
  const measure = measurer('"Liberation Sans Bold"', 700);
  return all.map(({ text, box, size, lines }) => { const f = fit(text, box, measure, PITCH, size ?? undefined, lines ?? undefined); return [f.size, f.width, f.height, f.lines]; });
}, cases);
await browser.close();
server.close();

let worst = 0; let other = 0;
drawn.forEach(([size, , , lines], i) => {
  const [, a, , , n] = said[i].match(/^ECHO: ([\d.e+-]+), ([\d.e+-]+), ([\d.e+-]+), (\d+),/).map(Number);
  const off = Math.abs(size / a - 1);
  worst = Math.max(worst, off);
  if (off < 0.01 && Number(n) === lines.length) return;
  other += 1;
  console.log('OTHER LINES', JSON.stringify(cases[i]), 'page', size.toFixed(4), JSON.stringify(lines), '| OpenSCAD', said[i].slice(6, 140));
});
console.log(`${cases.length} texts, ${other} with other lines, largest difference in size ${(worst * 100).toFixed(2)} %`);
// A text that fills its line to the last tenth of a millimetre can break elsewhere in the browser.
process.exitCode = worst > 0.01 || other > 5 ? 1 : 0;
