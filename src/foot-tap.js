import { gradient, svg } from './svg.js';

const HEEL = { x: 286, y: 312 }; // The foot turns about its heel
const ELBOW = { x: 84, y: 34 };

/** Someone sitting: a slap on the knee for accented beats, a tap of the foot for the rest. */
export class FootTap {
  static sound = 'foot';
  #foot;
  #arm;

  constructor(container) {
    const line = { stroke: '#000', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    this.#foot = svg('g', {},
      svg('path', { d: 'M272 268 H312 Q322 284 352 288 Q392 292 396 310 H272 Z', fill: 'url(#foot-shoe)', ...line }),
      svg('path', { d: 'M270 308 H398 Q400 318 392 318 H276 Q269 318 270 308 Z', fill: '#fff', ...line }),
      svg('path', { d: 'M318 281 l-8 9 M330 285 l-7 9 M342 288 l-6 9', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    this.#arm = svg('g', {},
      svg('path', { d: 'M70 22 L98 12 L226 82 L212 110 L76 58 Z', fill: 'url(#foot-sleeve)', ...line }),
      // The hand, flat, with the thumb below it
      svg('path', { d: 'M222 84 Q240 86 254 98 L304 118 Q312 124 304 129 Q296 131 286 127 L250 122 Q230 118 211 106 Z', fill: '#fff', ...line }),
      svg('path', { d: 'M262 114 L292 122 M264 107 L298 119', fill: 'none', stroke: '#000', 'stroke-width': 1.5 }));
    container.append(svg('svg', { viewBox: '0 0 440 340', role: 'img', 'aria-label': 'Hand slapping a knee and foot tapping to the beat' },
      svg('defs', {},
        gradient('foot-jeans', 'down', [0, '#8a8a8a'], [0.35, '#5a5a5a'], [1, '#2a2a2a']),
        gradient('foot-shin', 'across', [0, '#2f2f2f'], [0.55, '#6e6e6e'], [1, '#3a3a3a']),
        gradient('foot-shoe', 'down', [0, '#4a4a4a'], [0.5, '#161616'], [1, '#000000']),
        gradient('foot-sleeve', 'down', [0, '#ffffff'], [1, '#cfcfcf'])),
      svg('path', { d: 'M20 320 H420', ...line }),
      // The chair
      svg('path', { d: 'M48 206 H214 V220 H48 Z', fill: '#000' }),
      svg('path', { d: 'M62 220 V320 M200 220 V320', stroke: '#000', 'stroke-width': 8 }),
      this.#foot,
      svg('path', { d: 'M264 150 H326 Q330 200 318 276 H268 Q262 220 258 200 Z', fill: 'url(#foot-shin)', ...line }),
      svg('path', { d: 'M40 136 Q160 122 286 130 Q328 134 330 168 Q328 196 292 204 H40 Z', fill: 'url(#foot-jeans)', ...line }),
      svg('path', { d: 'M270 198 Q296 190 304 172', fill: 'none', stroke: '#000', 'stroke-width': 1.5 }),
      this.#arm));
  }

  show(moment) {
    let foot = 0; // Flat on the floor when stopped
    let hand = 1;
    if (moment) {
      const { accent, nextAccent, parts, progress } = moment;
      const reach = Math.min(0.28, 0.5 / parts); // In beats, how long it takes to lift or fall
      const lift = (hits) => Math.min(1, ...hits.map((at) => Math.sin((Math.min(1, Math.abs(progress - at) / reach) * Math.PI) / 2)));
      // Matches the sounds in clicks.js
      const between = accent === 'silent' ? [] : Array.from({ length: parts - 1 }, (_, i) => (i + 1) / parts);
      foot = lift([...(accent === 'normal' ? [0] : []), ...between, ...(nextAccent === 'normal' ? [1] : [])]);
      hand = lift([...(accent === 'accent' ? [0] : []), ...(nextAccent === 'accent' ? [1] : [])]);
    }
    this.#foot.setAttribute('transform', `rotate(${(-15 * foot).toFixed(2)} ${HEEL.x} ${HEEL.y})`);
    this.#arm.setAttribute('transform', `rotate(${(-13 * hand).toFixed(2)} ${ELBOW.x} ${ELBOW.y})`);
  }
}
