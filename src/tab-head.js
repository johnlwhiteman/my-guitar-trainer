// The line over a tab that says how it is set up, in the tab editor and for songs.

import { openHeadMenu } from './head-menu.js';
import { keyName } from './key.js';
import { QUARTER } from './score-view.js';
import { tabInstrument } from './tab.js';

const spell = (notes) => notes.replace(/\d/g, '').replaceAll('#', '♯').replaceAll('b', '♭');

/**
 * Makes it for a tab. range is { from, to } if the speed changes, and moved how many half steps it has been transposed.
 * before has what is known about a song, which goes on a line of its own. fields has the ids of the fields for what can
 * be changed by clicking it, as { tuning, capo, transpose, key, signature, bpm }.
 */
export function drawTabHead(tab, { range = null, moved = 0, before = [], fields = {} } = {}) {
  const { bpm, capo, key, signature } = tab;
  const { tuning, tunings } = tabInstrument(tab);
  const { name, notes } = tunings.find(({ id }) => id === tuning);
  return makeHead(before, [
    ['Tuning', `${name}, ${spell(notes)}`, fields.tuning],
    ['Capo', capo || 'None', fields.capo],
    ['Transpose', String(moved).replace('-', '−'), fields.transpose],
    ['Key', key ? keyName(key) : 'None', fields.key],
    ['Signature', signature || 'None', fields.signature],
    ['BPM', range ? `${range.from}–${range.to}` : bpm, fields.bpm],
  ]);
}

/** Makes such a line of [title, value, id], id being that of the field for it, if it can be changed by clicking it. before goes over it. */
export function makeHead(before, items) {
  const head = Object.assign(document.createElement('div'), { className: 'tab-head' });
  const item = ([title, value, id]) => {
    const element = document.createElement(id ? 'button' : 'span');
    element.append(...(title === 'BPM' ? [Object.assign(document.createElement('b'), { textContent: QUARTER }), ` = ${value}`] : [`${title}: ${value}`]));
    if (!id) return element;
    element.type = 'button';
    element.title = `Change the ${title}`;
    element.addEventListener('pointerdown', (event) => event.stopPropagation()); // What is under it has its own use for that
    element.addEventListener('click', () => openHeadMenu(element, id, title));
    return element;
  };
  const row = (elements) => {
    const box = document.createElement('div');
    box.append(...elements);
    return box;
  };
  if (before.length) head.append(row(before.map((textContent) => Object.assign(document.createElement('span'), { textContent }))));
  head.append(row(items.map(item)));
  return head;
}
