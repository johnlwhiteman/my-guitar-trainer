// A horizontal fretboard, for use anywhere in the app. The nut is on the left
// and the lowest string at the bottom, as in tablature, unless turned around.

import { fullNoteName, noteName } from './notes.js';
import { gradient, svg } from './svg.js';
import { drawWood } from './wood.js';

// Each skin's id is also that of its board in wood.js.
//   marks   colour of note markers, which should contrast with the board
//   dots    pearl or onyx
//   flat    for one drawn like a diagram, with nothing shaded, instead of metal and wood: { board, fret, wide, dot }, its colours,
//           how wide a fret is, and hollow, whether wound strings are
export const SKINS = [
  { id: 'black-and-white', name: 'Black and white', marks: 'black', flat: { board: '#ffffff', fret: '#000000', wide: 3, dot: null } },
  { id: 'ebony', name: 'Ebony', marks: 'white', dots: 'pearl' },
  { id: 'maple', name: 'Maple', marks: 'black', dots: 'onyx' },
  { id: 'pau-ferro', name: 'Pau ferro', marks: 'white', dots: 'pearl' },
  { id: 'roasted-maple', name: 'Roasted maple', marks: 'white', dots: 'onyx' },
  { id: 'rosewood', name: 'Rosewood', marks: 'white', dots: 'pearl' },
  { id: 'walnut', name: 'Walnut', marks: 'white', dots: 'pearl' },
  { id: 'white', name: 'White', marks: 'black', flat: { board: '#ffffff', fret: '#808080', wide: 6, dot: null } },
  { id: 'yellow', name: 'Yellow', marks: 'black', flat: { board: '#ffff99', fret: '#808080', wide: 6, dot: '#bdbdbd', hollow: true } },
];

/** The skin with an id, or maple if there is none. */
export const findSkin = (id) => SKINS.find((s) => s.id === id) ?? SKINS.find((s) => s.id === 'maple');

const LENGTH = 1000; // Drawing units from the nut to the right-hand edge
const NUT = 9;

let count = 0;

export class Fretboard {
  #container;
  #fretLimit;
  #onPlay;
  #id = `fretboard-${++count}`; // Keeps gradient names apart between fretboards
  #instrument = null;
  #skin = null;
  #reversed = false;
  #flipped = false;
  #rows = []; // These two are in string order, whichever way up they are drawn
  #strings = [];
  #marksLayer = null;
  #playedLayer = null;
  #lit = null; // The string that is highlighted
  #marked = [];
  #played = null;
  #enabled = true;
  #wood = null; // The last wood drawn, kept because drawing it is slow

  /**
   * frets shows only that many, rather than all the instrument has.
   * onPlay({ string, fret }), if given, is called when a position is clicked
   * or reached with the keyboard. string 0 is string 1. Frets count from the
   * nut, so an open string is fret 0, or the capo's fret if there is one.
   */
  constructor(container, { frets = Infinity, onPlay = null } = {}) {
    this.#container = container;
    this.#fretLimit = frets;
    this.#onPlay = onPlay;
    container.classList.add('fretboard');
  }

