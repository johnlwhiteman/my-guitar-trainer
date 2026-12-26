// Moves a whole tab up or down, by its notes. The tuning and the capo stay.

import { movedName } from './chords.js';
import { moveKey } from './key.js';
import { lastFret, tabInstrument } from './tab.js';

/**
 * The tab with every note some semitones higher, or lower if less than 0, or null if the
 * instrument has no such notes. Notes stay on their strings where they can.
 */
export function transposed(tab, semitones) {
  const { strings } = tabInstrument(tab);
  const last = lastFret(tab);
  const within = (fret) => fret >= 0 && fret <= last;
  const columns = [];
  for (const column of tab.columns) {
    if (column.bar) {
      columns.push(column);
      continue;
    }
    const notes = column.cells.map((cell) => (typeof cell?.fret === 'number' ? { ...cell, fret: cell.fret + semitones } : cell));
    const cells = notes.map((cell) => (typeof cell?.fret !== 'number' || within(cell.fret) ? cell : null));
    for (const [from, cell] of notes.entries()) {
      if (typeof cell?.fret !== 'number' || within(cell.fret)) continue;
      // To the nearest string that is free and has it
      const [to] = strings.map((_, string) => string)
        .filter((string) => !cells[string] && within(cell.fret + strings[from].midi - strings[string].midi))
        .sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
      if (to === undefined) return null;
      cells[to] = { ...cell, fret: cell.fret + strings[from].midi - strings[to].midi };
    }
    columns.push({ ...column, cells, ...(column.chord ? { chord: movedName(column.chord, semitones) } : {}) });
  }
  return { ...tab, columns, key: moveKey(tab.key, semitones) };
}
