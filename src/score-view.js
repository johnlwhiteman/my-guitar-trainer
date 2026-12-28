// Draws a line of musical notation to go under a line of tab.

import { signsOf } from './key.js';
import { LOWEST_LINE, clefOf } from './score.js';
import { svg } from './svg.js';

export const SPACE = 8; // Between two lines of the staff
const STEM = 3.5 * SPACE;
const HEAD = 9.4; // The width of a notehead
const BEAM = 4; // How thick a beam is, and
const NEXT_BEAM = 6.5; // how far from it the next one is

// Glyphs of the Bravura font, which are at the same places in every SMuFL font
const GLYPHS = {
  G: 0xE050, F: 0xE062, whole: 0xE0A2, half: 0xE0A3, black: 0xE0A4, x: 0xE0A9, xHalf: 0xE0A8, diamond: 0xE0DB, diamondHalf: 0xE0D9,
  flat: 0xE260, natural: 0xE261, sharp: 0xE262, dot: 0xE1E7,
};
const RESTS = { 4: 0xE4E3, 2: 0xE4E4, 1: 0xE4E5, 0.5: 0xE4E6, 0.25: 0xE4E7, 0.125: 0xE4E8 };
const FLAGS = { 0.5: [0xE240, 0xE241], 0.25: [0xE242, 0xE243], 0.125: [0xE244, 0xE245] }; // For stems up and down
export const digit = (character) => String.fromCodePoint(0xE080 + Number(character));
export const QUARTER = String.fromCodePoint(0xECA5);

// Where the sharps and flats of a key go with a G clef, in order
const KEY_PLACES = { sharp: [38, 35, 39, 36, 33, 37, 34], flat: [34, 37, 33, 36, 32, 35, 31] };
const KEY_SIGN = 8; // The width of each

/** The room that the sharps or flats of a tab's key take after the clef. */
export const keyWidth = ({ key }) => (key && signsOf(key).length ? signsOf(key).length * KEY_SIGN + 4 : 0);

/**
 * music comes from score(). line is { from, to } columns; layout has x(column),
 * the middle of its notes; edge(column), its left side; bars, as [{ x, bar }]; width;
 * lead, the room for the clef; and signature, if it goes on this line.
 */
