// Moves a whole tab up or down, by its notes, or writes it for another tuning or capo.

import { movedName } from './chords.js';
import { Fingering } from './fingering.js';
import { moveKey } from './key.js';
import { lastFret, pitchOf, tabInstrument } from './tab.js';

const REACH = 4; // Frets from the first finger to the last

/** How far apart the fingers are for what is played at once. */
const spreadOf = (cells) => {
  const frets = cells.flatMap((cell) => (cell?.fret > 0 ? [cell.fret] : []));
  return frets.length ? Math.max(...frets) - Math.min(...frets) : 0;
};

/** The notes of a column, each where frets says that it is played. midiOf(cell, string) is how one sounds, and open how the strings do. */
function placed(cells, frets, midiOf, open) {
  const left = cells.flatMap((cell, string) => (typeof cell?.fret === 'number' ? [{ cell, midi: midiOf(cell, string) }] : [])); // From the highest, so that each keeps what is written with it
  const found = frets.map((fret, string) => {
    if (fret === null) return null;
    const [{ cell }] = left.splice(left.findIndex(({ midi }) => midi === open[string] + fret), 1);
    return { ...cell, fret, ...(cell.wrap === '<' ? { wrap: '' } : {}) }; // A harmonic is only where it was
  });
  cells.forEach((cell, string) => { if (cell && typeof cell.fret !== 'number' && !found[string]) found[string] = cell; });
  return found;
}

/**
 * The tab with every note some semitones higher, or lower if less than 0, or null if the
 * instrument has no such notes, or no hand could play them. Notes stay on their strings where they can.
 */
export function transposed(tab, semitones) {
  const ready = tabInstrument(tab);
  const last = lastFret(tab);
  const moved = tab.columns.map(({ cells }) => cells?.map((cell) => (typeof cell?.fret === 'number' ? { ...cell, fret: cell.fret + semitones } : cell)));
  const midiOf = ({ fret }, string) => pitchOf(tab, { fret, wrap: '' }, string);
  // Some would be past an end of their string, or too far from an open one that no longer is
  const isBroken = moved.map((cells, i) => Boolean(cells) && (
    cells.some((cell) => typeof cell?.fret === 'number' && (cell.fret < 0 || cell.fret > last)) || spreadOf(cells) > Math.max(REACH, spreadOf(tab.columns[i].cells))));
  const found = new Map();
  if (isBroken.includes(true)) {
    const events = moved.flatMap((cells, time) => {
      const midis = (cells ?? []).flatMap((cell, string) => (typeof cell?.fret === 'number' ? [midiOf(cell, string)] : []));
      return midis.length ? [{ time, midis }] : [];
    });
    for (const { time, frets } of new Fingering(ready).finger(events, true)) found.set(time, frets);
    if (isBroken.some((broken, time) => broken && !found.has(time))) return null;
  }
  const open = ready.strings.map((_, string) => midiOf({ fret: 0 }, string));
  const columns = tab.columns.map((column, i) => (column.bar ? column : {
    ...column, cells: isBroken[i] ? placed(moved[i], found.get(i), midiOf, open) : moved[i],
    ...(column.chord ? { chord: movedName(column.chord, semitones) } : {}),
  }));
  return { ...tab, columns, key: moveKey(tab.key, semitones) };
}

/**
 * The tab as it is played with another tuning or capo to sound the same, or null if it cannot be. The key and the
 * names of the chords stay.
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
    const frets = found.get(time);
    if (!frets) return column;
    const cells = placed(column.cells, frets, (cell, string) => pitchOf(tab, cell, string), tabInstrument(after).strings.map(({ midi }) => midi + capo));
    return { ...column, cells };
  });
  return { ...after, columns };
}
