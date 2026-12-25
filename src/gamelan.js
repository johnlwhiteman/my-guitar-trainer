import { gradient, svg } from './svg.js';

const KETTLES = [92, 156, 220, 284, 348]; // Where the middle of each is

/** A hanging gong, struck on accented beats, and a row of kettles for the rest. */
export class Gamelan {
  static sound = 'gamelan';
  #gong;
  #beater;
  #stick;

  constructor(container) {
    const line = { stroke: '#000', 'stroke-width': 2.5, 'stroke-linejoin': 'round' };
    const mirrored = (...children) => svg('g', { transform: 'translate(440 0) scale(-1 1)' }, ...children);
    const both = (make) => [make(), mirrored(make())];

    this.#gong = svg('g', {},
      svg('path', { d: 'M180 44 L186 82 M260 44 L254 82', stroke: '#000', 'stroke-width': 3 }),
      svg('circle', { cx: 220, cy: 142, r: 78, fill: 'url(#gam-gong)', ...line }),
      svg('circle', { cx: 220, cy: 142, r: 66, fill: 'none', stroke: '#000', 'stroke-width': 1, opacity: 0.6 }),
      svg('circle', { cx: 220, cy: 142, r: 37, fill: 'url(#gam-inner)', stroke: '#000', 'stroke-width': 1.5 }),
      svg('circle', { cx: 220, cy: 142, r: 16, fill: 'url(#gam-boss)', stroke: '#000', 'stroke-width': 1.5 }));
    // Both sticks are drawn with the end that strikes at 0, 0
    this.#beater = svg('g', {},
      svg('path', { d: 'M10 8 L112 92', stroke: '#000', 'stroke-width': 9, 'stroke-linecap': 'round' }),
      svg('path', { d: 'M12 9 L111 91', stroke: '#8a8a8a', 'stroke-width': 4, 'stroke-linecap': 'round' }),
      svg('circle', { cx: 4, cy: 3, r: 17, fill: '#fff', ...line }),
      svg('path', { d: 'M-9 -5 L12 17 M-3 -11 L18 10', stroke: '#000', 'stroke-width': 1.5 }));
    this.#stick = svg('g', {},
      svg('path', { d: 'M0 -7 L44 -50', stroke: '#000', 'stroke-width': 6, 'stroke-linecap': 'round' }),
      svg('path', { d: 'M-7 0 L13 -20', stroke: '#000', 'stroke-width': 13, 'stroke-linecap': 'round' }),
      svg('path', { d: 'M-6 -1 L12 -19', stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }));

    container.append(svg('svg', { viewBox: '0 0 440 340', role: 'img', 'aria-label': 'Gamelan gong and kettles played to the beat' },
      svg('defs', {},
        gradient('gam-wood', 'across', [0, '#101010'], [0.35, '#4a4a4a'], [1, '#0a0a0a']),
        gradient('gam-rack', 'down', [0, '#4c4c4c'], [0.2, '#202020'], [1, '#050505']),
        gradient('gam-kettle', 'across', [0, '#5c5c5c'], [0.3, '#f4f4f4'], [0.65, '#a5a5a5'], [1, '#3c3c3c']),
        ...[['gam-gong', '#f2f2f2', '#9b9b9b', '#4a4a4a'], ['gam-inner', '#ffffff', '#bdbdbd', '#6e6e6e'], ['gam-boss', '#ffffff', '#d2d2d2', '#5a5a5a']]
          .map(([id, ...colours]) => svg('radialGradient', { id, cx: 0.38, cy: 0.32, r: 0.75 },
            ...colours.map((colour, i) => svg('stop', { offset: i / 2, 'stop-color': colour }))))),
      svg('ellipse', { cx: 220, cy: 327, rx: 196, ry: 8, fill: '#000', opacity: 0.16 }),
      // Frame
      ...both(() => svg('g', {},
        svg('rect', { x: 104, y: 38, width: 15, height: 262, fill: 'url(#gam-wood)', ...line }))),
      svg('path', { d: 'M62 18 C76 38 92 32 108 32 H332 C348 32 364 38 378 18 C382 44 362 52 340 50 H100 C78 52 58 44 62 18 Z', fill: 'url(#gam-rack)', ...line }),
      svg('path', { d: 'M196 32 Q220 4 244 32 Z', fill: 'url(#gam-rack)', ...line }),
      this.#gong,
      // Kettles in their rack
      ...KETTLES.map((x) => svg('g', { transform: `translate(${x} 262)` },
        svg('path', { d: 'M-27 22 L-25 -2 Q-24 -13 -10 -14 Q-9 -23 0 -23 Q9 -23 10 -14 Q24 -13 25 -2 L27 22 Z', fill: 'url(#gam-kettle)', ...line }),
        svg('path', { d: 'M-10 -14 Q0 -10 10 -14', fill: 'none', stroke: '#000', 'stroke-width': 1.5 }))),
      svg('rect', { x: 50, y: 276, width: 340, height: 34, rx: 4, fill: 'url(#gam-rack)', ...line }),
      ...both(() => svg('rect', { x: 66, y: 310, width: 26, height: 15, fill: '#0a0a0a' })),
      this.#beater, this.#stick));
  }

  /** How far a stick is lifted: 0 as it strikes, 1 when well clear. */
  static #lift(moment, kind) {
    if (!moment) return 1;
    const { progress, accent, nextAccent } = moment;
    const ease = (t) => Math.sin((Math.min(1, t) * Math.PI) / 2);
    const since = accent === kind ? ease(progress / 0.35) : 1;
    const until = nextAccent === kind ? ease((1 - progress) / 0.25) : 1;
    return Math.min(since, until);
  }

  show(moment) {
    const lift = Gamelan.#lift(moment, 'accent');
    this.#beater.setAttribute('transform', `translate(${220 + 62 * lift} ${142 + 26 * lift}) rotate(${16 * lift})`);
    const sway = moment?.accent === 'accent' ? 3 * Math.sin(3 * Math.PI * moment.progress) * (1 - moment.progress) : 0;
    this.#gong.setAttribute('transform', `rotate(${sway.toFixed(2)} 220 44)`);

    // The other stick moves along the kettles, one for each beat
    const at = (count) => KETTLES[count % KETTLES.length];
    const travel = moment ? (1 - Math.cos(Math.PI * moment.progress)) / 2 : 0;
    const x = moment ? at(moment.count) + (at(moment.count + 1) - at(moment.count)) * travel : KETTLES[0];
    this.#stick.setAttribute('transform', `translate(${x} ${234 - 30 * Gamelan.#lift(moment, 'normal')})`);
  }
}
