import { fit, split } from './fit.js';
import { EM, PITCH } from './measure.js';

const DRAWN_AT = 100;
const RTL = /[\u0590-\u08FF\uFB1D-\uFEFC]/;

/** A plate that keeps its words: when a line breaks elsewhere, each word travels to its new place. */
export function plate(svg, measure, edge) {
  const make = (name, parent, kind) => {
    const part = document.createElementNS(svg.namespaceURI, name);
    part.setAttribute('class', kind);
    parent.append(part);
    return part;
  };
  const all = make('g', svg, 'all');
  const side = make('rect', all, 'side');
  const face = make('rect', all, 'face');
  const room = make('rect', all, 'room');
  const shades = make('g', all, 'shades');
  const words = make('g', all, 'words');

  const place = (rect, x, y, width, height, round) => {
    for (const [name, value] of Object.entries({ x, y, width, height, rx: round, ry: round })) rect.style.setProperty(name, `${value}px`);
  };

  /** `at` is where the box begins on the screen, `scale` how many pixels a millimetre has. */
  return ({ text, box, side: halign = 'center', most }, scale, at) => {
    const answer = fit(text, box, measure, PITCH, most);
    const { size, lines, pitch, height, low } = answer;
    const [left, top] = at;
    const rim = edge * scale;
    const round = Math.min(edge, 3) * scale;
    for (const [rect, down] of [[side, Math.max(3, 1.4 * scale)], [face, 0]]) {
      place(rect, left - rim, top - rim + down, box[0] * scale + 2 * rim, box[1] * scale + 2 * rim, round);
    }
    place(room, left, top, box[0] * scale, box[1] * scale, 0);

    const places = lines.flatMap((line, row) => {
      if (line === '') return [];
      const ink = measure(line);
      const free = box[0] - ink.width * size;
      const start = (halign === 'left' ? 0 : halign === 'right' ? 1 : 0.5) * free - ink.x * size;
      const rise = (box[1] - height) / 2 - low - row * pitch;
      const parts = RTL.test(line) ? [{ word: line, spaced: false }] : split(line);
      let before = '';
      return parts.map(({ word, spaced }) => {
        before += spaced ? ' ' : '';
        const x = start + (before === '' ? 0 : measure(before).advance * size);
        before += word;
        return { word, x: left + x * scale, y: top + (box[1] - rise) * scale };
      });
    });
    const large = (size * EM * scale) / DRAWN_AT;
    for (const [layer, down] of [[shades, Math.max(1, size * scale * 0.055)], [words, 0]]) {
      while (layer.childElementCount > places.length) layer.lastElementChild.remove();
      places.forEach(({ word, x, y }, i) => {
        const sign = layer.children[i] ?? make('text', layer, 'word');
        if (sign.textContent !== word) sign.textContent = word;
        sign.style.transform = `translate(${x.toFixed(2)}px, ${(y + down).toFixed(2)}px) scale(${large.toFixed(5)})`;
      });
    }
    return answer;
  };
}
