// A needle meter in the style of an analogue VU meter. It shows how far a note
// is from in tune, from 50 cents flat to 50 cents sharp.

import { svg } from './svg.js';

const WIDTH = 400;
const HEIGHT = 190;
const PIVOT = { x: WIDTH / 2, y: 268 }; // Below the window, as on a real meter
const RADIUS = 215;
const DEGREES_PER_CENT = 0.84;
const REST = -56; // Where the needle lies when there is no note

function point(cents, radius) {
  const angle = (cents * DEGREES_PER_CENT * Math.PI) / 180;
  return [PIVOT.x + radius * Math.sin(angle), PIVOT.y - radius * Math.cos(angle)].map((n) => n.toFixed(2));
}

function arc(from, to, radius) {
  return `M ${point(from, radius).join(' ')} A ${radius} ${radius} 0 0 1 ${point(to, radius).join(' ')}`;
}

export class TuningMeter {
  #needle;

  /** inTune is how many cents either side of centre the thick band covers. */
  constructor(container, inTune) {
    const face = svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true' });
    face.append(svg('path', { d: arc(-50, 50, RADIUS), class: 'arc' }));
    face.append(svg('path', { d: arc(-inTune, inTune, RADIUS + 5), class: 'band' }));
    for (let cents = -50; cents <= 50; cents += 5) {
      const major = cents % 25 === 0;
      const [x1, y1] = point(cents, RADIUS);
      const [x2, y2] = point(cents, RADIUS + (major ? 17 : 9));
      face.append(svg('line', { x1, y1, x2, y2, class: major ? 'major' : 'minor' }));
      if (major) {
        const [x, y] = point(cents, RADIUS + 30);
        face.append(svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, Math.abs(cents)));
      }
    }
    for (const [symbol, cents] of [['♭', -40], ['♯', 40]]) {
      const [x, y] = point(cents, RADIUS - 30);
      face.append(svg('text', { x, y, class: 'symbol', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, symbol));
    }
    this.#needle = svg('line', { x1: PIVOT.x, y1: PIVOT.y, x2: PIVOT.x, y2: PIVOT.y - RADIUS - 6, class: 'needle' });
    this.#needle.style.transformOrigin = `${PIVOT.x}px ${PIVOT.y}px`;
    face.append(this.#needle);
    face.append(svg('path', { d: `M ${PIVOT.x - 46} ${HEIGHT} A 46 30 0 0 1 ${PIVOT.x + 46} ${HEIGHT} Z`, class: 'hub' }));
    container.append(face);
    this.show(null);
  }

  /** Moves the needle, or lets it fall back for null. */
  show(cents) {
    const position = cents === null ? REST : Math.max(-53, Math.min(53, cents));
    this.#needle.style.transform = `rotate(${position * DEGREES_PER_CENT}deg)`;
  }
}
