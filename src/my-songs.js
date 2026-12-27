// Songs that the user has added. Each of their versions is a tab, and there may be one, two or all three.

import { VERSIONS, inKey } from './arrange.js';
import { findChords } from './chords.js';
import { findInstrument } from './instruments.js';
import { fromText } from './tab.js';
import { moveKey } from './key.js';
import { refretted, transposed } from './transpose.js';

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
  return moved && spelledOut(moved);
}

/** With its chords spelled as in its key, if it has one. */
function spelledOut(tab) {
  if (!tab.key) return tab;
  const key = moveKey(tab.key, -tab.capo); // They are called by their shapes
  return { ...tab, columns: tab.columns.map((column) => (column.chord && findChords(column.chord).length ? { ...column, chord: inKey(column.chord, key) } : column)) };
}

const known = new WeakMap(); // Tabs for other tunings and capos, by the tab that they are of

/** The tab of one version for a tuning and capo, which are its own if none are given, or null if it cannot be played there. */
function setUpAt(song, { version, tuning, capo }) {
  const tab = song.mine[version];
  if ((tuning ?? tab.tuning) === tab.tuning && (capo ?? tab.capo) === tab.capo) return tab;
  if (!known.has(tab)) known.set(tab, new Map());
  const key = `${tuning} ${capo}`;
  if (!known.get(tab).has(key)) {
    const played = refretted(tab, { tuning: tuning ?? tab.tuning, capo: capo ?? tab.capo });
    known.get(tab).set(key, played && spelledOut(played));
  }
  return known.get(tab).get(key);
}

/** The tab of one version, some half steps from how it was written, or null if it cannot be played with that tuning and capo. */
export function mineAt(song, choice) {
  const tab = setUpAt(song, choice);
  return tab && choice.transpose ? movedTab(tab, choice.transpose) : tab;
}

/** How far one can be transposed, as { min, max } half steps. */
export function mineRange(song, choice) {
  const tab = setUpAt(song, choice);
  const reach = (way) => {
    let far = 0;
    while (Math.abs(far) < FURTHEST && transposed(tab, far + way)) far += way;
    return far;
  };
  return { min: reach(-1), max: reach(1) };
}
