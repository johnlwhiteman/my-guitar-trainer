// Songs that the user has added. Each of their versions is any number of tabs, or none yet.

import { VERSIONS, inKey } from './arrange.js';
import { findChords, movedName } from './chords.js';
import { findInstrument } from './instruments.js';
import { withSignature } from './rebar.js';
import { COLUMNS, fromText, newTab, toText } from './tab.js';
import { barBeats, bars } from './tab-time.js';
import { refretted, transposed } from './transpose.js';

const FURTHEST = 12; // Half steps to transpose by
const [BARS, COLUMN] = [4, 0.5]; // Of an empty tab: how many, and how long each column is, in quarter notes

const readMine = (text) => {
  const tab = fromText(text);
  return spelledOut(called({ ...tab, frets: findInstrument(tab.instrument).fretRange[1] }, tab.capo));
};

/** With the names of its chords some half steps higher. In a tab they are called by their shapes, and in a song as they sound. */
const called = (tab, semitones) => (semitones ? { ...tab, columns: tab.columns.map((column) => (column.chord ? { ...column, chord: movedName(column.chord, semitones) } : column)) } : tab);
/** One version of a song as the text of a tab, as it is kept. */
export const textOf = (tab) => toText(called(tab, -tab.capo));

/** An empty tab for a song as from own.added, to be written in. */
export function blankTab({ key, signature, tuning }) {
  const tab = { ...newTab('guitar', tuning), key, signature };
  const [empty] = tab.columns;
  const size = signature ? Math.round(barBeats(tab) / COLUMN) : COLUMNS;
  return { ...tab, columns: Array.from({ length: BARS }, () => [...Array(size).fill(empty), { bar: '|' }]).flat() };
}

/** A tab with one more empty bar at its end, as long as the last. */
export function withBar(tab) {
  const closed = bars(tab).filter((bar) => bar.closed);
  const [empty] = blankTab(tab).columns;
  const cells = tab.columns.find((column) => column.cells).cells.map(() => null);
  const size = closed.at(-1)?.columns.length ?? COLUMNS;
  return { ...tab, columns: [...tab.columns, ...(tab.columns.at(-1).bar ? [] : [{ bar: '|' }]), ...Array(size).fill({ ...empty, cells }), { bar: '|' }] };
}

/**
 * A song as from own.added, in the form of those in songs.js, with mine: for each version, a list of { tab, name, at }, at being where
 * it is in added.tabs. A version without any has an empty one to write in, whose at is null.
 */
export function makeSong(added) {
  const mine = {};
  for (const { id } of VERSIONS) {
    mine[id] = added.tabs.flatMap(({ version, name, text }, at) => {
      try {
        return version === id ? [{ tab: readMine(text), name, at }] : [];
      } catch {
        return []; // The others may still be good
      }
    });
    if (!mine[id].length) mine[id].push({ tab: { ...blankTab(added), frets: findInstrument('guitar').fretRange[1] }, name: '', at: null });
  }
  return { id: `mine:${added.name}`, name: added.name, by: added.by, genre: added.genre, verses: readVerses(added.lyrics), mine, added };
}

/** The one of its tabs that is chosen, by its version and its number in that, as in makeSong(). */
export const takeOf = (song, { version, take = 0 }) => song.mine[version][take] ?? song.mine[version][0];

/** What a tab in a version of a song is called, by its number. */
export const takeName = ({ name }, take) => name || `Tab ${take + 1}`;

/** A song as from own.added, with a tab in place of the one chosen, or as the first of its version. */
export function withTake({ added, ...song }, choice, tab) {
  const { at, name } = takeOf(song, choice);
  const written = { version: choice.version, name, text: textOf(tab) };
  return { ...added, tabs: at === null ? [...added.tabs, written] : added.tabs.with(at, written) };
}

/**
 * A song as from own.added, with another key, signature or tuning, for all of its tabs. changes has only those that are
 * others than before. Returns { added, failed }, failed being how many of them cannot be played in the tuning, and are left as they were.
 */
export function withSettings(added, changes) {
  let failed = 0;
  const tabs = added.tabs.map((one) => {
    try {
      let tab = fromText(one.text);
      if ('key' in changes) tab = { ...tab, key: changes.key };
      if ('signature' in changes) tab = withSignature(tab, changes.signature);
      if ('tuning' in changes && tab.instrument === 'guitar') {
        const tuned = refretted(tab, { tuning: changes.tuning, capo: tab.capo });
        if (!tuned) failed++;
        tab = tuned ?? tab;
      }
      return { ...one, text: toText(tab) };
    } catch {
      return one;
    }
  });
  return { added: { ...added, ...changes, tabs }, failed };
}

/** Words as they are typed, with an empty line between two verses. */
const readVerses = (lyrics) => lyrics.trim().split(/\n\s*\n/).filter(Boolean).map((verse) => verse.split('\n').map((line) => line.trimEnd()));

/** The versions that a song has a tab for, out of VERSIONS. */
export const versionsOf = (song) => VERSIONS.filter(({ id }) => !song.mine || song.mine[id][0].at !== null);

/** The tab some half steps higher, with its chords spelled as in its key if it has one, or null if it cannot be played there. */
export function movedTab(tab, semitones) {
  const moved = transposed(tab, semitones);
  return moved && spelledOut(moved);
}

/** With its chords spelled as in its key, if it has one. */
function spelledOut(tab) {
  if (!tab.key) return tab;
  return { ...tab, columns: tab.columns.map((column) => (column.chord && findChords(column.chord).length ? { ...column, chord: inKey(column.chord, tab.key) } : column)) };
}

const known = new WeakMap(); // Tabs for other tunings and capos, by the tab that they are of

/** The tab of one version for a tuning and capo, which are its own if none are given, or null if it cannot be played there. */
function setUpAt(song, { version, take, tuning, capo }) {
  const { tab } = takeOf(song, { version, take });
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
