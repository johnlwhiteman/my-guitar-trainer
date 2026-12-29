// The line over a tab that says how it is set up, in the tab editor and for songs.

import { keyName } from './key.js';
import { tabInstrument } from './tab.js';

const spell = (notes) => notes.replace(/\d/g, '').replaceAll('#', '♯').replaceAll('b', '♭');

/** The speeds that it goes through, from the first to the last. */
export const speeds = ({ from, to }) => (from === to ? String(from) : `${from}–${to}`);

/**
 * Makes it for a tab. range is { from, to } if the speed changes, and moved how many half steps it has been transposed.
 * before has what is known about a song, which goes on a line of its own.
 */
export function drawTabHead(tab, { range = null, moved = 0, before = [] } = {}) {
  const { bpm, capo, key, signature } = tab;
  const { tuning, tunings } = tabInstrument(tab);
  const { name, notes } = tunings.find(({ id }) => id === tuning);
  return makeHead(before, [
    ['Tuning', `${name}, ${spell(notes)}`],
    ['Capo', capo || 'None'],
    ['Transpose', String(moved).replace('-', '−')],
    ['Key', key ? keyName(key) : 'None'],
    ['Signature', signature || 'None'],
    ['BPM', range ? speeds(range) : bpm],
  ]);
}

/** Makes such a line of [title, value]. before goes over it. */
export function makeHead(before, items) {
  const head = Object.assign(document.createElement('div'), { className: 'tab-head' });
  // For the speed, a quarter note is drawn in place of its name, see style.css
  const item = ([title, value]) => {
    const element = document.createElement('span');
    element.append(...(title === 'BPM' ? [Object.assign(document.createElement('b'), { textContent: 'BPM' }), ` = ${value}`] : [`${title}: ${value}`]));
    return element;
  };
  const row = (elements) => {
    const box = document.createElement('div');
    box.append(...elements.flatMap((element) => [element, ' '])); // Which keeps them apart where they are copied to
    return box;
  };
  if (before.length) head.append(row(before.map((textContent) => Object.assign(document.createElement('span'), { textContent }))));
  head.append(row(items.map(item)));
  return head;
}