export function drawScore(tab, music, { from, to }, { x, edge, bars, width, signature, extent = null }) {
  const parts = [];
  const { clef } = clefOf(tab);
  // Room to write in, a few ledger lines either way
  let { highest, lowest } = extent ?? { highest: -SPACE * 3.5, lowest: SPACE * 8.25 };
  const reach = (y) => {
    highest = Math.min(highest, y - 4);
    lowest = Math.max(lowest, y + 4);
  };
  const yOf = (place) => heightOf(clef, place);
  const glyph = (code, at, y, anchor = 'start') => parts.push(svg('text', { class: 'music', x: at, y, 'text-anchor': anchor }, String.fromCodePoint(code)));
  const path = (d, attributes = {}) => parts.push(svg('path', { d, ...attributes }));
  const box = (at, y, wide, high) => parts.push(svg('rect', { x: at, y, width: wide, height: high }));

  const surface = svg('rect', { class: 'surface', x: 0, width }); // Takes the clicks
  parts.push(surface);
  for (let i = 0; i < 5; i++) path(`M0 ${i * SPACE + 0.5}H${width}`, { class: 'staff' });
  path(`M0.5 0V${SPACE * 4}`, { class: 'staff' });
  glyph(GLYPHS[clef], 5, clef === 'G' ? SPACE * 3 : SPACE);
  // They are two places lower with an F clef, in the octaves below
  signsOf(tab.key).forEach(({ sign }, i) => glyph(GLYPHS[sign], 31 + i * KEY_SIGN, yOf(KEY_PLACES[sign][i] - (clef === 'F' ? 14 : 0))));
  if (signature) {
    signature.split('/').forEach((number, i) => parts.push(svg('text', {
      class: 'music', x: 41 + keyWidth(tab), y: SPACE * (1 + i * 2), 'text-anchor': 'middle',
    }, [...number].map(digit).join(''))));
  }
  for (const { x: at, bar } of bars) drawBar(bar, at, box, parts);

  // ---------- Notes ----------

  const here = music.events.map((event, i) => ({ ...event, i })).filter(({ column }) => column >= from && column <= to);
  const stems = new Map(); // By event: { up, x, end }

  // Stems first, as beamed notes must agree on theirs
  const groups = [];
  for (const event of here.filter((e) => e.notes.length && e.value < 4)) {
    const before = groups.at(-1);
    if (event.beam !== null && before?.[0].beam === event.beam) before.push(event);
    else groups.push([event]);
  }
  for (const group of groups) {
    const ys = group.flatMap(({ notes }) => notes.map(({ place }) => yOf(place)));
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
    const middle = SPACE * 2;
    const up = bottom - middle > middle - top; // Towards the middle of the staff
    const end = up ? Math.min(top - STEM, middle) : Math.max(bottom + STEM, middle);
    for (const event of group) {
      const own = event.notes.map(({ place }) => yOf(place));
      const at = x(event.column) + (up ? HEAD / 2 - 0.6 : -HEAD / 2 + 0.6);
      stems.set(event.i, { up, x: at, end });
      path(`M${at} ${up ? Math.max(...own) : Math.min(...own)}V${end}`, { class: 'stem-line' });
      reach(end);
    }
    if (group.length === 1) {
      const [{ value, i }] = group;
      if (FLAGS[value]) glyph(FLAGS[value][up ? 0 : 1], stems.get(i).x - 0.5, end);
      continue;
    }
    const thickness = up ? 0 : -BEAM;
    const step = up ? NEXT_BEAM : -NEXT_BEAM;
    for (let level = 0, value = 0.5; value >= 0.125; level++, value /= 2) {
      group.forEach((event, k) => {
        if (event.value > value) return;
        const at = stems.get(event.i).x;
        const next = group[k + 1];
        const y = end + thickness + step * level;
        if (next && next.value <= value) box(at - 0.6, y, stems.get(next.i).x - at + 1.2, BEAM);
        else if (!(group[k - 1]?.value <= value)) box(next ? at : at - 7, y, 7, BEAM); // On its own at this level
      });
    }
  }

  for (const event of here) {
    const at = x(event.column);
    if (!event.notes.length) {
      drawRest(event, at);
      continue;
    }
    const { up = true } = stems.get(event.i) ?? {};
    // Neighbouring notes cannot both be on the same side of the stem
    const sorted = [...event.notes].sort((a, b) => (up ? a.place - b.place : b.place - a.place));
    let last = null;
    let signs = 0;
    for (const { place, accidental, head } of sorted) {
      const y = yOf(place);
      const aside = last !== null && Math.abs(place - last) <= 1;
      const left = at - HEAD / 2 + (aside ? (up ? 1 : -1) * (HEAD - 1) : 0);
      last = aside ? null : place;
      drawLedgers(place, at);
      const code = event.value === 4 && head === 'note' ? GLYPHS.whole
        : GLYPHS[{ note: event.value >= 2 ? 'half' : 'black', x: event.value >= 2 ? 'xHalf' : 'x', diamond: event.value >= 2 ? 'diamondHalf' : 'diamond' }[head]];
      glyph(code, left, y);
      // On two levels, so that they are clear of each other in a chord
      if (accidental) glyph(GLYPHS[accidental], at - HEAD / 2 - 1.5 - (signs++ % 2) * 6, y, 'end');
      if (event.dotted) glyph(GLYPHS.dot, at + HEAD / 2 + 2.5, (place - LOWEST_LINE[clef]) % 2 ? y : y - SPACE / 2);
      reach(y);
    }
  }
  drawTriplets();
  drawArcs();
  surface.setAttribute('y', highest);
  surface.setAttribute('height', lowest - highest);
  return svg('svg', {
    class: 'score', width, height: lowest - highest, viewBox: `0 ${highest} ${width} ${lowest - highest}`, role: 'img', 'aria-label': 'Musical notation',
  }, ...parts);

  function drawLedgers(place, at) {
    parts.push(...ledgers(clef, place, at));
  }

  function drawRest({ value, whole, to: last, dotted }, at) {
    const middle = whole ? (at + x(Math.min(last, to))) / 2 : at;
    glyph(RESTS[value], middle, value === 4 ? SPACE : SPACE * 2, 'middle');
    if (dotted) glyph(GLYPHS.dot, middle + 7, SPACE * 1.5);
  }

  /** A small 3 over each beat of triplets. */
  function drawTriplets() {
    const beats = [];
    for (const event of here.filter((e) => e.triplet)) {
      const before = beats.at(-1);
      if (before && before[0].group === event.group && before.at(-1).i === event.i - 1) before.push(event);
      else beats.push([event]);
    }
    for (const beat of beats.filter((b) => b.length > 1)) {
      const ups = beat.map(({ i }) => stems.get(i)).filter(Boolean);
      const y = Math.min(0, ...ups.map(({ up, end }) => (up ? end : 0)),
        ...beat.flatMap(({ notes }) => notes.map(({ place }) => yOf(place) - SPACE / 2))) - 5;
      parts.push(svg('text', { class: 'triplet', x: (x(beat[0].column) + x(beat.at(-1).column)) / 2, y, 'text-anchor': 'middle' }, 3));
      reach(y - 9);
    }
  }

  function drawArcs() {
    for (const { from: first, to: last, string } of music.arcs) {
      const [a, b] = [music.events[first], music.events[last]];
      if (b.column < from || a.column > to) continue;
      const y = (event) => yOf(event.notes.find((note) => note.string === string).place);
      // On the other side from the stem, and as far as the edge if it goes on to another line
      const { up = true } = stems.get(first) ?? stems.get(last) ?? {};
      const side = up ? 1 : -1;
      const begin = a.column < from ? edge(from) : x(a.column) + 2;
      const finish = b.column > to ? width : x(b.column) - 2;
      const [y1, y2] = [(a.column < from ? y(b) : y(a)) + side * 7, (b.column > to ? y(a) : y(b)) + side * 7];
      const bend = side * Math.min(10, 4 + (finish - begin) / 14);
      const middle = (begin + finish) / 2;
      path(`M${begin} ${y1}Q${middle} ${(y1 + y2) / 2 + bend} ${finish} ${y2}Q${middle} ${(y1 + y2) / 2 + bend - side * 2.5} ${begin} ${y1}Z`);
      reach((y1 + y2) / 2 + bend);
    }
  }
}

