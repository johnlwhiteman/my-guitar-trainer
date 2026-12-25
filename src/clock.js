import { gradient, svg } from './svg.js';

const STEP = 6; // Degrees from one second to the next
const TICK = 0.12; // Seconds the hand takes to jump, and to stop shaking

/** A clock whose second hand moves on at every beat. */
export class Clock {
  static sound = 'clockwork';
  #hand;

  constructor(container) {
    const [x, y] = [220, 166];
    const marks = Array.from({ length: 60 }, (_, i) => svg('path', {
      d: i % 5 ? 'M0 -124 V-118' : 'M0 -124 V-110',
      'stroke-width': i % 5 ? 1.5 : 4,
      stroke: '#000',
      transform: `rotate(${i * STEP})`,
    }));
    const numbers = Array.from({ length: 12 }, (_, i) => {
      const angle = ((i + 1) * Math.PI) / 6;
      return svg('text', {
        x: 93 * Math.sin(angle), y: -93 * Math.cos(angle), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 22,
      }, i + 1);
    });
    const hand = (length, width, angle) => svg('path', {
      d: `M0 18 V${-length}`, stroke: '#000', 'stroke-width': width, 'stroke-linecap': 'round', transform: `rotate(${angle})`,
    });
    this.#hand = svg('g', {},
      svg('path', { d: 'M0 30 V-112', stroke: '#000', 'stroke-width': 2 }),
      svg('circle', { cy: 30, r: 6 }));
    container.append(svg('svg', { viewBox: '0 0 440 340', role: 'img', 'aria-label': 'Clock ticking on the beat' },
      svg('defs', {},
        gradient('clock-rim', 'down', [0, '#6a6a6a'], [0.3, '#1a1a1a'], [1, '#000000']),
        gradient('clock-face', 'down', [0, '#ffffff'], [1, '#e2e2e2'])),
      svg('g', { transform: `translate(${x} ${y})` },
        svg('circle', { r: 150, fill: 'url(#clock-rim)' }),
        svg('circle', { r: 134, fill: 'url(#clock-face)', stroke: '#000', 'stroke-width': 2 }),
        ...marks, ...numbers,
        hand(62, 8, 305), hand(98, 5, 54), // Ten past ten, as in shop windows
        this.#hand,
        svg('circle', { r: 7 }))));
  }

  show(moment, bpm) {
    let angle = 0;
    if (moment) {
      const t = Math.min(1, (moment.progress * 60) / bpm / TICK);
      // Overshoots, then settles
      angle = STEP * (moment.count + 1 - (1 - t) ** 2 * Math.cos(t * 9));
    }
    this.#hand.setAttribute('transform', `rotate(${angle.toFixed(2)})`);
  }
}