  /**
   * Draws a tuned instrument. Does nothing if it already looks like this.
   * reversed puts the lowest string at the top, and flipped puts the nut on the
   * right. frets shows another number of them than before.
   */
  show(instrument, skin, { reversed = false, flipped = false, frets = this.#fretLimit } = {}) {
    const known = findSkin(skin);
    if (instrument.key === this.#instrument?.key && known === this.#skin
      && reversed === this.#reversed && flipped === this.#flipped && frets === this.#fretLimit) return;
    this.#fretLimit = frets;
    this.#instrument = instrument;
    this.#skin = known;
    this.#reversed = reversed;
    this.#flipped = flipped;
    this.#container.classList.toggle('flipped', flipped);
    this.#container.dataset.marks = known.marks;
    this.#container.dataset.board = known.id;
    this.#draw();
    this.mark(this.#marked);
    this.sound(this.#played);
    this.light(this.#lit);
  }

  /** Marks a list of { string, fret }, and root and name if they matter. Open strings are marked beside the nut. */
  mark(places) {
    this.#marked = places;
    this.#rows.forEach((row, i) => {
      const open = places.find((p) => p.string === i && p.fret === this.#instrument.capo);
      row.classList.toggle('marked', Boolean(open));
      row.classList.toggle('root', Boolean(open?.root));
      row.querySelector('.name').textContent = open?.name ?? noteName(this.#instrument.strings[i].midi + this.#instrument.capo, this.#instrument.flats);
    });
    this.#marksLayer.replaceChildren(...this.#drawMarks(places));
  }

  /** Shows the place, a { string, fret }, that is sounding, or nothing for null. ringing has other strings that are. */
  sound(place, ringing = []) {
    this.#played = place;
    if (!this.#playedLayer) return; // Nothing has been drawn yet
    this.#rows.forEach((row, i) => {
      row.classList.toggle('played', place?.string === i && place.fret === this.#instrument.capo);
    });
    this.#strings.forEach((string, i) => string.classList.toggle('sounding', place?.string === i || ringing.includes(i)));
    this.#playedLayer.replaceChildren(...this.#drawMarks(place ? [place] : []));
  }

  /** Highlights a string and its name, or none for null. */
  light(string) {
    this.#lit = string;
    this.#rows.forEach((row, i) => row.classList.toggle('lit', i === string));
    this.#strings.forEach((one, i) => one.classList.toggle('lit', i === string));
  }

  /** Whether positions can be played. Marks are shown either way. */
  set enabled(enabled) {
    this.#enabled = enabled;
    if (this.#onPlay) for (const row of this.#rows) row.disabled = !enabled;
  }

  get #frets() {
    return Math.min(this.#fretLimit, this.#instrument.frets);
  }

  get #height() {
    return this.#instrument.strings.length * this.#instrument.spacing;
  }

  #stringY(index) {
    const row = this.#reversed ? this.#instrument.strings.length - 1 - index : index;
    return (row + 0.5) * this.#instrument.spacing;
  }

  /** Frets get closer together up the neck, as on a real instrument. */
  #fretX(fret) {
    const fraction = (n) => 1 - 2 ** (-n / 12);
    return NUT + ((LENGTH - NUT) * fraction(fret)) / fraction(this.#frets + 0.4);
  }

  /** The middle of the space where a finger goes. */
  #fingerX(fret) {
    return (this.#fretX(fret - 1) + this.#fretX(fret)) / 2;
  }

  /** Where something this far from the nut's end, and this wide, is drawn. */
  #place(x, width = 0) {
    return this.#flipped ? LENGTH - x - width : x;
  }

  /** The fret whose space holds a position on the screen. None is below a capo. */
  #fretAt(clientX) {
    const neck = this.#container.querySelector('.neck').getBoundingClientRect();
    const x = this.#place(((clientX - neck.left) / neck.width) * LENGTH);
    const { capo } = this.#instrument;
    if (x <= NUT) return capo;
    for (let fret = Math.max(1, capo); fret < this.#frets; fret++) if (x <= this.#fretX(fret)) return fret;
    return this.#frets;
  }

  #draw() {
    const height = this.#height;
    const { strings, flats, spacing, capo } = this.#instrument;

    const neck = document.createElement('div');
    neck.className = 'neck';
    neck.style.aspectRatio = `${LENGTH} / ${height}`;
    const { flat } = this.#skin;
    if (flat) neck.style.background = flat.board;
    else neck.append(this.#woodCanvas());

    this.#marksLayer = svg('g', {});
    this.#playedLayer = svg('g', { class: 'played' });
    this.#strings = strings.map((s, i) => this.#drawString(s, i));
    neck.append(
      svg(
        'svg',
        { viewBox: `0 0 ${LENGTH} ${height}`, 'aria-hidden': 'true' },
        this.#gradients(),
        ...this.#drawDots(),
        ...this.#drawFrets(),
        svg('rect', { x: this.#place(0, NUT), y: 0, width: NUT, height, fill: flat ? '#000' : this.#paint('nut') }),
        ...this.#strings,
        ...(capo > 0 && capo <= this.#frets ? [this.#drawCapo()] : []),
        this.#marksLayer,
        this.#playedLayer,
      ),
    );

    // One row per string, lying over the neck, with its name beside the nut
    this.#rows = strings.map(({ midi, gauge }, i) => {
      const open = midi + capo;
      const row = document.createElement(this.#onPlay ? 'button' : 'div');
      row.className = 'row';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = noteName(open, flats);
      const lead = document.createElement('span'); // The string between nut and name
      lead.className = 'lead';
      lead.style.height = `${(gauge / spacing) * 100}%`;
      row.append(lead, name);
      if (this.#onPlay) {
        row.type = 'button';
        row.disabled = !this.#enabled;
        row.setAttribute('aria-label', `String ${i + 1}, ${fullNoteName(open, flats)}`);
        this.#listen(row, i);
      }
      return row;
    });
    const rows = document.createElement('div');
    rows.className = 'rows';
    rows.style.setProperty('--row', spacing / LENGTH);
    rows.append(...(this.#reversed ? [...this.#rows].reverse() : this.#rows));

    const numbers = document.createElement('div');
    numbers.className = 'numbers';
    numbers.setAttribute('aria-hidden', 'true');
    for (const [fret] of this.#dots()) {
      const number = document.createElement('span');
      number.textContent = fret;
      number.style.left = `${(this.#place(this.#fingerX(fret)) / LENGTH) * 100}%`;
      numbers.append(number);
    }
    this.#container.replaceChildren(neck, rows, numbers);
  }

  #listen(row, string) {
    // Pressing, rather than releasing, feels like touching a string
    row.addEventListener('pointerdown', (event) => {
      // A disabled button still gets this event
      if (event.button === 0 && this.#enabled) this.#onPlay({ string, fret: this.#fretAt(event.clientX) });
    });
    row.addEventListener('click', (event) => {
      if (event.detail === 0) this.#onPlay({ string, fret: this.#instrument.capo }); // The Enter key
    });
    row.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const up = this.#flipped ? -step : step; // Towards higher frets
      const now = this.#played?.string === string ? this.#played : null;
      const { capo } = this.#instrument;
      const fret = now ? Math.max(capo, Math.min(this.#frets, now.fret + up)) : capo;
      if (fret !== now?.fret) this.#onPlay({ string, fret });
    });
  }

  #drawMarks(places) {
    const { strings, flats, capo } = this.#instrument;
    return places
      .filter(({ fret }) => fret > capo && fret <= this.#frets)
      .map(({ string, fret, root, name }) => {
        const x = this.#place(this.#fingerX(fret));
        const y = this.#stringY(string);
        const r = Math.min(14, (this.#fretX(fret) - this.#fretX(fret - 1)) / 2 - 1);
        const label = svg('text', { x, y, 'font-size': r * 1.1, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
        label.textContent = name ?? noteName(strings[string].midi + fret, flats);
        return svg('g', { class: root ? 'mark root' : 'mark' }, svg('circle', { cx: x, cy: y, r }), label);
      });
  }

  #woodCanvas() {
    const key = `${this.#skin.id} ${this.#height}`;
    if (this.#wood?.key !== key) {
      const canvas = document.createElement('canvas');
      canvas.width = 1500;
      canvas.height = Math.round(1.5 * this.#height);
      drawWood(canvas, this.#skin.id);
      this.#wood = { key, canvas };
    }
    return this.#wood.canvas;
  }

  /** Marked frets in view, as [fret, how many dots]. */
  #dots() {
    return Object.entries(this.#instrument.dots)
      .map(([fret, dots]) => [Number(fret), dots])
      .filter(([fret]) => fret <= this.#frets);
  }

  /** The fill for a material, by its name in #gradients(). */
  #paint(material) {
    return `url(#${this.#id}-${material})`;
  }

  #gradients() {
    // Each runs from the lit side to the shaded side
    const make = (name, ...rest) => gradient(`${this.#id}-${name}`, ...rest);
    return svg('defs', {},
      make('fret', 'across', [0, '#7d7b76'], [0.35, '#f6f4ee'], [0.6, '#c9c6be'], [1, '#55534f']),
      make('nut', 'across', [0, '#cfc6ae'], [0.4, '#f7f1de'], [1, '#b5ab91']),
      make('capo', 'across', [0, '#2b2b2d'], [0.3, '#77787b'], [0.55, '#3a3a3d'], [1, '#131314']),
      make('steel', 'down', [0, '#8f9193'], [0.3, '#fafbfb'], [0.65, '#b4b6b8'], [1, '#4d4f51']),
      make('wound', 'down', [0, '#7a7266'], [0.3, '#ece4d4'], [0.65, '#a89f8f'], [1, '#443e35']),
      make('nylon', 'down', [0, '#c9c4b8'], [0.35, '#ffffff'], [1, '#9a9488']),
      make('pearl', 'across', [0, '#ffffff'], [0.45, '#d9dcd6'], [0.6, '#f3efe6'], [1, '#bfc4c2']),
      make('onyx', 'down', [0, '#000000'], [0.6, '#1c1c1c'], [1, '#4a4a4a']),
      svg('pattern', { id: `${this.#id}-winding`, width: 2.4, height: 20, patternUnits: 'userSpaceOnUse', patternTransform: 'skewX(-12)' },
        svg('rect', { width: 0.9, height: 20, fill: '#000', 'fill-opacity': 0.42 })),
    );
  }

  #drawDots() {
    const middle = this.#height / 2;
    const { strings, spacing } = this.#instrument;
    const fill = this.#skin.flat ? this.#skin.flat.dot : this.#paint(this.#skin.dots);
    // Double dots sit between strings, a string's width either side of the middle
    const away = spacing * (strings.length % 2 ? 1.5 : 1);
    if (!fill) return [];
    return this.#dots().flatMap(([fret, dots]) =>
      (dots === 2 ? [-away, away] : [0]).map((offset) =>
        svg('circle', { cx: this.#place(this.#fingerX(fret)), cy: middle + offset, r: 7, fill })));
  }

  #drawFrets() {
    const height = this.#height;
    const { flat } = this.#skin;
    return Array.from({ length: this.#frets }, (_, i) => {
      const x = this.#place(this.#fretX(i + 1));
      if (flat) return svg('rect', { x: x - flat.wide / 2, y: 0, width: flat.wide, height, fill: flat.fret });
      return svg('g', {},
        svg('rect', { x: x + 1, y: 0, width: 4, height, fill: '#000', 'fill-opacity': 0.28 }),
        svg('rect', { x: x - 2.5, y: 0, width: 5, height, fill: this.#paint('fret') }));
    });
  }

  /** A bar across all the strings, just behind its fret. */
  #drawCapo() {
    const { capo } = this.#instrument;
    const width = Math.min(20, this.#fretX(capo) - this.#fretX(capo - 1) - 8);
    const x = this.#place(this.#fretX(capo) - width - 5, width);
    const bar = (attributes) => svg('rect', { x, y: 2, width, height: this.#height - 4, rx: width / 2, ...attributes });
    return svg('g', {},
      bar({ x: x + 4, fill: '#000', 'fill-opacity': 0.4 }), // Shadow on the wood
      bar({ fill: this.#paint('capo'), stroke: '#000', 'stroke-width': 1 }));
  }

  #drawString({ gauge, wound }, index) {
    const y = this.#stringY(index) - gauge / 2;
    const bar = (attributes) => svg('rect', { x: 0, width: LENGTH, y, height: gauge, ...attributes });
    const glow = svg('rect', { class: 'glow', x: 0, width: LENGTH, y: y + gauge / 2 - 9, height: 18 });
    const { flat } = this.#skin;
    if (flat) {
      const size = Math.max(1.4, gauge * 0.9);
      const line = { y: y + (gauge - size) / 2, height: size };
      return svg('g', {}, glow, bar(wound && flat.hollow ? { ...line, x: -2, width: LENGTH + 4, fill: '#fff', stroke: '#000', 'stroke-width': 1.2 } : { ...line, fill: '#000' }));
    }
    const material = wound ? 'wound' : this.#instrument.material === 'nylon' ? 'nylon' : 'steel';
    const string = svg('g', {},
      glow,
      bar({ y: y + gauge * 0.5 + 3, fill: '#000', 'fill-opacity': 0.35 }), // Shadow on the wood
      bar({ fill: this.#paint(material) }));
    if (wound) string.append(bar({ fill: `url(#${this.#id}-winding)` }));
    return string;
  }
}
