import { svg } from './svg.js';

const DEGREES = Math.PI / 180;
const LINE = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const EDGE = '#6b3f04';
const RED = '#c8201c';
const SHOULDER = { x: 286, y: 204 };

// 千万両, "ten million ryo", as brush strokes
const WRITING = [
  'M12 -52 Q-2 -45 -20 -43', 'M-27 -33 Q0 -37 27 -34', 'M1 -46 Q3 -30 -4 -20',
  'M-27 -14 Q0 -18 27 -15', 'M-3 -14 Q-6 4 -24 13', 'M-4 -4 Q12 -7 18 -4 Q18 8 8 14 L3 10',
  'M-26 22 Q0 18 26 21', 'M-20 31 Q-20 42 -17 50', 'M-20 31 Q4 27 20 30 Q22 44 12 53', 'M0 21 V45', 'M-9 37 Q-9 42 -8 46 Q2 47 10 44 V36',
];

const stops = (...list) => list.map(([offset, colour]) => svg('stop', { offset, 'stop-color': colour }));

/** Polished gold: bright where the light falls, dark towards the edge, and a glow back at the rim. */
export const gold = (id, cx, cy, r) => svg('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r },
  ...stops([0, '#fff6c4'], [0.14, '#ffdf6b'], [0.4, '#efb321'], [0.66, '#c47d0c'], [0.86, '#8a4d05'], [0.95, '#c98a1c'], [1, '#e8b63c']));

