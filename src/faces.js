// The metronome's looks. Each is drawn into a container and has
//   show(moment, bpm)   moment is from Metronome.now(), plus this beat's accent,
//                       nextBeat, its nextAccent, and how many parts a beat has;
//                       null when stopped
//   sound               the clicks that go with it; see clicks.js

import { Clock } from './clock.js';
import { DrumKit } from './drum-kit.js';
import { FootTap } from './foot-tap.js';
import { Gamelan } from './gamelan.js';
import { LuckyCat } from './lucky-cat.js';
import { gradient, svg } from './svg.js';

const SIZE = '0 0 440 340';

// ---------- Traditional ----------

/** A wind-up wooden metronome. The pendulum reaches one side on each beat. */
class Traditional {
  static sound = 'metronome';
  static PIVOT = { x: 220, y: 282 };
  static SWING = 23; // Degrees either side
  #pendulum;
  #weight;

  constructor(container) {
    const { PIVOT } = Traditional;
    const scale = [];
    for (const bpm of [40, 50, 60, 72, 88, 108, 132, 160, 200]) {
      const y = PIVOT.y - Traditional.#weightAt(bpm);
      const left = scale.length % 2 === 0;
      scale.push(svg('g', {},
        svg('path', { d: `M${left ? 212 : 220} ${y} H${left ? 220 : 228}`, stroke: '#000', 'stroke-width': 1.5 }),
        svg('text', { x: left ? 209 : 231, y: y + 3.5, 'text-anchor': left ? 'end' : 'start', 'font-size': 10 }, bpm)));
    }
    this.#weight = svg('path', { d: 'M-17 -13 H17 L12 13 H-12 Z', fill: 'url(#trad-metal)', stroke: '#000', 'stroke-width': 1.5, 'stroke-linejoin': 'round' });
    this.#pendulum = svg('g', {},
      svg('rect', { x: -2, y: -252, width: 4, height: 252, rx: 2, fill: 'url(#trad-metal)', stroke: '#000', 'stroke-width': 0.6 }),
      this.#weight);

    container.append(svg('svg', { viewBox: SIZE, role: 'img', 'aria-label': 'Metronome with a swinging pendulum' },
      svg('defs', {},
        gradient('trad-body', 'across', [0, '#0a0a0a'], [0.12, '#4c4c4c'], [0.3, '#1d1d1d'], [0.75, '#131313'], [1, '#000000']),
        gradient('trad-base', 'down', [0, '#4a4a4a'], [0.25, '#1b1b1b'], [1, '#000000']),
        gradient('trad-plate', 'down', [0, '#ffffff'], [1, '#dedede']),
        gradient('trad-metal', 'across', [0, '#777777'], [0.35, '#ffffff'], [0.65, '#b9b9b9'], [1, '#4d4d4d'])),
      svg('ellipse', { cx: 220, cy: 331, rx: 142, ry: 7, fill: '#000', opacity: 0.18 }),
      // Winding key
      svg('rect', { x: 312, y: 240, width: 20, height: 6, fill: 'url(#trad-base)' }),
      svg('ellipse', { cx: 337, cy: 243, rx: 7, ry: 15, fill: 'url(#trad-metal)', stroke: '#000', 'stroke-width': 1.5 }),
      svg('path', { d: 'M186 20 Q220 6 254 20 L322 304 H118 Z', fill: 'url(#trad-body)', stroke: '#000', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      svg('path', { d: 'M192 34 H248 L298 288 H142 Z', fill: 'url(#trad-plate)', stroke: '#000', 'stroke-width': 2 }),
      svg('path', { d: `M220 40 V${PIVOT.y}`, stroke: '#000', 'stroke-width': 1 }),
      ...scale,
      svg('g', { transform: `translate(${PIVOT.x} ${PIVOT.y})` }, this.#pendulum),
      // A panel hides the works at the foot of the pendulum
      svg('path', { d: 'M147 262 H293 L300 296 H140 Z', fill: 'url(#trad-body)', stroke: '#000', 'stroke-width': 1.5 }),
      svg('rect', { x: 104, y: 294, width: 232, height: 28, rx: 5, fill: 'url(#trad-base)', stroke: '#000', 'stroke-width': 1.5 }),
      svg('rect', { x: 120, y: 322, width: 26, height: 8, rx: 2, fill: '#000' }),
      svg('rect', { x: 294, y: 322, width: 26, height: 8, rx: 2, fill: '#000' })));
  }

  /** How far up the pendulum the weight sits. Higher is slower, as on a real one. */
  static #weightAt(bpm) {
    const slow = Math.log(200 / Math.max(40, Math.min(200, bpm))) / Math.log(200 / 40);
    return 48 + 178 * slow;
  }

  show(moment, bpm) {
    const swing = moment ? Math.cos(Math.PI * (moment.count + moment.progress)) : 0;
    this.#pendulum.setAttribute('transform', `rotate(${(-Traditional.SWING * swing).toFixed(2)})`);
    this.#weight.setAttribute('transform', `translate(0 ${-Traditional.#weightAt(bpm)})`);
  }
}

// ---------- Digital ----------

// The seven bars of a digit, in a 50 by 90 box, and which each number lights
const BARS = {
  a: 'M7 3 H43 L36 11 H14 Z',
  b: 'M46 6 V42 L41 46 L37 41 V14 Z',
  c: 'M46 84 V48 L41 44 L37 49 V76 Z',
  d: 'M7 87 H43 L36 79 H14 Z',
  e: 'M4 84 V48 L9 44 L13 49 V76 Z',
  f: 'M4 6 V42 L9 46 L13 41 V14 Z',
  g: 'M10 45 L15 41 H35 L40 45 L35 49 H15 Z',
};
const LIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];

/** An electronic metronome with a lit display. */
class Digital {
  static sound = 'beep';
  #tempo;
  #beat;
  #lamp;

