// A tab in text format as it is shown on the screen or a page, with a score under each line of it if wanted.

import { drawScore, keyWidth } from './score-view.js';
import { score } from './score.js';
import { isBlank, tabInstrument } from './tab.js';
import { writeTab } from './tab-writing.js';

/** The size of the numbers of a tab, and their font, as in style.css. */
const SIZE = 14;
const LIKE = 'Bahnschrift, "DIN Alternate", "Segoe UI", system-ui, sans-serif';
const [CLEF, SIGNATURE] = [34, 24]; // Room at the left end

/**
 * Writes it in pieces: { style, spacing, about, pieces, legend }, pieces having { text, heading, score, line }, score being what goes under it, if
 * anything, and line where its columns are: { from, to, x(column), top, row }, in pixels, top being where the first string
 * is and row how far apart they are. size is that of the numbers of a tab in the font like, which these are then as high as, mono the font to
 * use, if that is one whose letters are all as wide, and width how much room there is.
 */
export function writeText(tab, { size, like, mono = null, width, scored, counted, worded }) {
  // The strings only line up if every letter is as wide
  const family = `${mono ? `"${mono}"` : 'Consolas'}, "Courier New", monospace`;
  const pen = document.createElement('canvas').getContext('2d');
  const heightIn = (font) => {
    pen.font = font;
    return pen.measureText('0').actualBoundingBoxAscent;
  };
  const font = Math.round(size * (heightIn(`700 100px ${like}`) / heightIn(`100px ${family}`)) * 10) / 10;
  const row = Math.round(font * 1.35);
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
    const line = place && { ...place, x: (column) => indent + place.at[column - place.from] * letter, width: indent + place.width * letter, top: place.over * row, row, strings: tabInstrument(tab).strings.length };
    return { text: rows.join('\n'), heading: !place, line, score: music && place ? scoreUnder(tab, music, line, { indent, letter, signature: place === firstOne ? tab.signature : '' }) : null };
  });
  return { style: { font: `${font}px/${row}px ${family}`, paddingLeft: `${indent}px` }, spacing, about: about.join('\n'), pieces, legend: legend.join('\n') };
}

/**
 * Draws a tab in lines of text, to be looked at, as { from, to, box, picture, x, y, width, edges }, like those from drawTabLines().
 * level makes all as high as each other, so that one can take the place of another.
 */
export function drawTextLines(tab, { level = false, ...look }) {
  const { style, pieces } = writeText(tab, { size: SIZE, like: LIKE, ...look });
  const lines = pieces.filter(({ line }) => line);
  const rows = Math.max(...lines.map(({ text }) => text.split('\n').length));
  return lines.map(({ text, score: under, line: { from, to, x, width } }) => {
    const box = Object.assign(document.createElement('div'), { className: 'picture-line in-text' });
    Object.assign(box.style, style);
    const least = look.worded && tab.columns.slice(from, to + 1).some(({ word }) => word) ? rows : rows - 1;
    const more = level ? Math.max(0, least - text.split('\n').length) : 0;
    box.append(Object.assign(document.createElement('pre'), { textContent: `${'\n'.repeat(more)}${text}` }), ...(under ? [under] : []));
    const edges = [...Array.from({ length: to - from + 1 }, (_, i) => x(from + i) - 8), width];
    return { from, to, box, picture: box, x, y: () => 0, width, edges };
  });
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