/** An acoustic guitar with its neck to the left, and the paw that holds that. */
const drawGuitar = (paint, line) => {
  const bouts = (grow, fill) => [[-16, 31, 35], [36, 45, 48]].map(([cx, rx, ry]) => svg('ellipse', { cx, rx: rx + grow, ry: ry + grow, fill }));
  return [
    svg('g', { transform: 'translate(246 266) rotate(15)' },
      ...bouts(4, '#2c0d04'), ...bouts(0, '#7d2410'), ...bouts(-7, '#c9552b'),
      svg('circle', { cx: 2, r: 15, fill: '#f3d9a4' }), svg('circle', { cx: 2, r: 12, fill: '#1c0a04' }),
      svg('path', { d: 'M-12 -8 H-152 L-184 -12 V12 L-152 8 H-12 Z', fill: '#3b1d0e', stroke: '#1c0a04', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
      svg('path', { d: 'M-34 -7V7M-56 -7V7M-80 -7V7M-106 -7V7M-134 -7V7', stroke: '#e8dcc0', 'stroke-width': 2 }),
      svg('rect', { x: 44, y: -16, width: 9, height: 32, rx: 2, fill: '#2c0d04' }),
      svg('path', { d: 'M-160 -4H48M-160 0H48M-160 4H48', stroke: '#fff6dc', 'stroke-width': 1.2 })),
    svg('path', { d: 'M118 222 C124 208 146 208 152 222 C156 236 150 250 136 251 C120 251 113 238 118 222 Z', ...line, fill: paint('hand') }),
    ...['M126 249 V238', 'M136 251 V239', 'M146 248 V238'].map((d) => svg('path', { ...LINE, d, stroke: RED, 'stroke-width': 3 })),
  ];
};

let count = 0;

/** A golden maneki-neko that beckons once per beat, its paw lowest on the beat. */
export class LuckyCat {
  static sound = 'bamboo';
  #arm;
  #paw;
  #guitar;

  /** guitar gives it one to strum, in place of its coin. It is held for the right hand unless leftHanded. */
  constructor(container, { guitar = false, leftHanded = false } = {}) {
    this.#guitar = guitar;
    const id = `cat-${++count}`; // Keeps the gradients of two cats apart
    const paint = (part) => `url(#${id}-${part})`;
    const line = { ...LINE, stroke: EDGE, 'stroke-width': 2 };
    const mirrored = (...children) => svg('g', { transform: 'translate(444 0) scale(-1 1)' }, ...children);
    const both = (make) => [make(), mirrored(make())];
    const shine = (d, width, opacity = 0.75) => svg('path', { ...LINE, d, stroke: '#fffbe6', 'stroke-width': width, opacity });
    const shade = (d, width, opacity = 0.4) => svg('path', { ...LINE, d, stroke: '#7a4204', 'stroke-width': width, opacity });
    const claws = (d) => svg('path', { ...LINE, d, stroke: RED, 'stroke-width': 3 });

    // Layers of one arm, from its edge to the light along it
    this.#arm = [[EDGE, 43], ['#a5650a', 39], ['#d9981a', 31], ['#f6c945', 19], ['#fff3b8', 6]]
      .map(([stroke, width]) => svg('path', { ...LINE, stroke, 'stroke-width': width }));
    this.#paw = svg('g', {},
      svg('path', { d: 'M-24 4 C-27 -14 -17 -25 0 -25 C17 -25 27 -14 24 4 C22 18 12 23 0 23 C-12 23 -22 18 -24 4 Z', ...line, fill: paint('paw') }),
      shine('M-14 -11 Q-9 -18 -1 -18', 4),
      claws('M-12 -22 Q-14 -15 -12 -8 M0 -24 V-9 M12 -22 Q14 -15 12 -8'));

    const coin = [
      svg('g', { transform: 'translate(223 262) rotate(-9)' },
        svg('ellipse', { rx: 47, ry: 65, fill: paint('coin'), stroke: EDGE, 'stroke-width': 2 }),
        svg('ellipse', { rx: 41.5, ry: 59.5, fill: 'none', stroke: '#8a4d05', 'stroke-width': 1.5 }),
        svg('ellipse', { rx: 43.5, ry: 61.5, fill: 'none', stroke: '#fff0a8', 'stroke-width': 1.2 }),
        svg('g', { ...LINE, stroke: '#0d0903', 'stroke-width': 6.5 }, ...WRITING.map((d) => svg('path', { d })))),

      // The still paw, over its edge
      svg('path', { d: 'M168 196 C182 190 200 198 206 210 C210 220 204 230 194 231 C180 232 164 226 161 214 C160 205 162 199 168 196 Z', ...line, fill: paint('hand') }),
      claws('M203 209 Q196 209 191 206 M205 218 Q197 218 191 215 M200 227 Q193 226 188 223'),
    ];
    const picture = svg('svg', { viewBox: '0 0 440 340', role: 'img', 'aria-label': guitar ? 'Lucky cat playing a guitar' : 'Lucky cat waving to the beat' },
      svg('defs', {},
        gold(`${id}-head`, 190, 72, 106),
        gold(`${id}-body`, 176, 196, 172),
        gold(`${id}-paw`, -7, -9, 36),
        gold(`${id}-hand`, 176, 204, 36),
        gold(`${id}-foot`, 158, 300, 44),
        svg('linearGradient', { id: `${id}-ear`, x1: 0, y1: 0, x2: 1, y2: 1 }, ...stops([0, '#ffe98f'], [0.5, '#e0a01c'], [1, '#8a4d05'])),
        svg('linearGradient', { id: `${id}-ear-inside`, x1: 0, y1: 0, x2: 0, y2: 1 }, ...stops([0, '#e2352c'], [1, '#97110f'])),
        svg('linearGradient', { id: `${id}-coin`, x1: 0, y1: 0, x2: 1, y2: 1 },
          ...stops([0, '#ffeb9a'], [0.35, '#f0ba2f'], [0.6, '#d2921a'], [0.8, '#f6cf58'], [1, '#b8770e'])),
        svg('linearGradient', { id: `${id}-collar`, x1: 0, y1: 0, x2: 0, y2: 1 }, ...stops([0, '#ee4a3c'], [0.5, '#cf231d'], [1, '#8f0f0d'])),
        svg('linearGradient', { id: `${id}-bib`, x1: 0, y1: 0, x2: 0, y2: 1 }, ...stops([0, '#0f7a45'], [0.5, '#1fa565'], [1, '#0c6a3a'])),
        svg('radialGradient', { id: `${id}-bell`, cx: 0.35, cy: 0.3, r: 0.75 }, ...stops([0, '#ffffff'], [0.5, '#c9ccd0'], [1, '#5e6266']))),
      svg('ellipse', { cx: 224, cy: 327, rx: 112, ry: 8, fill: '#000', opacity: 0.2 }),

      // Body
      svg('path', { d: 'M176 146 C150 160 137 180 138 204 C139 222 143 234 141 250 C133 272 132 300 144 324 Q222 334 300 324 C313 298 311 268 300 246 C304 224 305 200 296 182 C290 166 280 154 268 146 Z', ...line, fill: paint('body') }),
      shade('M292 196 Q298 222 290 250 Q304 278 296 312', 9, 0.3),
      shine('M284 214 Q289 232 283 248', 4, 0.6),
      shine('M289 266 Q296 284 291 298', 5, 0.6),
      shade('M146 254 Q139 280 148 304', 6, 0.3),
      shine('M153 262 Q148 276 152 288', 4, 0.6),

      // Ears, behind the head
      ...both(() => svg('g', {},
        svg('path', { d: 'M158 82 C156 50 160 24 170 11 Q174 6 180 10 C194 19 208 33 215 48 Z', ...line, fill: paint('ear') }),
        svg('path', { d: 'M164 70 C163 48 166 29 174 17 C187 25 198 37 205 49 Q180 54 164 70 Z', fill: paint('ear-inside') }))),

      // The still arm, its shoulder under the bib
      ...[[EDGE, 37], ['#a5650a', 33.5], ['#d9981a', 26], ['#f6c945', 15], ['#fff3b8', 4]]
        .map(([stroke, width]) => svg('path', { ...LINE, d: guitar ? 'M176 168 Q112 206 134 232' : 'M180 166 Q142 190 178 212', stroke, 'stroke-width': width })),

      // Bib and collar
      svg('path', { d: 'M162 154 C172 182 196 204 224 211 C250 204 272 182 282 154 Z', fill: paint('bib'), stroke: '#074a27', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
      svg('path', { ...LINE, d: 'M190 176 Q200 188 212 194', stroke: '#8be0b0', 'stroke-width': 3, opacity: 0.6 }),
      svg('path', { d: 'M164 141 Q222 150 280 141 Q284 151 280 160 Q222 170 164 160 Q160 151 164 141 Z', fill: paint('collar'), stroke: '#6d0a08', 'stroke-width': 1.5 }),
      ...[[174, 152], [189, 154], [205, 155.5], [239, 155.5], [255, 154], [270, 152]].map(([cx, cy]) => svg('circle', { cx, cy, r: 2.6, fill: '#f8cf4e' })),

      // Head
      svg('path', { d: 'M222 40 C262 40 289 62 289 97 C289 130 262 147 222 147 C182 147 155 130 155 97 C155 62 182 40 222 40 Z', ...line, fill: paint('head') }),
      shine('M176 62 Q190 50 208 48', 6),
      shine('M264 58 Q276 68 280 82', 3.5, 0.6),
      shade('M178 134 Q222 148 266 134', 5, 0.25),

      // Face
      ...both(() => svg('g', {},
        svg('path', { d: 'M175 85 Q188 71 203 85 Q190 95 175 85 Z', fill: '#fff8dc', stroke: '#1a0f02', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
        svg('circle', { cx: 190, cy: 83.5, r: 7, fill: '#120a02' }),
        svg('circle', { cx: 187.5, cy: 81, r: 2, fill: '#fff' }),
        svg('path', { ...LINE, d: 'M177 80 l-6 -6 M182 76 l-4 -8 M189 74 l-1 -9 M196 76 l3 -8', stroke: '#1a0f02', 'stroke-width': 1.8 }),
        svg('path', { ...LINE, d: 'M184 104 Q172 99 160 100 M183 110 Q171 109 160 113 M185 116 Q175 118 166 125', stroke: '#1a0f02', 'stroke-width': 1.8 }))),
      svg('path', { d: 'M214 100 Q222 97 230 100 Q229 107 222 110 Q215 107 214 100 Z', fill: RED }),
      svg('path', { d: 'M204 116 Q213 120 222 114 Q231 120 240 116 Q234 129 222 129 Q210 129 204 116 Z', fill: RED }),
      svg('path', { ...LINE, d: 'M222 109 V114 M202 114 Q212 121 222 114 Q232 121 242 114', stroke: '#1a0f02', 'stroke-width': 1.8 }),

      // Bell
      svg('circle', { cx: 222, cy: 170, r: 11, fill: paint('bell'), stroke: '#44474a', 'stroke-width': 1.5 }),
      svg('path', { ...LINE, d: 'M212 171 Q222 175 232 171 M222 174 V179', stroke: '#44474a', 'stroke-width': 1.5 }),

      // Feet
      ...both(() => svg('g', {},
        svg('path', { d: 'M140 322 C136 306 148 296 164 296 C182 296 193 306 191 324 Q166 331 140 322 Z', ...line, fill: paint('foot') }),
        claws('M150 312 V324 M160 313 V326 M170 313 V327'))),

      ...(guitar ? drawGuitar(paint, line) : coin),
      ...this.#arm,
      ...(guitar ? [] : [svg('circle', { cx: 275, cy: 208, r: 23, fill: paint('body') })]), // Blends the shoulder into the body
      this.#paw);
    if (guitar && !leftHanded) { // Turned around, as the arm that moves is its left one
      const all = svg('g', { transform: 'translate(444 0) scale(-1 1)' });
      all.append(...[...picture.children].filter(({ localName }) => localName !== 'defs'));
      picture.append(all);
    }
    container.append(picture);
  }

  show(moment) {
    this.swing(moment ? (1 + Math.cos(2 * Math.PI * moment.progress)) / 2 : 0);
  }

  /** Puts the arm in a place: down is how far it has swung forward, 0 being straight up and 1 all the way down. */
  swing(down) {
    if (this.#guitar) {
      const [x, y] = [288 - 20 * down, 228 + 74 * down]; // Across the strings
      for (const part of this.#arm) part.setAttribute('d', `M276 178 Q${352 - 8 * down} ${206 + 44 * down} ${x} ${y}`);
      this.#paw.setAttribute('transform', `translate(${x} ${y}) rotate(-60) scale(0.95)`);
      return;
    }
    // Seen from the front, an arm swinging towards you looks shorter, and its
    // paw nearer and tipped over
    const angle = (4 + 88 * down) * DEGREES;
    const x = SHOULDER.x + 45 - 14 * Math.sin(angle);
    const y = SHOULDER.y - 126 * Math.cos(angle);
    const elbow = `${SHOULDER.x + 50 - 8 * down} ${SHOULDER.y + 2 - 20 * Math.cos(angle)}`;
    for (const part of this.#arm) part.setAttribute('d', `M${SHOULDER.x} ${SHOULDER.y} Q${elbow} ${x} ${y}`);
    const near = 1 + 0.14 * Math.sin(angle);
    this.#paw.setAttribute('transform', `translate(${x} ${y}) scale(${near} ${near * (1 - 0.18 * down)})`);
  }
}
