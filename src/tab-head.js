// The line over a tab that says how it is set up, in the tab editor and for songs.

import { keyName } from './key.js';
import { QUARTER } from './score-view.js';
import { tabInstrument } from './tab.js';

const spell = (notes) => notes.replace(/\d/g, '').replaceAll('#', '♯').replaceAll('b', '♭');

/** Makes it for a tab. range is { from, to } if the speed changes. before has what is known about a song, which goes on a line of its own. */
export function drawTabHead(tab, range, before = []) {
  const { bpm, capo, key, signature } = tab;
  const { tuning, tunings } = tabInstrument(tab);
  const { name, notes } = tunings.find(({ id }) => id === tuning);
  const head = Object.assign(document.createElement('div'), { className: 'tab-head' });
  const text = (textContent) => Object.assign(document.createElement('span'), { textContent });
  const speed = document.createElement('span');
  speed.append(Object.assign(document.createElement('b'), { textContent: QUARTER }), ` = ${range ? `${range.from}–${range.to}` : bpm}`);
  if (before.length) head.append(...before.map(text), Object.assign(document.createElement('i'), { className: 'line-end' }));
  head.append(...[`Tuning: ${name}, ${spell(notes)}`, `Capo: ${capo || 'None'}`, `Key: ${key ? keyName(key) : 'None'}`, `Signature: ${signature || 'None'}`].map(text), speed);
  return head;
}
