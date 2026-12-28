// A tab in text format as it is shown on the screen or a page, with a score under each line of it if wanted.

import { drawScore, keyWidth } from './score-view.js';
import { score } from './score.js';
import { isBlank } from './tab.js';
import { writeTab } from './tab-writing.js';

const [CLEF, SIGNATURE] = [34, 24]; // Room at the left end

/**
 * Writes it in pieces: { style, spacing, about, pieces, legend }, pieces having { text, heading, score, line }, score being what goes under it, if
 * anything, and line where its columns are: { from, to, x(column) }, in pixels. font is its size, mono the font to use, if that is one whose
 * letters are all as wide, and width how much room there is.
 */
export function writeText(tab, { font, mono = null, width, scored, counted, worded }) {
  // The strings only line up if every letter is as wide
  const family = `${mono ? `"${mono}"` : 'Consolas'}, "Courier New", monospace`;
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = `100px ${family}`;
  const letter = (pen.measureText('-').width / 100) * font;
  // The clef and what follows it may need more room than the names of the strings
  const lead = scored ? CLEF + keyWidth(tab) + (tab.signature ? SIGNATURE : 0) + 6 : 0;
  const indent = Math.max(0, Math.ceil(lead - letter * 3));
  const across = Math.max(40, Math.floor((width - indent) / letter));
  const spacing = scored ? 3 : 2; // Notes need more room than numbers
  const { about, systems, places, legend } = writeTab(tab, '', across, spacing, counted, worded);
  const music = scored ? score(tab) : null;
  const firstOne = places.find(Boolean);
  const pieces = systems.map((rows, i) => {
    const place = places[i];
    const line = place && { ...place, x: (column) => indent + place.at[column - place.from] * letter, width: indent + place.width * letter };
    return { text: rows.join('\n'), heading: !place, line, score: music && place ? scoreUnder(tab, music, line, { indent, letter, signature: place === firstOne ? tab.signature : '' }) : null };
  });
  return { style: { font: `${font}px/1.35 ${family}`, paddingLeft: `${indent}px` }, spacing, about: about.join('\n'), pieces, legend: legend.join('\n') };
}

/** The score of one line of text, with its notes under theirs. */
function scoreUnder(tab, music, { from, to, x, width: total }, { indent, letter, signature }) {
  const columns = tab.columns.slice(from, to + 1);
  const final = to === tab.columns.length - 1 || tab.columns.slice(to + 1).every((c) => !c.bar && isBlank(c));
  const bars = columns.flatMap(({ bar }, i) => {
    if (!bar) return [];
    const last = i === columns.length - 1;
    const closing = last && final && bar !== ':|';
    return [{ x: last ? total - (bar === ':|' ? 5.5 : closing ? 3.5 : 1) : x(from + i), bar: closing ? '|]' : bar }];
  });
  if (!columns.at(-1).bar) bars.push(final ? { x: total - 3.5, bar: '|]' } : { x: total - 0.5, bar: '|' });
  const picture = drawScore(tab, music, { from, to }, { x, edge: (column) => x(column) - letter * 1.5, bars, width: total, signature });
  const box = Object.assign(document.createElement('div'), { className: 'text-score', contentEditable: 'false' });
  box.style.marginLeft = `${-indent}px`;
  box.append(picture);
  return box;
}