/** The height of a place, from the top line down. */
const heightOf = (clef, place) => (8 - (place - LOWEST_LINE[clef])) * (SPACE / 2);

/** The short lines that a note off the staff needs. */
function ledgers(clef, place, at) {
  const line = place - LOWEST_LINE[clef];
  const needed = [];
  for (let above = 10; above <= line; above += 2) needed.push(above);
  for (let below = -2; below >= line; below -= 2) needed.push(below);
  return needed.map((n) => svg('path', { class: 'staff', d: `M${at - 8} ${heightOf(clef, n + LOWEST_LINE[clef]) + 0.5}h16` }));
}

/** Which place on the staff is at a height, as a fraction of a score's whole height. */
export function placeAt(tab, picture, fraction) {
  const { y, height } = picture.viewBox.baseVal;
  return LOWEST_LINE[clefOf(tab).clef] + 8 - Math.round((y + fraction * height) / (SPACE / 2));
}

/** Marks a place on a score: a box for the one chosen, or a faint note for where a click would go. */
export function drawPlace(tab, picture, place, at, chosen) {
  const { clef } = clefOf(tab);
  const y = heightOf(clef, place);
  const mark = svg('g', { class: chosen ? 'score-cursor' : 'ghost' }, ...ledgers(clef, place, at), chosen
    ? svg('rect', { x: at - 9, y: y - 6.5, width: 18, height: 13 })
    : svg('text', { class: 'music', x: at - HEAD / 2, y }, String.fromCodePoint(GLYPHS.black)));
  picture.append(mark);
  return mark;
}

/** How far a score reaches below its lowest staff line. */
export const depthBelow = (picture) => picture.viewBox.baseVal.y + picture.viewBox.baseVal.height - SPACE * 4;

/** The barline is centred on at, or ends there if it is the last. */
function drawBar(bar, at, box, parts) {
  const high = SPACE * 4;
  const dots = (cx) => [1.5, 2.5].forEach((n) => parts.push(svg('circle', { cx, cy: n * SPACE + 0.5, r: 1.6 })));
  if (bar === '|') box(at - 0.5, 0, 1, high);
  if (bar === '||') [-2, 1].forEach((x) => box(at + x, 0, 1, high));
  if (bar === '|:') {
    box(at - 5.5, 0, 4, high);
    box(at + 0.5, 0, 1, high);
    dots(at + 5);
  }
  if (bar === ':|') {
    dots(at - 5);
    box(at - 1.5, 0, 1, high);
    box(at + 1.5, 0, 4, high);
  }
  if (bar === '|]') {
    box(at - 3.5, 0, 1, high);
    box(at - 0.5, 0, 4, high);
  }
}
