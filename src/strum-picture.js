// Draws strumming patterns: arrows, or the signs for strokes, over the beats of each bar.

import { digit } from './score-view.js';
import { MARKS, STROKES, barCount, countAt, inBar, readSlot, slotLength } from './strum-patterns.js';
import { svg } from './svg.js';
import { TINY, drawTiny } from './tab-picture.js';

export const NOTATIONS = { arrows: 'Arrows', signs: '⊓ and V' };
const SIGNS = { D: '\uE610', U: '\uE612' }; // In the Bravura font
const RESTS = { 1: '\uE4E5', 0.5: '\uE4E6', 0.25: '\uE4E7', 0.125: '\uE4E8' };
const [WIDE, HIGH, MIDDLE] = [46, 96, 62]; // Of a slot, and where its stroke is

/** Draws what is done in a slot. */
function drawSlot(slot, pattern, notation) {
  const { stroke, marks } = readSlot(slot);
  const parts = [];
  const x = WIDE / 2;
  const add = (tag, attributes, text) => parts.push(svg(tag, attributes, ...(text ? [text] : [])));
  if (stroke === 'R') add('text', { class: 'music', x, y: MIDDLE }, RESTS[[1, 0.5, 0.25, 0.125].find((length) => length <= slotLength(pattern) + 1e-6)]);
  else if (stroke) {
    const isUp = stroke === 'U';
    const isBass = stroke === 'B';
    if (notation === 'arrows') {
      const [top, foot] = isBass ? [MIDDLE - 2, MIDDLE + 24] : [MIDDLE - 24, MIDDLE + 24];
      const [tail, head] = isUp ? [foot, top] : [top, foot];
      const back = isUp ? 9 : -9;
      add('path', { class: marks.includes('>') ? 'arrow strong' : 'arrow', d: `M${x} ${tail}V${head + back / 3}` });
      add('path', { class: 'head', d: `M${x - 6} ${head + back}L${x} ${head}L${x + 6} ${head + back}Z` });
    } else add('text', { class: 'music sign', x, y: MIDDLE + 12 }, SIGNS[isUp ? 'U' : 'D']);
    if (isBass) add('text', { class: 'letter', x, y: MIDDLE - 10 - (notation === 'arrows' ? 0 : 6) }, 'B');
    if (marks.includes('x')) {
      const [at, size] = notation === 'arrows' ? [MIDDLE, 6] : [MIDDLE + 24, 5];
      add('path', { class: 'cross', d: `M${x - size} ${at - size}l${size * 2} ${size * 2}m0 ${-size * 2}l${-size * 2} ${size * 2}` });
    }
    if (marks.includes('(')) for (const side of [-1, 1]) add('path', { class: 'around', d: `M${x + side * 11} ${MIDDLE - 16}q${side * 7} 16 0 32` });
    if (marks.includes('s')) add('circle', { cx: x, cy: 32, r: 2 });
    if (marks.includes('>')) add('path', { class: 'around', d: `M${x - 6} 16l12 4l-12 4` });
    if (marks.includes('p')) add('text', { class: 'letter small', x, y: 11 }, 'P.M.');
  }
  return svg('svg', { width: WIDE, height: HIGH, viewBox: `0 0 ${WIDE} ${HIGH}`, 'aria-hidden': 'true' }, ...parts);
}

const element = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });

/**
 * Draws a pattern into a box, a bar after another. notation is one of NOTATIONS, and counted whether the beats are under it. chords, if any, has
 * { name, way } for each bar, way being for a small picture, if that is wanted.
 */
export function drawStrums(box, pattern, { notation, counted, chords = null }) {
  const { signature, parts, slots } = pattern;
  const size = inBar(pattern);
  const time = element('div', 'strum-time');
  time.append(...signature.split('/').map((number) => element('b', '', [...number].map(digit).join(''))));
  box.replaceChildren(...Array.from({ length: barCount(pattern) }, (_, bar) => {
    const one = element('div', 'strum-bar');
    if (chords) {
      const { name, way } = chords[bar];
      const over = element('div', 'strum-chord');
      over.append(element('b', '', name), ...(way ? [svg('svg', { width: TINY.wide, height: TINY.high, 'aria-hidden': 'true' }, drawTiny(way, 0, 0))] : []));
      one.append(over);
    }
    if (!bar) one.append(time);
    one.append(...slots.slice(bar * size, (bar + 1) * size).map((slot, i) => {
      const { stroke, marks } = readSlot(slot);
      const place = element('div', 'strum-slot');
      place.dataset.slot = bar * size + i;
      place.setAttribute('role', 'img');
      place.setAttribute('aria-label', [`Beat ${countAt(pattern, i)}`, STROKES[stroke] ?? 'Nothing', ...marks.map((mark) => MARKS[mark])].join(', '));
      place.append(drawSlot(slot, pattern, notation));
      if (counted) place.append(element('span', i % parts ? 'count' : 'count beat', countAt(pattern, i)));
      return place;
    }));
    return one;
  }));
}

/** Shows which slot is played, or none for null. */
export function markPlayed(box, slot) {
  box.querySelector('.strum-slot.played')?.classList.remove('played');
  const played = slot === null ? null : box.querySelector(`[data-slot="${slot}"]`);
  played?.classList.add('played');
  played?.scrollIntoView({ block: 'nearest' });
}
