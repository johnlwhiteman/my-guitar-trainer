// The paw of the lucky cat, from below. It has five toes, one for each finger of the picking hand, and the pads of
// those that pluck light up: the thumb, index, middle and ring fingers are p, i, m and a. The little finger has no letter.

import { gold } from './lucky-cat.js';
import { svg } from './svg.js';

const LONGEST = 450; // Milliseconds that a pad stays lit
const [EDGE, PAD, LIT, LETTER] = ['#6b3f04', '#8a4d05', '#cf231d', '#fff6c4']; // As on the cat: its outline, its shadows, its collar and its highlights
let count = 0;
const TOES = [ // Where each is, and how it leans
  { finger: 'p', x: 22, y: 77, lean: -48 }, { finger: 'i', x: 34, y: 41, lean: -20 }, { finger: 'm', x: 60, y: 27, lean: -5 },
  { finger: 'a', x: 87, y: 33, lean: 12 }, { finger: '', x: 106, y: 57, lean: 32 },
];

export class CatPaw {
  #pads = new Map(); // By finger, as { pad, letter }
  #timer = 0;

  /** Draws it in a container, turned around for the left hand. */
  constructor(container, { leftHanded = false } = {}) {
    const at = (x) => (leftHanded ? 128 - x : x);
    const turn = leftHanded ? -1 : 1;
    const toe = ({ x, y, lean }) => `translate(${at(x)} ${y}) rotate(${lean * turn})`;
    const id = `paw-${++count}`; // Keeps the gradients of two paws apart
    const fur = (part) => ({ fill: `url(#${id}-${part})`, stroke: EDGE, 'stroke-width': 3 });
    const palm = `translate(${at(66)} 84)${leftHanded ? ' scale(-1 1)' : ''}`;
    container.append(svg('svg', { viewBox: '0 0 128 128', role: 'img', 'aria-label': 'Which fingers pluck: p, i, m and a' },
      svg('defs', {}, gold(`${id}-toe`, -5, -7, 32), gold(`${id}-palm`, -12, -14, 72)),
      ...TOES.map((one) => svg('ellipse', { transform: toe(one), rx: 17, ry: 22, ...fur('toe') })),
      svg('path', { transform: palm, d: 'M-38 -8C-34 -36 32 -38 38 -8C42 14 30 41 0 41C-30 41 -42 14 -38 -8Z', ...fur('palm') }),
      svg('path', { transform: palm, d: 'M-23 14C-26 0 -13 -4 -8 -14C-4 -21 6 -21 10 -14C14 -4 27 0 24 14C21 26 9 21 0 21C-9 21 -20 26 -23 14Z', fill: PAD, stroke: EDGE, 'stroke-width': 1.5 }),
      ...TOES.flatMap((one) => {
        const pad = svg('ellipse', { transform: toe(one), rx: 11.5, ry: 14.5, fill: PAD, stroke: EDGE, 'stroke-width': 1.5 });
        const letter = svg('text', { x: at(one.x), y: one.y + 6, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: LETTER }, one.finger);
        if (one.finger) this.#pads.set(one.finger, { pad, letter });
        return [pad, letter];
      })));
  }

  /** Lights the pads of some fingers, as ['p', 'm'], for as long as the notes last, or none. */
  pluck(fingers, milliseconds = 0) {
    clearTimeout(this.#timer);
    for (const [finger, { pad, letter }] of this.#pads) {
      const lit = fingers.includes(finger);
      pad.setAttribute('fill', lit ? LIT : PAD);
      letter.setAttribute('fill', lit ? '#ffffff' : LETTER);
    }
    // A little less, so that a finger that plucks twice can be seen to
    if (fingers.length) this.#timer = setTimeout(() => this.pluck([]), Math.min(LONGEST, milliseconds * 0.75));
  }
}
