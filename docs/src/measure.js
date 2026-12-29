// Asks the browser how large a line is. OpenSCAD's size 1 is a font of 100/72 units.
export const EM = 100 / 72;
/** From line to line in Liberation Sans, as its file says. A canvas doesn't tell. */
export const PITCH = (2355 / 2048) * EM;
// Chrome on Linux measures letters above 256 pixels in a small size and enlarges the answer, which is 2 percent off.
const AT = 250;

export function measurer(family, weight) {
  const pen = document.createElement('canvas').getContext('2d');
  const known = new Map();
  pen.textRendering = 'geometricPrecision';
  const scale = EM / AT;
  return (line) => {
    if (!known.has(line)) {
      pen.font = `${weight} ${AT}px ${family}`;
      const ink = pen.measureText(line);
      known.set(line, {
        x: -ink.actualBoundingBoxLeft * scale,
        y: -ink.actualBoundingBoxDescent * scale,
        width: (ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight) * scale,
        height: (ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent) * scale,
        advance: ink.width * scale,
      });
    }
    return known.get(line);
  };
}
