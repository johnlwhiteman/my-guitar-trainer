// Songs that the user has added. Each of their versions is a tab, and there may be one, two or all three.

import { VERSIONS, inKey } from './arrange.js';
import { findChords } from './chords.js';
import { findInstrument } from './instruments.js';
import { fromText } from './tab.js';
import { transposed } from './transpose.js';

const FURTHEST = 12; // Half steps to transpose by

const readMine = (text) => {
  const tab = fromText(text);
  return { ...tab, frets: findInstrument(tab.instrument).fretRange[1] };
};

/** A song as from own.added, in the form of those in songs.js, with mine, its tabs by their versions, or null if none can be read. */
export function makeSong(added) {
  const mine = {};
  for (const { id } of VERSIONS) {
    try {
      if (added.tabs[id]) mine[id] = readMine(added.tabs[id]);
    } catch { /* The others may still be good */ }
  }
  if (!Object.keys(mine).length) return null;
  return { id: `mine:${added.name}`, name: added.name, by: added.by, genre: added.genre, verses: readVerses(added.lyrics), mine, added };
}

/** Words as they are typed, with an empty line between two verses. */
const readVerses = (lyrics) => lyrics.trim().split(/\n\s*\n/).filter(Boolean).map((verse) => verse.split('\n').map((line) => line.trimEnd()));

/** The versions that a song has, out of VERSIONS. */
export const versionsOf = (song) => VERSIONS.filter(({ id }) => !song.mine || song.mine[id]);

/** The tab some half steps higher, with its chords spelled as in its key if it has one, or null if it cannot be played there. */
export function movedTab(tab, semitones) {
  const moved = transposed(tab, semitones);
  if (!moved?.key) return moved;
  return { ...moved, columns: moved.columns.map((column) => (column.chord && findChords(column.chord).length ? { ...column, chord: inKey(column.chord, moved.key) } : column)) };
}

/** The tab of one version, some half steps from how it was written. */
export const mineAt = (song, { version, transpose }) => (transpose ? movedTab(song.mine[version], transpose) : song.mine[version]);

/** How far one can be transposed, as { min, max } half steps. */
export function mineRange(song, { version }) {
  const reach = (way) => {
    let far = 0;
    while (Math.abs(far) < FURTHEST && transposed(song.mine[version], far + way)) far += way;
    return far;
  };
  return { min: reach(-1), max: reach(1) };
}