  constructor(container) {
    const digits = (x, y, size, count) => Array.from({ length: count }, (_, i) =>
      svg('g', { transform: `translate(${x + i * 62 * size} ${y}) scale(${size}) skewX(-5)` },
        ...Object.entries(BARS).map(([bar, d]) => svg('path', { d, 'data-bar': bar }))));
    this.#tempo = digits(54, 104, 1.14, 3);
    this.#beat = digits(300, 129, 0.86, 2);
    this.#lamp = svg('circle', { cx: 386, cy: 67, r: 10, stroke: '#fff', 'stroke-width': 2 });
    const label = (x, y, text) => svg('text', { x, y, 'font-size': 14, fill: '#fff', 'letter-spacing': 1 }, text);

    container.append(svg('svg', { viewBox: SIZE, role: 'img', 'aria-label': 'Digital metronome' },
      svg('defs', {}, gradient('digital-case', 'down', [0, '#5a5a5a'], [0.08, '#2a2a2a'], [1, '#111111'])),
      svg('ellipse', { cx: 220, cy: 306, rx: 190, ry: 7, fill: '#000', opacity: 0.18 }),
      svg('rect', { x: 14, y: 24, width: 412, height: 280, rx: 22, fill: 'url(#digital-case)', stroke: '#000', 'stroke-width': 2 }),
      svg('rect', { x: 32, y: 42, width: 376, height: 208, rx: 8, fill: '#000' }),
      label(54, 72, 'TEMPO'), label(300, 72, 'BEAT'),
      ...this.#tempo, ...this.#beat, this.#lamp,
      // Speaker slots
      ...Array.from({ length: 13 }, (_, i) => svg('rect', { x: 142 + i * 12.4, y: 264, width: 5, height: 26, rx: 2.5, fill: '#000' }))));
  }

  static #write(digits, number) {
    const text = number === null ? '' : String(number);
    digits.forEach((digit, i) => {
      const character = text.padStart(digits.length)[i];
      for (const bar of digit.children) {
        const on = character?.trim() && LIT[character].includes(bar.dataset.bar);
        bar.setAttribute('fill', on ? '#fff' : '#1d1d1d');
      }
    });
  }

  show(moment, bpm) {
    Digital.#write(this.#tempo, bpm);
    Digital.#write(this.#beat, moment ? moment.beat + 1 : null);
    this.#lamp.setAttribute('fill', moment && moment.progress < 0.25 ? '#fff' : '#1d1d1d');
  }
}

// The default comes first, and the rest by name
export const FACES = [
  { id: 'traditional', name: 'Traditional', Face: Traditional },
  { id: 'clock', name: 'Clock', Face: Clock },
  { id: 'digital', name: 'Digital', Face: Digital },
  { id: 'drums', name: 'Drum Kit', Face: DrumKit },
  { id: 'foot', name: 'Foot Tap', Face: FootTap },
  { id: 'gamelan', name: 'Gamelan', Face: Gamelan },
  { id: 'cat', name: 'Lucky Cat', Face: LuckyCat },
];
export const DEFAULT_FACE = FACES[0].id;
