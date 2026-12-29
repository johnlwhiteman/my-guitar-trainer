// Draws one way to play a chord, as it looks from the front with the nut at the top.

import { svg } from './svg.js';

const ROWS = 4; // Frets shown, unless it needs more
const [LEFT, TOP, ACROSS, DOWN] = [28, 30, 20, 27]; // Room before the strings and over them, and the size of a fret

/** chord has tonic and notes, the names of its notes by semitones over that. way is as from findVoicings(). */
export function drawShape(chord, { frets, fingers, barres, first, midis }, leftHanded) {
  const count = frets.length;
  const highest = Math.max(...frets);
  const from = highest <= ROWS ? 1 : first; // The fret at the top
  const rows = Math.max(ROWS, highest - from + 1);
  const width = LEFT + ACROSS * (count - 1) + 20;
  const foot = TOP + rows * DOWN;
  // String 1 is on the right, or on the left for the left hand
  const x = (string) => LEFT + ACROSS * (leftHanded ? string : count - 1 - string);
  const y = (fret) => TOP + (fret - from + 0.5) * DOWN;
  const [left, right] = [LEFT, LEFT + ACROSS * (count - 1)];
  const parts = [];
  const add = (tag, attributes, ...children) => parts.push(svg(tag, attributes, ...children));

  for (let row = 0; row <= rows; row++) add('path', { class: row === 0 && from === 1 ? 'nut' : 'line', d: `M${left} ${TOP + row * DOWN}H${right}` });
  for (let string = 0; string < count; string++) add('path', { class: 'line', d: `M${x(string)} ${TOP}V${foot}` });
  if (from > 1) add('text', { class: 'place', x: left - 11, y: y(from) }, from);
  for (const { fret, from: high, to: low } of barres) {
    const [a, b] = [x(high), x(low)].sort((p, q) => p - q);
    add('rect', { class: 'barre', x: a - 8.5, y: y(fret) - 8.5, width: b - a + 17, height: 17, rx: 8.5 });
  }
  frets.forEach((fret, string) => {
    const at = x(string);
    if (fret === null) {
      add('path', { class: 'line', d: `M${at - 4.5} ${TOP - 18}l9 9m0 -9l-9 9`, 'stroke-width': 1.6 });
      return;
    }
    const step = (((midis[string] - chord.tonic) % 12) + 12) % 12;
    const root = step === 0 ? ' root' : '';
    if (fret === 0) add('circle', { class: `open${root}`, cx: at, cy: TOP - 13.5, r: 5, 'data-string': string });
    else {
      add('circle', { class: `dot${root}`, cx: at, cy: y(fret), r: 9, 'data-string': string });
      add('text', { class: 'finger-number', x: at, y: y(fret) + 0.5, 'data-string': string }, fingers[string] || '');
    }
    add('text', { class: `note-name${root}`, x: at, y: foot + 13, 'data-string': string }, chord.notes.get(step));
  });
  return svg('svg', { class: 'shape', viewBox: `0 0 ${width} ${foot + 24}`, 'aria-hidden': 'true' }, ...parts);
}

/** Lights up the notes of a picture of a chord on some strings, as they are played, or none. */
export function lightUp(shape, strings) {
  for (const part of shape.querySelectorAll('[data-string]')) part.classList.toggle('sounding', strings.includes(Number(part.dataset.string)));
}
