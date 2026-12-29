// Draws a whole tab in lines, with a score under each if wanted, to be looked at and
// clicked on. The tab editor has its own, larger, way of doing it.

import { spelled } from './key.js';
import { score } from './score.js';
import { SPACE, digit, drawScore, keyWidth } from './score-view.js';
import { svg } from './svg.js';
import { FINGERS, HIDDEN, pitchOf, tabInstrument } from './tab.js';
import { beatMarks } from './tab-time.js';

const [CLEF, SIGNATURE, COLUMN, BAR, END] = [36, 24, 28, 12, 14]; // Widths
const ROW = 17; // Between two strings
const TOP = 30; // Room for chords, and for half a number
const ABOVE = 12; // Room over the strings if the score is there
const FOOT = 12;
const GAP = 2; // Over the score. Also in style.css
export const TINY = { wide: 40, high: 44 }; // A small picture of a chord
const BEATS = 12; // How long the lines for beats are
const ROW_OVER = 18; // Room for another row over the strings
const WORDS = '15px Bahnschrift, "DIN Alternate", "Segoe UI", system-ui, sans-serif'; // Also in style.css
const NAMED = 36; // The least that a column is wide with names of notes after its numbers
/** What can be on the strings. */
export const LABELS = { frets: 'Numbers', notes: 'Notes', both: 'Both' };
const SIGNS = { n: '⊓', PM: 'P.M.' }; // Where not as they are kept
const STROKES = { D: '\uE610', U: '\uE612' }; // In the Bravura font

/** How wide some writing is. */
const pen = () => document.createElement('canvas').getContext('2d');
let ruler = null;
export function widthOf(text, font) {
  ruler ??= pen();
  ruler.font = font;
  return ruler.measureText(text).width;
}

/** Returns a function that names a note of a tab, given its cell and string, or gives '' for one that is muted. */
export function namesOn(tab) {
  const { flats } = tabInstrument(tab);
  return (cell, string) => (cell.fret === 'x' ? '' : spelled(pitchOf(tab, cell, string), tab.key, flats));
}

/** The width of every column, wider where the words under it, or small pictures of chords over it, need more room before the next one. */
function widthsOf({ columns }, usual, worded, pictured) {
  const widths = columns.map(({ bar }) => (bar ? BAR : usual));
  if (pictured) spread(columns, widths, ({ chord }) => (chord ? TINY.wide + 4 : 0));
  if (worded) spread(columns, widths, ({ word }) => (word ? widthOf(word, WORDS) + 7 : 0));
  return widths;
}

/** Widens columns so that what begins at some of them has the room that needs(column, i) says, before the next that has any. */
export function spread(columns, widths, needs) {
  const wide = columns.flatMap((column, i) => (needs(column, i) ? [i] : []));
  wide.forEach((from, i) => {
    const under = widths.slice(from, wide[i + 1] ?? columns.length);
    const more = needs(columns[from], from) - under.reduce((a, b) => a + b, 0);
    if (more <= 0) return;
    const notes = under.flatMap((_, k) => (columns[from + k].bar ? [] : [from + k]));
    for (const column of notes) widths[column] += more / notes.length;
  });
}

/**
 * Draws a tab in lines that begin where its own do, or earlier where there is no more room. labelOf(shown, cell)
 * is what to write for a note, shown being its cell with what is to be there as fret, which is all there is by default, and labels one of LABELS. scored is whether there is a score under it, and tabbed whether there is a tab, which
 * there is unless it is false. scoreFirst puts the score over the tab, and level makes the scores of all lines equally high. worded shows the syllables that columns have in word, fingered their fingers, and counted the beats, as lines over them.
 * strokes has lists of { at, sign } by column: strokes of a strum, each so far through it.
 * wayOf(chord) is how to play a chord, for a small picture of that under its name, if they are wanted. column is how wide a
 * column is, and even splits a line that is too long into even parts. Returns the lines, as { from, to, box, picture,
 * x(column), y(string), edges, width }: the columns on each, its element, the picture of the strings in it, and
 * where things are in that.
 */
