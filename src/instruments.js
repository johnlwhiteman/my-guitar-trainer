// The instruments the app knows, and their tunings.
//
// Everywhere in the app, strings are listed from string 1, the thinnest, up.
//   gauge       drawn thickness, in fretboard units
//   wound       wrapped in wire, like the low strings of a guitar
//   spacing     drawn distance between strings
//   frets       how many it usually has, and fretRange, the fewest and most it can have
//   dots        frets with position markers, and how many dots each has
//   materials   the kinds of string to choose from, and how each sounds; the
//               settings are explained in sounds.js
//   tunings     notes run from the last string to string 1, as players write them.
//               group is the heading it is listed under. One without is no longer
//               listed, and kept for tabs that use it. was is an older name

import { parseNote } from './notes.js';

const plain = (gauge) => ({ gauge, wound: false });
const wound = (gauge) => ({ gauge, wound: true });

export const INSTRUMENTS = [
  {
    id: 'guitar',
    name: 'Guitar',
    frets: 22,
    fretRange: [20, 24],
    spacing: 32,
    dots: { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 },
    materials: [
      { id: 'steel', name: 'Steel', sound: { samples: 'steel', repeat: 2.5 } },
      { id: 'nylon', name: 'Nylon', sound: { samples: 'nylon', repeat: 2.5 } },
    ],
    strings: [plain(1.8), plain(2.3), plain(3), wound(3.8), wound(4.8), wound(5.8)],
    tunings: [
      { id: 'standard', name: 'Standard', notes: 'E2 A2 D3 G3 B3 E4', group: 'standard' },
      { id: 'e-flat', name: 'Half Step Down', notes: 'Eb2 Ab2 Db3 Gb3 Bb3 Eb4', group: 'standard' },
      { id: 'd-standard', name: 'Full Step Down', notes: 'D2 G2 C3 F3 A3 D4', group: 'standard', was: 'Whole step down' },
      { id: 'c-standard', name: 'C Standard', notes: 'C2 F2 Bb2 Eb3 G3 C4', group: 'standard' },
      { id: 'b-standard', name: 'B Standard', notes: 'B1 E2 A2 D3 F#3 B3', group: 'standard' },
      { id: 'drop-d', name: 'Drop D', notes: 'D2 A2 D3 G3 B3 E4', group: 'standard' },
      { id: 'drop-c-sharp', name: 'Drop C♯', notes: 'C#2 G#2 C#3 F#3 A#3 D#4', group: 'standard' },
      { id: 'drop-c', name: 'Drop C', notes: 'C2 G2 C3 F3 A3 D4', group: 'standard' },
      { id: 'drop-b', name: 'Drop B', notes: 'B1 F#2 B2 E3 G#3 C#4', group: 'standard' },
      { id: 'double-drop-d', name: 'Double Drop D', notes: 'D2 A2 D3 G3 B3 D4', group: 'standard' },
      { id: 'double-drop-b', name: 'Double Drop B', notes: 'B1 F#2 B2 E3 G#3 B3', group: 'standard' },
      { id: 'dadgad', name: 'DADGAD', notes: 'D2 A2 D3 G3 A3 D4', group: 'standard' },
      { id: 'open-g', name: 'Open G', notes: 'D2 G2 D3 G3 B3 D4', group: 'open' },
      { id: 'open-d', name: 'Open D', notes: 'D2 A2 D3 F#3 A3 D4', group: 'open' },
      { id: 'open-e', name: 'Open E', notes: 'E2 B2 E3 G#3 B3 E4', group: 'open' },
      { id: 'open-a', name: 'Open A', notes: 'E2 A2 E3 A3 C#4 E4', group: 'open' },
      { id: 'open-c', name: 'Open C', notes: 'C2 G2 C3 G3 C4 E4', group: 'open' },
      { id: 'open-g-minor', name: 'Open G Minor', notes: 'D2 G2 D3 G3 Bb3 D4', group: 'open' },
      { id: 'open-d-minor', name: 'Open D Minor', notes: 'D2 A2 D3 F3 A3 D4', group: 'open' },
      { id: 'open-e-minor', name: 'Open E Minor', notes: 'E2 B2 E3 G3 B3 E4', group: 'open' },
      { id: 'new-standard', name: 'New Standard', notes: 'C2 G2 D3 A3 E4 G4', group: 'alternate' },
      { id: 'nashville', name: 'Nashville', notes: 'E3 A3 D4 G4 B3 E4', group: 'alternate' },
      { id: 'fifths', name: 'All Fifths', notes: 'C2 G2 D3 A3 E4 B4', group: 'alternate' },
      { id: 'fourths', name: 'All Fourths', notes: 'E2 A2 D3 G3 C4 F4', group: 'alternate' },
      { id: 'c-sharp-standard', name: 'C♯ Standard', notes: 'C#2 F#2 B2 E3 G#3 C#4' },
      { id: 'drop-a', name: 'Drop A', notes: 'A1 E2 A2 D3 F#3 B3' },
      { id: 'c6', name: 'C6', notes: 'C2 A2 C3 G3 C4 E4' },
    ],
  },
  {
    id: 'bass',
    name: 'Bass',
    frets: 22,
    fretRange: [20, 24],
    spacing: 42,
    dots: { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 },
    materials: [{ id: 'steel', name: 'Steel', sound: { samples: 'bass', repeat: 2.8 } }],
    strings: [wound(5), wound(6.4), wound(8), wound(9.6)],
    tunings: [
      { id: 'standard', name: 'Standard', notes: 'E1 A1 D2 G2', group: 'standard' },
      { id: 'e-flat', name: 'Half Step Down', notes: 'Eb1 Ab1 Db2 Gb2', group: 'standard' },
      { id: 'd-standard', name: 'Full Step Down', notes: 'D1 G1 C2 F2', group: 'standard', was: 'Whole step down' },
      { id: 'c-sharp-standard', name: 'C♯ Standard', notes: 'C#1 F#1 B1 E2', group: 'standard' },
      { id: 'c-standard', name: 'C Standard', notes: 'C1 F1 Bb1 Eb2', group: 'standard' },
      { id: 'drop-d', name: 'Drop D', notes: 'D1 A1 D2 G2', group: 'standard' },
      { id: 'drop-c-sharp', name: 'Drop C♯', notes: 'C#1 G#1 C#2 F#2', group: 'standard' },
      { id: 'drop-c', name: 'Drop C', notes: 'C1 G1 C2 F2', group: 'standard' },
      { id: 'drop-b', name: 'Drop B', notes: 'B0 F#1 B1 E2', group: 'standard' },
      { id: 'bead', name: 'BEAD', notes: 'B0 E1 A1 D2', group: 'standard' },
      { id: 'tenor', name: 'Tenor', notes: 'A1 D2 G2 C3', group: 'alternate' },
      { id: 'fifths', name: 'All Fifths', notes: 'C1 G1 D2 A2', group: 'alternate', was: 'Fifths' },
    ],
  },
  {
    id: 'ukulele',
    name: 'Ukulele',
    frets: 15,
    fretRange: [12, 22],
    spacing: 40,
    dots: { 3: 1, 5: 1, 7: 1, 10: 1, 12: 2, 15: 1, 17: 1, 19: 1 }, // Fret 10, not 9 as on a guitar
    // Played on nylon guitar recordings. Speeding up a lower note also shrinks
    // the sound of the body, towards that of a ukulele
    materials: [{ id: 'nylon', name: 'Nylon', sound: { samples: 'nylon', repeat: 1.9, borrow: 5 } }],
    strings: [plain(2.6), plain(3.2), plain(3.8), plain(2.8)],
    tunings: [
      { id: 'standard', name: 'Standard (High G)', notes: 'G4 C4 E4 A4', group: 'standard' },
      { id: 'low-g', name: 'Low G', notes: 'G3 C4 E4 A4', group: 'standard' },
      { id: 'half-down', name: 'Half Step Down', notes: 'F#4 B3 D#4 G#4', group: 'standard' },
      { id: 'half-up', name: 'Half Step Up', notes: 'Ab4 Db4 F4 Bb4', group: 'standard' },
      { id: 'open-c', name: 'Open C (Slack Key)', notes: 'G4 C4 E4 G4', group: 'open' },
      { id: 'd', name: 'D Tuning', notes: 'A4 D4 F#4 B4', group: 'alternate' },
      { id: 'baritone', name: 'Baritone', notes: 'D3 G3 B3 E4', group: 'alternate' },
    ],
  },
];

