// Moves a whole tab up or down, by its notes, or writes it for another tuning or capo.

import { movedName } from './chords.js';
import { Fingering } from './fingering.js';
import { moveKey } from './key.js';
import { lastFret, pitchOf, tabInstrument } from './tab.js';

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

/**
 * The tab as it is played with another tuning or capo to sound the same, or null if it cannot be. The key stays, and
 * chords are called by their shapes there.
 */
export function refretted(tab, { tuning, capo }) {
  if (tuning === tab.tuning && capo === tab.capo) return tab;
  const after = { ...tab, tuning, capo };
  const events = tab.columns.flatMap(({ cells }, time) => {
    const midis = (cells ?? []).flatMap((cell, string) => (typeof cell?.fret === 'number' ? [pitchOf(tab, cell, string)] : []));
    return midis.length ? [{ time, midis }] : [];
  });
  const found = new Map(new Fingering(tabInstrument(after)).finger(events, true).map(({ time, frets }) => [time, frets]));
  if (found.size < events.length) return null;
  const columns = tab.columns.map((column, time) => {
    if (column.bar) return column;
    const chord = column.chord ? { chord: movedName(column.chord, tab.capo - capo) } : {};
    const frets = found.get(time);
    if (!frets) return { ...column, ...chord };
    // From the highest, so that each keeps what is written with it
    const open = tabInstrument(after).strings.map(({ midi }) => midi + capo);
    const left = column.cells.flatMap((cell, string) => (typeof cell?.fret === 'number' ? [{ cell, midi: pitchOf(tab, cell, string) }] : []));
    const cells = frets.map((fret, string) => {
      if (fret === null) return null;
      const [{ cell }] = left.splice(left.findIndex(({ midi }) => midi === open[string] + fret), 1);
      return { ...cell, fret, ...(cell.wrap === '<' ? { wrap: '' } : {}) }; // A harmonic is only where it was
    });
    column.cells.forEach((cell, string) => { if (cell && typeof cell.fret !== 'number' && !cells[string]) cells[string] = cell; });
    return { ...column, ...chord, cells };
  });
  return { ...after, columns };
}