export function drawTabLines(tab, { width, scored, tabbed = true, worded = false, fingered = false, counted = false, scoreFirst = false, level = false, strokes = null, wayOf = null, column = COLUMN, even = false, labels = 'frets', labelOf = ({ fret }) => fret }) {
  const lead = CLEF + (scored ? keyWidth(tab) : 0) + (tab.signature ? SIGNATURE : 0);
  const music = scored ? score(tab) : null;
  const widths = widthsOf(tab, labels === 'both' ? Math.max(column, NAMED) : column, worded, wayOf);
  const nameOf = labels === 'frets' ? null : namesOn(tab);
  const fits = (from, to, times = 1) => widths.slice(from, to + 1).reduce((sum, wide) => sum + wide, lead + END) * times <= width;
  const lines = [];
  const fill = (from, end) => {
    if (even && !fits(from, end)) {
      const ends = tab.columns.flatMap(({ bar }, i) => (bar && i > from && i < end ? [i] : []));
      const half = ends[Math.ceil((ends.length + 1) / 2) - 1];
      if (half !== undefined) {
        fill(from, half);
        fill(half + 1, end);
        return;
      }
    }
    while (from <= end) {
      let to = from;
      let bar = tab.columns[from].bar ? from : null;
      while (to < end && fits(from, to + 1)) {
        to++;
        if (tab.columns[to].bar) bar = to;
      }
      if (to < end && bar !== null && !fits(from, bar, 2)) to = bar; // Unless that would leave most of the line empty
      lines.push({ from, to });
      from = to + 1;
    }
  };
  tab.starts.forEach((start, i) => fill(start, (tab.starts[i + 1] ?? tab.columns.length) - 1));
  const beats = counted && tab.signature ? beatMarks(tab) : null;
  const rows = { beats: beats ? BEATS : 0, tiny: wayOf && tab.columns.some(({ chord }) => chord) ? TINY.high : 0, strokes: strokes ? ROW_OVER : 0, fingers: fingered && tabbed && tab.columns.some(({ above }) => above?.length) ? ROW_OVER : 0 };
  const draw = (extent) => lines.map((line, i) => drawLine(tab, line, {
    lead, music, labelOf, labels, nameOf, widths, tabbed, scoreFirst, worded, strokes, beats, wayOf, rows, extent, signature: i === 0 ? tab.signature : '', final: i === lines.length - 1,
  }));
  const drawn = draw(null);
  if (!level || !music || lines.length < 2) return drawn;
  // As far up and down as any of the scores goes
  const boxes = drawn.map(({ box }) => box.querySelector('.score').viewBox.baseVal);
  return draw({ highest: Math.min(...boxes.map(({ y }) => y)), lowest: Math.max(...boxes.map(({ y, height }) => y + height)) });
}

/** A small picture of a way to play a chord: only the strings, the frets and where they are pressed. */
export function drawTiny({ frets, first }, left, top) {
  const [across, down] = [5.4, 7.5];
  const from = Math.max(...frets) <= 4 ? 1 : first; // The fret at the top
  const rows = Math.max(4, Math.max(...frets) - from + 1);
  const x = (string) => left + 8 + (frets.length - 1 - string) * across;
  const y = (fret) => top + 7 + (fret - from + 0.5) * down * (4 / rows);
  const [right, foot] = [x(0), top + 7 + 4 * down];
  const parts = [];
  for (let row = 0; row <= rows; row++) parts.push(svg('path', { d: `M${x(frets.length - 1)} ${top + 7 + row * down * (4 / rows)}H${right}`, 'stroke-width': row === 0 && from === 1 ? 2.2 : 0.7 }));
  frets.forEach((fret, string) => {
    parts.push(svg('path', { d: `M${x(string)} ${top + 7}V${foot}`, 'stroke-width': 0.7 }));
    if (fret === null) parts.push(svg('path', { d: `M${x(string) - 1.6} ${top + 1.4}l3.2 3.2m0 -3.2l-3.2 3.2`, 'stroke-width': 0.8 }));
    else if (fret === 0) parts.push(svg('circle', { class: 'hollow', cx: x(string), cy: top + 3, r: 1.7 }));
    else parts.push(svg('circle', { cx: x(string), cy: y(fret), r: 2.3 }));
  });
  if (from > 1) parts.push(svg('text', { class: 'tiny-fret', x: left + 4, y: y(from) }, from));
  return svg('g', { class: 'tiny' }, ...parts);
}

