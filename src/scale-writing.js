// A scale written out as a tab, note by note, and read back from one that was changed. There is a note in each column,
// or none, and there are no bars.

import { keyOf } from './exercise.js';
import { insertColumns, isBlank, lastFret, newNote, newTab, pitchOf, removeColumns, tabInstrument, toText, withCell } from './tab.js';
import { placesFor } from './scales.js';
import { refretted, transposed } from './transpose.js';

const LEAST = 16; // Columns
const ROOM = 4; // Empty ones at the end, to go on in

const empty = (tab) => ({ cells: tabInstrument(tab).strings.map(() => null), above: [] });

/** The tab with as many empty columns at its end as there should be. */
export function padded(tab) {
  const written = tab.columns.slice(0, tab.columns.findLastIndex((column) => !isBlank(column)) + 1);
  const more = Math.max(ROOM, LEAST - written.length);
  return { ...tab, starts: [0], columns: [...written, ...Array.from({ length: more }, () => empty(tab))] };
}

/** A tab with nothing in it for an instrument from setUp(), in the key of a scale. */
const blank = (ready, steps, root) => padded({ ...newTab(ready.id, ready.tuning), columns: [], capo: ready.capo, frets: ready.frets, key: keyOf(steps, root) });

/** A scale in its first position, from the lowest note up. With only its root, there is nothing yet. */
export function writeScale(ready, steps, root) {
  const tab = blank(ready, steps, root);
  const run = steps.length > 1 ? placesFor(ready, steps, root).run : [];
  return padded({ ...tab, columns: run.map(({ string, fret }) => ({ ...empty(tab), cells: empty(tab).cells.with(string, newNote(fret)) })) });
}

/** The notes of a tab, as { column, string, fret, midi, step }, step being half steps over the root. */
export const notesOf = (tab, root) => tab.columns.flatMap(({ cells }, column) => cells.flatMap((cell, string) => {
  if (typeof cell?.fret !== 'number') return [];
  const midi = pitchOf(tab, cell, string);
  return [{ column, string, fret: cell.fret, midi, step: (midi - root + 120) % 12 }];
}));

/** Which scale a tab makes. The root is always in it. */
export const stepsOf = (tab, root) => [...new Set([0, ...notesOf(tab, root).map(({ step }) => step)])].sort((a, b) => a - b);

/** Puts a note in a column, in place of any there, or takes it out for null. */
export function withNote(tab, column, string, fret) {
  return padded({ ...tab, columns: tab.columns.with(column, { ...empty(tab), cells: empty(tab).cells.with(string, fret === null ? null : newNote(fret)) }) });
}

/** Puts a note of the scale into a tab wherever it goes between the others. */
export function withStep(tab, root, step) {
  const notes = notesOf(tab, root);
  const has = new Set(notes.map(({ midi }) => midi));
  const [low, high] = [Math.min(...has), Math.max(...has)];
  const missing = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).filter((midi) => (midi - root + 120) % 12 === step && !has.has(midi));
  const between = missing(low, high);
  const { strings } = tabInstrument(tab);
  let result = tab;
  for (const midi of between.length ? between : missing(high, high + 12)) {
    const now = notesOf(result, root);
    const at = now.find((note) => note.midi > midi)?.column ?? now.at(-1).column + 1;
    // Under the hand as it is for the notes beside it
    const near = [now.findLast((note) => note.midi < midi), now.find((note) => note.midi > midi)].filter(Boolean);
    const away = ({ string, fret }) => near.reduce((sum, note) => sum + Math.abs(fret - note.fret) + Math.abs(string - note.string), 0);
    const [best] = strings.map((_, string) => ({ string, fret: midi - pitchOf(tab, newNote(0), string) }))
      .filter(({ fret }) => fret >= 0 && fret <= lastFret(tab)).sort((a, b) => away(a) - away(b));
    if (best) result = withCell(insertColumns(result, at), { column: at, string: best.string }, () => newNote(best.fret));
  }
  return padded(result);
}

/** Takes a note of the scale out of a tab, wherever it is. */
export const withoutStep = (tab, root, step) => padded(notesOf(tab, root).filter((note) => note.step === step).toReversed()
  .reduce((left, { column }) => removeColumns(left, column, column), tab));

/** The tab as text, to be kept, without the empty columns at its end. */
export function textOf(tab) {
  const last = tab.columns.findLastIndex((column) => !isBlank(column));
  return toText({ ...tab, starts: [0], columns: tab.columns.slice(0, Math.max(1, last + 1)) });
}

/** A tab from one root for another, on an instrument as it is set up now, or null if it cannot be played there. */
export function fitted(tab, from, ready, steps, root) {
  if (tab.instrument !== ready.id) return null;
  const same = refretted(tab, { tuning: ready.tuning, capo: ready.capo });
  if (!same) return null;
  const up = (root - from + 12) % 12;
  const moved = up ? (up > 6 ? [up - 12, up] : [up, up - 12]).map((by) => transposed(same, by)).find(Boolean) : same;
  return moved ? padded({ ...moved, frets: ready.frets, key: keyOf(steps, root) }) : null;
}
