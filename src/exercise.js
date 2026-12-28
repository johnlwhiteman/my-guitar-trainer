// Writes a scale out to be practiced, as a tab: up and down, over the bars of a chord progression.

import { KEYS } from './key.js';
import { newNote, newTab, withChord } from './tab.js';

const BEATS = 4; // In a bar

export const RHYTHMS = [{ id: '1', name: '1' }, { id: '2', name: '2' }, { id: '3', name: '3' }, { id: '4', name: '4' }]; // Notes on each beat

/** The key that a scale from a root is written in: minor if its third is. */
export const keyOf = (steps, root) => KEYS.find(({ tonic, minor }) => tonic === root && minor === (steps.includes(3) && !steps.includes(4))).id;

/** The order in which to play some notes, by their numbers from the lowest: up from first, the lowest root, down to the lowest, and back to first. */
export function orderOf(count, first = 0) {
  if (count < 2) return [0];
  const all = Array.from({ length: count }, (_, i) => i);
  return [...all.slice(first), ...all.toReversed().slice(1), ...all.slice(1, first)].slice(0, first ? undefined : -1); // The first comes next anyway
}

/**
 * The tab: run is the places of the scale from the lowest, as from placesFor(); root its root, rhythm how many notes there
 * are on each beat, and bars the chords, a list for each bar, or an empty list to play the scale by itself, once through.
 */
export function writeExercise(ready, { run, steps, root, rhythm, bars, bpm }) {
  const each = Number(rhythm);
  const inBar = BEATS * each;
  // From the root, unless most of it is under that
  const lowest = run.findIndex(({ step }) => step === 0);
  const first = lowest > 0 && lowest <= run.length / 2 ? lowest : 0;
  const order = orderOf(run.length, first);
  const count = bars.length || Math.ceil(order.length / inBar);
  const total = count * inBar;
  // By itself it ends on the root, if there is room, and otherwise it goes around until the chords are over
  const played = bars.length ? Array.from({ length: total }, (_, i) => order[i % order.length]) : [...order, ...(order.length < total ? [order[0]] : [])];
  const columns = [];
  const names = [];
  for (let bar = 0; bar < count; bar++) {
    const chords = bars[bar] ?? [];
    for (let i = 0; i < inBar; i++) {
      const at = bar * inBar + i;
      const place = run[played[at]];
      const cells = ready.strings.map((_, string) => (place?.string === string ? newNote(place.fret) : null));
      const chord = chords.findIndex((_, n) => Math.floor((n * inBar) / chords.length) === i);
      if (chord >= 0) names.push([columns.length, chords[chord]]);
      columns.push({ cells, above: place ? [at % 2 ? 'm' : 'i'] : [] }); // The two fingers take turns
    }
    columns.push({ bar: '|' });
  }
  const lines = each > 2 ? 2 : 4; // Bars on each
  const tab = {
    ...newTab(ready.id, ready.tuning), key: keyOf(steps, root), signature: `${BEATS}/4`, bpm, capo: ready.capo, frets: ready.frets, columns,
    starts: Array.from({ length: Math.ceil(count / lines) }, (_, i) => i * lines * (inBar + 1)),
  };
  return names.reduce((all, [column, name]) => withChord(all, column, name), tab);
}