function drawLine(tab, { from, to }, { lead, music, labelOf, labels, nameOf, widths, tabbed, scoreFirst, worded, strokes, beats, wayOf, rows, extent, signature, final }) {
  const columns = tab.columns.slice(from, to + 1);
  const strings = tab.columns.find(({ cells }) => cells).cells.length;
  const edges = [lead];
  for (let column = from; column <= to; column++) edges.push(edges.at(-1) + widths[column]);
  const closed = Boolean(columns.at(-1).bar);
  const width = edges.at(-1) + (closed ? 0 : END);
  // A note stays at the start of a column that is wide for its word
  const middle = (column) => edges[column - from] + (tab.columns[column].bar ? BAR : Math.min(widths[column], COLUMN)) / 2;
  const over = TOP + rows.tiny + rows.strokes + rows.fingers + rows.beats;
  const apart = Boolean(tabbed && music && scoreFirst); // What goes over the notes is then over the score
  const top = apart ? ABOVE : over;
  const y = (string) => top + string * ROW;
  const foot = y(strings - 1);
  const parts = [];
  const heads = apart ? [] : parts;
  if (tabbed) {
    parts.push(...Array.from({ length: strings }, (_, string) => svg('path', { d: `M0 ${y(string) + 0.5}H${width}` })));
    parts.push(svg('path', { d: `M0.5 ${top}V${foot + 1}` }));
    [...'TAB'].forEach((letter, i) => parts.push(svg('text', { class: 'clef', x: 18, y: (top + foot) / 2 + (i - 1) * Math.min(20, (foot - top) / 3) }, letter)));
  }
  if (signature && tabbed) {
    signature.split('/').forEach((number, i) => parts.push(svg('text', {
      class: 'digits', x: lead - SIGNATURE / 2 - 2, y: (top + foot) / 2 + (i ? 16 : -16),
    }, [...number].map(digit).join(''))));
  }
  const bars = [];
  const barAt = (x, last, bar = '|') => {
    if (bar === HIDDEN && !last) return;
    bars.push({ x: last ? x - 3.5 : x, bar: last && bar !== ':|' ? '|]' : bar });
    if (!tabbed) return;
    if (bar === '||') parts.push(svg('path', { d: `M${x - 3} ${top}V${foot + 1}` }));
    if (bar === '|:' || bar === ':|') { // Dots on the side that is played again
      const side = bar === '|:' ? 6 : -9;
      for (const away of [-1, 1]) parts.push(svg('circle', { class: 'repeat', cx: x + side, cy: (top + foot) / 2 + away * ROW, r: 2 }));
    }
    if (last) parts.push(svg('path', { d: `M${x - 4.5} ${top}V${foot + 1}` }), svg('rect', { x: x - 3, y: top, width: 3, height: foot - top + 1 }));
    else parts.push(svg('path', { d: `M${x} ${top}V${foot + 1}` }));
  };
  const sung = [];
  columns.forEach(({ bar, cells, chord, above, word }, i) => {
    const x = middle(from + i);
    if (bar) {
      barAt(i === columns.length - 1 ? width - (final ? 0 : 0.5) : x, final && i === columns.length - 1, bar);
      return;
    }
    if (chord) {
      heads.push(svg('text', { class: 'chord-name', x: x - 5, y: 9 }, chord));
      const way = rows.tiny ? wayOf(chord) : null;
      if (way) heads.push(drawTiny(way, x - 13, 18));
      // Easier to point at than the letters are
      heads.push(svg('rect', { class: 'chord-place', 'data-column': from + i, x: x - 9, y: -4, width: Math.max(way ? TINY.wide : 24, chord.length * 9 + 8), height: way ? 22 + TINY.high : 22 }));
    }
    for (const { at, sign } of strokes?.get(from + i) ?? []) heads.push(svg('text', { class: 'stroked', x: x + at * widths[from + i], y: 35 + rows.tiny }, STROKES[sign]));
    for (const { beat, at } of beats?.[from + i] ?? []) heads.push(svg('path', { class: beat === 1 ? 'beat first' : 'beat', d: `M${x + at * widths[from + i]} ${over - 9 - BEATS}v${BEATS}` }));
    if (rows.fingers && above.length) heads.push(svg('text', { class: 'plucked', x, y: over - 17 - rows.beats }, above.every((sign) => FINGERS.includes(sign)) ? above.join('') : above.map((sign) => SIGNS[sign] ?? sign).join(' ')));
    if (worded && word) sung.push(svg('text', { class: 'sung', x: x - 5, y: 13 }, word));
    if (tabbed) {
      cells.forEach((cell, string) => {
        if (!cell) return;
        const name = nameOf?.(cell, string) ?? '';
        const label = String(labelOf(labels === 'notes' && name ? { ...cell, fret: name } : cell, cell));
        const room = label.length * 8 + 5;
        const after = labels === 'both' ? name : '';
        parts.push(svg('rect', { class: 'gap', x: x - room / 2, y: y(string) - 7, width: room + after.length * 7, height: 14 }), svg('text', { x, y: y(string) + 1 }, label));
        if (after) parts.push(svg('text', { class: 'named', x: x + room / 2 - 1, y: y(string) + 2 }, after));
      });
    }
  });
  if (!closed) barAt(width - (final ? 0 : 0.5), final);
  const high = tabbed ? foot + FOOT : 20 + rows.tiny + rows.strokes + rows.beats;
  const picture = svg('svg', { class: 'chord-tab', width, height: high, viewBox: `0 0 ${width} ${high}`, 'aria-hidden': 'true' }, ...parts);
  const box = Object.assign(document.createElement('div'), { className: 'picture-line' });
  if (!apart) box.append(picture);
  if (music) {
    const staff = drawScore(tab, music, { from, to }, { x: middle, edge: (column) => edges[column - from], bars, width, signature, extent });
    if (apart) box.append(svg('svg', { class: 'chord-tab', width, height: over - 8, viewBox: `0 0 ${width} ${over - 8}`, 'aria-hidden': 'true' }, ...heads), staff, picture);
    else box.append(staff);
    if (tabbed) {
      const { y: highest, height } = staff.viewBox.baseVal;
      const staffTop = apart ? -GAP - height - highest : high + GAP - highest;
      picture.append(...joinStaves(apart ? [staffTop, staffTop + 4 * SPACE, top, foot] : [top, foot, staffTop, staffTop + 4 * SPACE], bars, width));
    }
  }
  if (sung.length) box.append(svg('svg', { class: 'chord-tab words', width, height: 20, viewBox: `0 0 ${width} 20` }, ...sung));
  return { from, to, box, picture, x: middle, y, width, edges };
}

