// How chords are played on an instrument as it is set up, with its tuning and capo: those in the library, and the
// user's own. Chords are called by their shapes, so that a capo makes other notes of them.

import { findChords, nameNotes, raised } from './chords.js';
import { noteName } from './notes.js';
import { findBarres, findVoicings } from './voicings.js';

/** The strings of an instrument from setUp() as they sound from the capo, where frets are counted from. */
export const neckOf = (ready) => ({
  ...ready, frets: ready.frets - ready.capo, strings: ready.strings.map((string) => ({ ...string, midi: string.midi + ready.capo })),
});

/** A way to play a chord as it sounds with a capo. */
export const raisedWay = (way, capo) => ({ ...way, midis: way.midis.map((midi) => (midi === null ? null : midi + capo)) });

/** One of the user's own, in the form of those in the library, with way, the way that it is played. */
export function ownChord(saved, ready) {
  const { strings, flats } = neckOf(ready);
  const tonic = (saved.tonic + ready.capo) % 12;
  const midis = saved.frets.map((fret, string) => (fret === null ? null : strings[string].midi + fret));
  const heard = midis.filter((midi) => midi !== null);
  const found = nameNotes(heard);
  const notes = new Map(heard.reverse().map((midi) => [(midi - tonic + 120) % 12, found?.notes.get((midi - found.tonic + 120) % 12) ?? noteName(midi, flats)]));
  const pressed = saved.frets.filter((fret) => fret > 0);
  return {
    saved, name: saved.name, full: 'My Custom Chord', tonic, notes,
    way: { frets: saved.frets, fingers: saved.fingers, barres: findBarres(saved.frets, saved.fingers), first: pressed.length ? Math.min(...pressed) : 0, midis },
  };
}

const tuningOf = (ready) => ready.tunings.find(({ id }) => id === ready.tuning);
/** Whether one of the user's own is for the tuning in use. */
export const isTuned = (saved, ready) => tuningOf(ready).notes === saved.tuning.notes;

const known = new Map(); // What firstShape() found before in the library

/** The first way to play a chord by its name, one of the user's own if there is one, as { chord, way }, or null. */
export function firstShape(name, ready, own) {
  const mine = own.chords(ready.id).find((saved) => saved.name === name && isTuned(saved, ready));
  if (mine) {
    const chord = ownChord(mine, ready);
    return { chord, way: chord.way };
  }
  const { capo } = ready;
  const key = `${ready.strings.map(({ midi }) => midi)} ${ready.frets} ${capo} ${name}`;
  if (!known.has(key)) {
    const [chord] = findChords(name);
    const [way] = chord ? findVoicings(chord, { strings: ready.strings, frets: ready.frets - capo }) : [];
    known.set(key, way ? { chord: raised(chord, capo), way: raisedWay(way, capo) } : null);
  }
  return known.get(key);
}
