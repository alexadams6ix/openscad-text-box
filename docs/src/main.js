import { fit } from './fit.js';
import { measurer, PITCH } from './measure.js';
import { plate } from './plate.js';

const LETTERS = '"Liberation Sans Bold"';
const EDGE = 3;
const [LEAST, MOST] = [5, 400];
const find = (id) => document.getElementById(id);
const [stage, corner, words, wide, high] = ['stage', 'corner', 'words', 'wide', 'high'].map(find);
const within = (value, from, to) => Math.min(to, Math.max(from, value));

const now = { text: words.value, box: [80, 30], side: 'center' };
let view = { scale: 1, at: [0, 0] };
let pulled = null;

function quoted(text) {
  const signs = { '\\': '\\\\', '"': '\\"', '\n': '\\n', '\t': '\\t', '\r': '' };
  return `"${text.replace(/[\\"\n\t\r]/g, (sign) => signs[sign])}"`;
}

let ruler = measurer(LETTERS, 700);
const measure = (line) => ruler(line);

function start() {
  const draw = plate(find('plate'), measure, EDGE);

  const room = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    const scale = Math.min(7, (width - 72) / (now.box[0] + 2 * EDGE), (height - 72) / (now.box[1] + 2 * EDGE));
    return { scale, at: [(width - now.box[0] * scale) / 2, (height - now.box[1] * scale) / 2 - 4] };
  };

  const show = () => {
    if (!pulled) view = room();
    const { size, lines } = draw(now, view.scale, view.at);
    const [width, height] = now.box;
    stage.style.setProperty('--ten', `${10 * view.scale}px`);
    stage.style.setProperty('--x', `${view.at[0]}px`);
    stage.style.setProperty('--y', `${view.at[1]}px`);
    corner.style.transform = `translate(${view.at[0] + (width + EDGE) * view.scale}px, ${view.at[1] + (height + EDGE) * view.scale}px)`;
    corner.dataset.size = `${width} × ${height}`;
    if (document.activeElement !== wide) wide.value = width;
    if (document.activeElement !== high) high.value = height;
    find('says').textContent = size === 0
      ? 'Type a few words.'
      : `Letters of size ${size.toFixed(2)} in ${lines.length === 1 ? 'one line' : `${lines.length} lines`}, on a box of ${width} × ${height} mm.`;
    find('code').textContent = [
      'use <text_box.scad>',
      '',
      `box = [${width}, ${height}];`,
      `color("gold") linear_extrude(2) offset(${EDGE}, $fn = 48) square(box);`,
      `linear_extrude(3) text_box(${quoted(now.text)}, box,`,
      `    font = "Liberation Sans:style=Bold"${now.side === 'center' ? '' : `, halign = "${now.side}"`});`,
    ].join('\n');
  };
  const set = (box) => { now.box = box.map((value) => within(Math.round(value), LEAST, MOST)); };

  words.addEventListener('input', () => { now.text = words.value; show(); });
  [wide, high].forEach((field, i) => {
    field.addEventListener('input', () => {
      if (!(field.valueAsNumber >= LEAST)) return;
      set(now.box.map((value, k) => (k === i ? field.valueAsNumber : value)));
      show();
    });
    field.addEventListener('change', () => { field.value = now.box[i]; });
  });

  corner.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    corner.setPointerCapture(event.pointerId);
    const frame = stage.getBoundingClientRect();
    pulled = { dx: event.clientX - (view.at[0] + now.box[0] * view.scale), dy: event.clientY - (view.at[1] + now.box[1] * view.scale), width: frame.width, height: frame.height };
    stage.classList.add('pulled');
  });
  corner.addEventListener('pointermove', (event) => {
    if (!pulled) return;
    const { scale, at } = view;
    const edge = (EDGE + 1) * scale + 10;
    set([(Math.min(event.clientX - pulled.dx, pulled.width - edge) - at[0]) / scale, (Math.min(event.clientY - pulled.dy, pulled.height - edge) - at[1]) / scale]);
    show();
  });
  const leave = () => { if (pulled) { pulled = null; stage.classList.remove('pulled'); show(); } };
  corner.addEventListener('pointerup', leave);
  corner.addEventListener('pointercancel', leave);
  corner.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault();
    set(now.box.map((value, i) => value + step[i] * (event.shiftKey ? 10 : 1)));
    show();
  });

  const press = (group, chosen) => { for (const key of group.children) key.setAttribute('aria-pressed', key === chosen); };
  find('sides').addEventListener('click', ({ target }) => {
    if (!target.dataset.side) return;
    now.side = target.dataset.side;
    press(find('sides'), target);
    show();
  });
  find('tries').addEventListener('click', ({ target }) => {
    if (!target.dataset.words) return;
    words.value = now.text = target.dataset.words;
    set(target.dataset.box.split(',').map(Number));
    show();
  });
  find('mark').addEventListener('click', () => getSelection().selectAllChildren(find('code')));

  const drawers = find('drawers');
  const labels = ['Salt', 'Black pepper', 'Bay leaves'].map((text) => ({ text, box: [40, 12], draw: plate(drawers, measure, 1.6) }));
  let same = true;
  const line = () => {
    const least = Math.min(...labels.map(({ text, box }) => fit(text, box, measure, PITCH).size));
    const across = Math.min(3, (drawers.clientWidth - 12) / 135);
    labels.forEach((label, i) => label.draw({ ...label, most: same ? least : undefined }, across, [2.6 * across + i * 45 * across, 2.6 * across]));
    drawers.style.height = `${19 * across}px`;
  };
  find('same').addEventListener('click', ({ target }) => {
    if (target.dataset.same === undefined) return;
    same = target.dataset.same !== '';
    press(find('same'), target);
    line();
  });

  const all = () => { if (!pulled) show(); line(); };
  new ResizeObserver(all).observe(stage);
  // Safari can say that the letters are there and still measure others. So everything is measured again when they arrive.
  document.fonts.addEventListener('loadingdone', () => { ruler = measurer(LETTERS, 700); all(); });
  all();
  // From now on things move. The first drawing stands at once.
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('moves')));
}

document.fonts.load(`700 20px ${LETTERS}`).finally(() => { ruler = measurer(LETTERS, 700); start(); });