export const TUNING_GROUPS = [
  { id: 'standard', name: 'Standard and Drop' },
  { id: 'open', name: 'Open Tunings' },
  { id: 'alternate', name: 'Alternate' },
];

/** The tunings to list under each heading, by name: { name, tunings }. The one in use is always there. */
export function groupTunings(tunings, current) {
  const listed = TUNING_GROUPS.map(({ id, name }) => ({
    name, tunings: tunings.filter((t) => t.group === id).sort((a, b) => a.name.localeCompare(b.name, 'en')),
  }));
  const other = tunings.filter((t) => !t.group && t.id === current);
  return [...listed, { name: 'Other', tunings: other }].filter((group) => group.tunings.length > 0);
}

const pick = (list, id) => list.find((item) => item.id === id) ?? list[0];

export const findInstrument = (id) => pick(INSTRUMENTS, id);

/** Whether players would write open strings with flats. Takes notes from the lowest up. */
function usesFlats(notes) {
  const names = notes.map((n) => n % 12);
  const has = (...wanted) => wanted.some((n) => names.includes(n));
  // Low strings on C, E♭, F, A♭ and B♭ belong to flat keys. So does a B♭ or E♭
  // with none of the notes that sharp keys bring: C♯, F♯ and G♯
  return [0, 3, 5, 8, 10].includes(names[0]) || (has(10, 3) && !has(1, 6, 8));
}

/**
 * An instrument tuned, strung and ready to use. Each string gains midi, its
 * note at the nut. capo is the fret a capo is on, or 0. Frets are always counted
 * from the nut, so with a capo an open string is one played at the capo's fret.
 * Unknown ids fall back to the first choice.
 * key identifies this exact combination.
 */
export function setUp(instrument, tuningId, materialId, capo = 0, frets = instrument.frets) {
  const tuning = pick(instrument.tunings, tuningId);
  const material = pick(instrument.materials, materialId);
  const notes = tuning.notes.split(' ').map(parseNote).reverse();
  return {
    ...instrument,
    key: `${instrument.id} ${tuning.id} ${material.id} ${capo} ${frets}`,
    capo,
    frets,
    tuning: tuning.id,
    material: material.id,
    stringSound: material.sound,
    flats: usesFlats(notes.map((n) => n + capo).reverse()),
    strings: instrument.strings.map((s, i) => ({ ...s, midi: notes[i] })),
  };
}

export const lowestNote = (instrument) => Math.min(...instrument.strings.map((s) => s.midi));
