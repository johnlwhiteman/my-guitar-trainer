import { gradient, svg } from './svg.js';

/** A drum kit: the bass drum on accented beats, the snare on the rest, and the ride cymbal between them. */
export class DrumKit {
  static sound = 'drums';
  #bass;
  #ride;
  #snareStick;
  #rideStick;

  constructor(container) {
    const line = { stroke: '#000', 'stroke-width': 2.5, 'stroke-linejoin': 'round' };
    const metal = { stroke: '#555', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' };
    // A drum seen slightly from above: x and y are the middle of its head
    const drum = (x, y, width, depth) => svg('g', {},
      svg('path', { d: `M${x - width} ${y} V${y + depth} A${width} ${width * 0.26} 0 0 0 ${x + width} ${y + depth} V${y} Z`, fill: 'url(#kit-shell)', ...line }),
      svg('ellipse', { cx: x, cy: y, rx: width, ry: width * 0.26, fill: 'url(#kit-head)', ...line }),
      ...[-0.6, 0, 0.6].map((at) => svg('path', { d: `M${x + width * at} ${y + width * 0.3} v${depth * 0.75}`, stroke: '#ddd', 'stroke-width': 2.5 })));
    const cymbal = (x, y, width) => svg('g', {},
      svg('ellipse', { cx: x, cy: y, rx: width, ry: width * 0.13, fill: 'url(#kit-cymbal)', stroke: '#000', 'stroke-width': 2 }),
      svg('path', { d: `M${x - 9} ${y - width * 0.08} Q${x} ${y - width * 0.13 - 9} ${x + 9} ${y - width * 0.08} Z`, fill: '#c4c4c4', stroke: '#000', 'stroke-width': 1.5 }));
    // A stick is drawn with its tip at 0, 0
    const stick = () => svg('g', {},
      svg('path', { d: 'M0 0 L78 -52', stroke: '#000', 'stroke-width': 8, 'stroke-linecap': 'round' }),
      svg('path', { d: 'M1 -1 L77 -51', stroke: '#fff', 'stroke-width': 4.5, 'stroke-linecap': 'round' }));

    this.#bass = svg('g', {},
      svg('circle', { cx: 220, cy: 226, r: 88, fill: 'url(#kit-shell)', ...line }),
      svg('circle', { cx: 220, cy: 226, r: 76, fill: 'url(#kit-front)', ...line }));
    this.#ride = cymbal(366, 70, 64);
    this.#snareStick = stick();
    this.#rideStick = stick();

    container.append(svg('svg', { viewBox: '0 0 440 340', role: 'img', 'aria-label': 'Drum kit playing the beat' },
      svg('defs', {},
        gradient('kit-shell', 'across', [0, '#050505'], [0.25, '#5e5e5e'], [0.45, '#1c1c1c'], [1, '#000000']),
        gradient('kit-head', 'down', [0, '#ffffff'], [1, '#d5d5d5']),
        gradient('kit-front', 'down', [0, '#ffffff'], [1, '#cfcfcf']),
        gradient('kit-cymbal', 'across', [0, '#6a6a6a'], [0.35, '#f5f5f5'], [0.6, '#a8a8a8'], [1, '#5a5a5a'])),
      svg('ellipse', { cx: 220, cy: 320, rx: 200, ry: 9, fill: '#000', opacity: 0.16 }),
      // Stands
      svg('path', { d: 'M70 165 V300 M70 290 L44 318 M70 290 L96 318', ...metal }),
      svg('path', { d: 'M104 62 V300 M372 74 V300 M372 290 L396 318', ...metal }),
      svg('path', { d: 'M136 262 V300 M136 296 L114 318 M136 296 L158 318', ...metal }),
      svg('path', { d: 'M314 280 V318 M382 280 V318', ...metal }),
      cymbal(108, 58, 66), this.#ride,
      this.#bass,
      svg('path', { d: 'M152 292 L134 318 M288 292 L306 318', ...metal }),
      drum(172, 104, 44, 40), drum(268, 104, 44, 40),
      drum(348, 206, 50, 76),
      drum(136, 222, 48, 28),
      svg('path', { d: 'M22 164 H118', stroke: '#000', 'stroke-width': 3 }),
      cymbal(70, 158, 48), this.#rideStick, this.#snareStick));
  }

  show(moment) {
    // Matches the sounds in clicks.js
    const now = moment && { accent: 'bass', normal: 'snare' }[moment.accent];
    const next = moment && { accent: 'bass', normal: 'snare' }[moment.nextAccent];
    const ease = (t) => Math.sin((Math.min(1, t) * Math.PI) / 2);

    // How far each stick is lifted: 0 as it strikes, 1 when well clear
    let snare = 1;
    if (now === 'snare') snare = ease(moment.progress / 0.3);
    if (next === 'snare') snare = Math.min(snare, ease((1 - moment.progress) / 0.25));

    // The ride is struck at every part of the beat but the first
    let ride = 1;
    let rang = Infinity; // Beats since it was
    for (let part = 1; now && part < moment.parts; part++) {
      const since = moment.progress - part / moment.parts;
      ride = Math.min(ride, ease(Math.abs(since) * moment.parts * 2));
      if (since >= 0) rang = since;
    }
    this.#snareStick.setAttribute('transform', `translate(${146 + 6 * snare} ${220 - 34 * snare}) rotate(${-14 * snare})`);
    this.#rideStick.setAttribute('transform', `translate(${352 - 4 * ride} ${64 - 20 * ride}) scale(-1 1) rotate(${28 - 12 * ride})`);

    const fading = (since) => Math.max(0, 1 - since * 4); // Over a quarter of a beat
    const push = now === 'bass' ? 1 + 0.035 * fading(moment.progress) : 1;
    this.#bass.setAttribute('transform', `translate(220 226) scale(${push}) translate(-220 -226)`);
    this.#ride.setAttribute('transform', `rotate(${5 * fading(rang)} 366 70)`);
  }
}