/** Joins two staves, from the top and bottom of each: every barline goes on from one to the other, and a bracket is on the left. */
function joinStaves([top, from, to, bottom], bars, width) {
  const line = (x, wide = 1) => svg('rect', { class: 'joined', x, y: from, width: wide, height: to - from });
  const between = bars.flatMap(({ x, bar }) => {
    if (bar === '|]') return [line(x - 1), line(width - 3, 3)];
    return bar === '||' ? [line(x - 3.5), line(x - 0.5)] : [line(x - 0.5)];
  });
  return [line(0), ...between,
    svg('rect', { class: 'joined', x: -8, y: top - 5, width: 4, height: bottom - top + 10 }),
    svg('text', { class: 'joined', x: -8, y: top - 5 }, '\uE003'), svg('text', { class: 'joined', x: -8, y: bottom + 5 }, '\uE004')];
}

/** The place in a line nearest to a point on the screen, as { column, string }. */
export function placeIn({ from, to, picture, x, y }, tab, { clientX, clientY }) {
  const { left, top, width } = picture.getBoundingClientRect();
  const zoom = width / picture.viewBox.baseVal.width || 1;
  const [across, down] = [(clientX - left) / zoom, (clientY - top) / zoom];
  const columns = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((column) => !tab.columns[column].bar);
  const column = columns.reduce((a, b) => (Math.abs(x(b) - across) < Math.abs(x(a) - across) ? b : a));
  const strings = tab.columns[column].cells.length;
  const string = Math.max(0, Math.min(strings - 1, Math.round((down - y(0)) / ROW)));
  return { column, string };
}

/** Marks a column, or one string in it, on a line. Returns the mark, to take it away again. */
export function markPlace({ picture, x, y }, column, string = null) {
  const height = picture.viewBox.baseVal.height;
  const mark = string === null
    ? svg('rect', { class: 'now', x: x(column) - COLUMN / 2, y: y(0) - 10, width: COLUMN, height: height - y(0) + 8, rx: 4 })
    : svg('rect', { class: 'place', x: x(column) - 12, y: y(string) - 9, width: 24, height: 18, rx: 4 });
  picture.append(mark);
  return mark;
}
