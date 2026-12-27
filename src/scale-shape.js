// Draws a scale in one place on the neck, as it looks from the front with the nut at the top, like the shapes of chords.

import { svg } from './svg.js';

const ROWS = 4;
const [LEFT, TOP, ACROSS, DOWN] = [28, 26, 20, 25];

/** places are as from positionsOf(), and count how many strings there are. The fret at the top is counted from the nut. */
export function drawScaleShape(places, count, { leftHanded, capo }) {
  const frets = places.map(({ fret }) => fret);
  const highest = Math.max(...frets);
  const pressed = Math.min(...frets.filter(Boolean));
  const from = highest <= ROWS + 1 ? 1 : pressed; // The fret at the top
  const rows = Math.max(ROWS, highest - from + 1);
  const foot = TOP + rows * DOWN;
  const x = (string) => LEFT + ACROSS * (leftHanded ? string : count - 1 - string);
  const y = (fret) => TOP + (fret - from + 0.5) * DOWN;
  const right = LEFT + ACROSS * (count - 1);
  const parts = [];
  for (let row = 0; row <= rows; row++) parts.push(svg('path', { class: row === 0 && from === 1 ? 'nut' : 'line', d: `M${LEFT} ${TOP + row * DOWN}H${right}` }));
  for (let string = 0; string < count; string++) parts.push(svg('path', { class: 'line', d: `M${x(string)} ${TOP}V${foot}` }));
  if (from > 1) parts.push(svg('text', { class: 'place', x: LEFT - 13, y: y(from) }, from + capo));
  for (const { string, fret, step } of places) {
    const at = fret === 0 ? TOP - 12 : y(fret);
    parts.push(svg('circle', { class: step === 0 ? 'dot root' : 'dot', cx: x(string), cy: at, r: 6 }));
  }
  return svg('svg', { class: 'shape scale-shape', viewBox: `0 0 ${right + 16} ${foot + 8}`, 'aria-hidden': 'true' }, ...parts);
}
