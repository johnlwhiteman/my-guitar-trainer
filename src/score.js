// Works out musical notation for a tab, as a list of events in order. An event is a
// chord, or a rest if it has no notes:
//
//   column   where it is
//   value    the note it is written as, in quarter notes: 4 for a whole note, and so on
//   dotted   half as long again
//   triplet  one of three in the time of two
//   whole    a rest for a whole bar, with to, the last column of the bar
//   beam     a number shared by the events it is beamed with, or null
//   notes    each { string, place, accidental, head }. place counts lines and
//            spaces up from the lowest C there is; accidental is 'sharp', 'flat',
//            'natural' or null; head is 'x', 'diamond' or 'note'
//
// arcs are the ties and slurs: { from, to, string }, from and to being events.

import { findInstrument } from './instruments.js';
import { signIn, spell } from './key.js';
import { noteOctave } from './notes.js';
import { pitchOf, tabInstrument } from './tab.js';
import { barBeats, bars, columnBeats } from './tab-time.js';

const ROUNDING = 1e-6;
const LETTERS = 'CDEFGAB';
const WRITTEN = [
  [6, 4, true], [4, 4], [3, 2, true], [2, 2], [1.5, 1, true], [1, 1], [0.75, 0.5, true], [0.5, 0.5], [0.375, 0.25, true], [0.25, 0.25],
  [0.1875, 0.125, true], [0.125, 0.125],
];

// Guitar and bass music is written an octave higher than it sounds
const CLEFS = { guitar: { clef: 'G', shift: 12 }, bass: { clef: 'F', shift: 12 }, ukulele: { clef: 'G', shift: 0 } };
export const LOWEST_LINE = { G: 4 * 7 + 2, F: 2 * 7 + 4 }; // E4 and G2, as places
/** Where a note that sounds as midi is written: { place, sign }, sign being 'sharp', 'flat' or 'natural'. */
export function placeOf(tab, midi) {
  const written = midi + clefOf(tab).shift;
  const { letter, sign } = spell(written, tab.key, tabInstrument(tab).flats);
  return { place: noteOctave(written) * 7 + LETTERS.indexOf(letter), sign };
}

/** The notes written at a place: the one in the key first, and then the others there are. */
export function notesAt(tab, place) {
  const natural = (Math.floor(place / 7) + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][place % 7] - clefOf(tab).shift;
  const own = natural + { sharp: 1, flat: -1, natural: 0 }[signIn(tab.key, letterOf(place))];
  return [...new Set([own, natural, natural + 1, natural - 1])].filter((midi) => placeOf(tab, midi).place === place);
}

/** The string whose note is written at a place in a column, or -1. */
export const stringAt = (tab, column, place) => (
  tab.columns[column].cells?.findIndex((cell, string) => cell && placeOf(tab, pitchOf(tab, cell, string)).place === place) ?? -1);

export const letterOf = (place) => LETTERS[place % 7];
export const clefOf = (tab) => CLEFS[findInstrument(tab.instrument).id];

export function score(tab) {
  const { strings } = tabInstrument(tab);
  const lengths = columnBeats(tab);
  const full = barBeats(tab);
  const beat = tab.signature.endsWith('/8') && (full * 2) % 3 === 0 ? 1.5 : 1; // What eighth notes are grouped in
  const events = [];
  const notesIn = (column) => tab.columns[column].cells.flatMap((cell, string) => (cell ? [{ cell, string }] : []));

  for (const { columns, closed } of bars(tab)) {
    const length = lengths[columns[0]];
    const triplet = Math.abs((length * 3) % 1) < ROUNDING && Math.abs((length * 8) % 1) > ROUNDING
      && Math.abs((length * 8) % 1 - 1) > ROUNDING;
    const played = columns.flatMap((column, i) => (notesIn(column).length ? [i] : []));
    if (played.length === 0) {
      if (closed) events.push({ column: columns[0], to: columns.at(-1), value: 4, dotted: false, triplet: false, whole: true, beam: null, notes: [] });
      continue;
    }
    // The last note of an unfinished bar lasts to the end of its beat
    const perBeat = Math.max(1, Math.round(beat / length));
    const end = closed ? columns.length : Math.min(columns.length, Math.ceil((played.at(-1) + 1) / perBeat) * perBeat);
    const altered = new Map(); // Accidentals so far in the bar, by place

    /** Writes something from one column of the bar to another, as several notes tied if need be. */
    const write = (from, to, chord) => {
      for (let at = from, first = true; at < to; first = false) {
        const [columnsLong, value, dotted = false] = longest(to - at, length, triplet);
        const position = at * length;
        const notes = chord.map((note) => ({ ...note, accidental: first ? note.accidental : null }));
        const event = { column: columns[at], value, dotted, triplet, whole: false, beam: null, group: Math.floor(position / beat + ROUNDING), notes };
        if (!first && chord.length) event.tied = true;
        events.push(event);
        at += columnsLong;
      }
    };
    if (played[0] > 0) write(0, played[0], []);
    played.forEach((at, i) => {
      const chord = notesIn(columns[at]).map(({ cell, string }) => {
        const { place, sign: wanted } = placeOf(tab, pitchOf(tab, cell, string));
        const accidental = (altered.get(place) ?? signIn(tab.key, letterOf(place))) === wanted ? null : wanted;
        return { string, place, wanted, accidental, head: cell.fret === 'x' ? 'x' : cell.wrap === '<' ? 'diamond' : 'note' };
      });
      for (const { place, wanted } of chord) altered.set(place, wanted);
      write(at, played[i + 1] ?? end, chord);
    });
    beamUp(events.filter(({ column }) => column >= columns[0]));
  }
  return { events, arcs: findArcs(tab, events, strings.length) };
}

/** The longest note no longer than some columns: [columns, value, dotted]. */
function longest(columns, length, triplet) {
  for (const [beats, value, dotted] of WRITTEN) {
    const taken = (triplet ? (beats * 2) / 3 : beats) / length;
    if (taken <= columns + ROUNDING && Math.abs(taken - Math.round(taken)) < ROUNDING && taken > 0.5) return [Math.round(taken), value, dotted];
  }
  return [1, 0.125];
}

let beams = 0;
/** Beams together eighth notes and shorter within each beat of a bar. */
function beamUp(events) {
  for (let i = 0; i < events.length; i++) {
    const together = [events[i]];
    const fits = (event) => event && event.notes.length > 0 && event.value < 1 && event.group === events[i].group;
    if (!fits(events[i])) continue;
    while (fits(events[i + together.length])) together.push(events[i + together.length]);
    if (together.length > 1) {
      beams++;
      for (const event of together) event.beam = beams;
    }
    i += together.length - 1;
  }
}

function findArcs(tab, events, strings) {
  const arcs = [];
  events.forEach((event, i) => {
    if (event.tied) for (const { string } of event.notes) arcs.push({ from: i - 1, to: i, string });
  });
  for (let string = 0; string < strings; string++) {
    let open = null;
    let last = null;
    events.forEach((event, i) => {
      if (!event.notes.some((note) => note.string === string)) return;
      if (event.tied) {
        last = i;
        return;
      }
      if (open !== null) arcs.push({ from: last, to: i, string });
      open = tab.columns[event.column].cells[string].marks.find((mark) => ['_', 'h', 'p'].includes(mark)) ? i : null;
      last = i;
    });
  }
  return arcs;
}
