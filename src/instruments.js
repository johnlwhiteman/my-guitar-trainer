// The instruments the app knows, and their tunings.
//
// Everywhere in the app, strings are listed from string 1, the thinnest, up.
//   spacing     drawn distance between strings
//   frets       how many it usually has, and fretRange, the fewest and most it can have
//   dots        frets with position markers, and how many dots each has
//   materials   the kinds it comes in, each with the kind of string that suits it: type, if there is a choice,
//               strings, how it sounds, as explained in sounds.js, and gauges, what it is usually strung with
//   usual       the tunings used most, by id, the most usual first
//   tunings     notes run from the last string to string 1, as players write them.
//               group is the heading it is listed under. One without is no longer
//               listed, and kept for tabs that use it. was is an older name.
//               strings, if any, are what it is strung with, from string 1:
//               { inches, wound }, or null for the usual one. A wound string is wrapped in wire, like the low
//               ones of a guitar

import { fullNoteName, parseNote } from './notes.js';

/** Strings by their gauges in thousandths of an inch, from string 1: '10 26w', w being for wound. */
const gauges = (text) => text.split(' ').map((one) => ({ inches: parseInt(one, 10) / 1000, wound: one.endsWith('w') }));

export const STRING_KINDS = { steel: 'Steel', nylon: 'Nylon' };

export const INSTRUMENTS = [
  {
    id: 'guitar',
    name: 'Guitar',
    usual: ['standard', 'drop-d', 'e-flat', 'd-standard', 'drop-c', 'open-g', 'open-d', 'open-e', 'dadgad'],
    frets: 22,
    fretRange: [20, 24],
    spacing: 32,
    dots: { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 },
    materials: [
      { id: 'steel', type: 'Acoustic', strings: 'steel', sound: { samples: 'steel', repeat: 2.5, scratch: { from: 'acoustic', rate: 1 } }, gauges: gauges('12 16 24w 32w 42w 53w') },
      { id: 'nylon', type: 'Classical', strings: 'nylon', sound: { samples: 'nylon', repeat: 2.5, scratch: { from: 'acoustic', rate: 0.94 } }, gauges: gauges('28 32 40 29w 35w 43w') },
      { id: 'electric', type: 'Electric', strings: 'steel', sound: { samples: 'electric', repeat: 2.5, scratch: { from: 'electric', rate: 1.06 } }, gauges: gauges('10 13 17 26w 36w 46w') },
    ],
    count: 6,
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
      {
        id: 'nashville', name: 'Nashville', notes: 'E3 A3 D4 G4 B3 E4', group: 'alternate',
        // The thin strings of a steel set for twelve strings
        strings: [null, null, { inches: 0.009, wound: false }, { inches: 0.012, wound: false }, { inches: 0.018, wound: true }, { inches: 0.027, wound: true }],
      },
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
    usual: ['standard', 'drop-d', 'e-flat', 'd-standard', 'bead'],
    frets: 22,
    fretRange: [20, 24],
    spacing: 42,
    dots: { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 },
    materials: [{ id: 'steel', strings: 'steel', sound: { samples: 'bass', repeat: 2.8, scratch: { from: 'electric', rate: 0.7 } }, gauges: gauges('45w 65w 85w 105w') }],
    count: 4,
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
    usual: ['standard', 'low-g', 'baritone'],
    frets: 15,
    fretRange: [12, 22],
    spacing: 40,
    dots: { 3: 1, 5: 1, 7: 1, 10: 1, 12: 2, 15: 1, 17: 1, 19: 1 }, // Fret 10, not 9 as on a guitar
    // Played on nylon guitar recordings. Speeding up a lower note also shrinks
    // the sound of the body, towards that of a ukulele
    materials: [{ id: 'nylon', strings: 'nylon', sound: { samples: 'nylon', repeat: 1.9, borrow: 5, scratch: { from: 'acoustic', rate: 1.3 } }, gauges: gauges('28 32 40 28') }],
    count: 4,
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
  { id: 'own', name: 'My Custom Tunings' },
  { id: 'standard', name: 'Standard and Drop' },
  { id: 'open', name: 'Open Tunings' },
  { id: 'alternate', name: 'Alternate' },
];

/**
 * The tunings of an instrument to list under each heading: { name, tunings }. The user's own come
 * first, then the most usual, and the rest are by name. current is the id of the one in use, which is always there.
 */
export function groupTunings({ tunings, usual }, current) {
  const [own, ...listed] = TUNING_GROUPS.map(({ id, name }) => ({
    name, tunings: tunings.filter((t) => t.group === id && !usual.includes(t.id)).sort((a, b) => a.name.localeCompare(b.name, 'en')),
  }));
  const other = tunings.filter((t) => !t.group && t.id === current);
  const first = { name: 'Most Common', tunings: usual.map((id) => tunings.find((t) => t.id === id)) };
  return [own, first, ...listed, { name: 'Other', tunings: other }].filter((group) => group.tunings.length > 0);
}

const pick = (list, id) => list.find((item) => item.id === id) ?? list[0];

export const findInstrument = (id) => pick(INSTRUMENTS, id);

// ---------- The user's own tunings ----------

export const OWN_NAME = 40; // Letters
export const ownId = (name) => `own:${name.toLowerCase()}`;
const alike = (a, b) => a?.toLowerCase() === b?.toLowerCase();

/** The notes of a tuning as they are kept, 'E2 A2 D3', or null if they are not for an instrument. */
function readNotes(notes, { count }) {
  const list = typeof notes === 'string' ? notes.trim().split(/\s+/) : [];
  return list.length === count && list.every((note) => /^[A-G][#b]?[0-7]$/.test(note)) ? list.join(' ') : null;
}

/** Notes in midi, from the last string to string 1, as a tuning has them. */
export const writeNotes = (midis) => midis.map((midi) => fullNoteName(midi).replace('♯', '#')).join(' ');

/** Lists the user's own tunings, each as { instrument, name, notes, strings }, in place of those listed before. */
export function listOwnTunings(own) {
  for (const instrument of INSTRUMENTS) {
    // One that is gone may still be in use by a tab
    for (const tuning of instrument.tunings) if (tuning.group === 'own') delete tuning.group;
    for (const { name, notes, strings } of own.filter((t) => t.instrument === instrument.id)) {
      const known = readNotes(notes, instrument);
      if (!known) continue;
      const others = instrument.tunings.filter(({ id }) => id !== ownId(name));
      instrument.tunings = [...others, { id: ownId(name), name, notes: known, strings, group: 'own' }];
    }
  }
}

/** Finds a tuning by its name. If there is none, but its notes are known, it is kept without being listed. */
export function learnTuning(instrument, name, notes) {
  if (!instrument || !name) return null;
  const found = instrument.tunings.find((t) => alike(t.name, name) || alike(t.was, name));
  const known = !found && readNotes(notes, instrument);
  if (!known) return found ?? null;
  const tuning = { id: ownId(name), name, notes: known };
  instrument.tunings = [...instrument.tunings, tuning];
  return tuning;
}

/** How thick a string is drawn, for its gauge in inches. */
const drawn = (inches) => Math.min(10, 0.9 + inches * 92);

export const materialOf = (instrument, id) => pick(instrument.materials, id);

/** Strings tuned to notes, of the usual gauges, or others where strings says so. */
const withStrings = (usual, midis, strings) => usual.map((one, i) => {
  const { inches, wound } = strings?.[i] ?? one;
  return { gauge: drawn(inches), wound, midi: midis[i] };
});

/** An instrument from setUp() with other notes and strings, both from string 1. */
export const strung = (ready, midis, strings) => ({
  ...ready,
  key: `${ready.id} ${ready.material} ${ready.frets} ${midis} ${JSON.stringify(strings)}`,
  flats: usesFlats([...midis].reverse()),
  strings: withStrings(materialOf(ready, ready.material).gauges, midis, strings),
});

/** Whether players would write open strings with flats. Takes notes from the lowest up. */
function usesFlats(notes) {
  const names = notes.map((n) => n % 12);
  const has = (...wanted) => wanted.some((n) => names.includes(n));
  // Low strings on C, E♭, F, A♭ and B♭ belong to flat keys. So does a B♭ or E♭
  // with none of the notes that sharp keys bring: C♯, F♯ and G♯
  return [0, 3, 5, 8, 10].includes(names[0]) || (has(10, 3) && !has(1, 6, 8));
}

/**
 * An instrument tuned, strung and ready to use. strings are { gauge, wound, midi }: how thick
 * each is drawn, in fretboard units, and its note at the nut. capo is the fret a capo is on, or 0. Frets are always counted
 * from the nut, so with a capo an open string is one played at the capo's fret.
 * Unknown ids fall back to the first choice.
 * key identifies this exact combination.
 */
export function setUp(instrument, tuningId, materialId, wanted = 0, frets = instrument.frets) {
  const capo = Math.min(wanted, frets);
  const tuning = pick(instrument.tunings, tuningId);
  const material = pick(instrument.materials, materialId);
  const notes = tuning.notes.split(' ').map(parseNote).reverse();
  return {
    ...instrument,
    // The user's own can change while they keep their name
    key: `${instrument.id} ${tuning.id}${tuning.id.startsWith('own:') ? ` ${tuning.notes} ${JSON.stringify(tuning.strings)}` : ''} ${material.id} ${capo} ${frets}`,
    capo,
    frets,
    tuning: tuning.id,
    material: material.id,
    stringSound: material.sound,
    flats: usesFlats(notes.map((n) => n + capo).reverse()),
    // Those that come with one of the app's tunings are steel
    strings: withStrings(material.gauges, notes, material.strings === 'steel' || tuning.id.startsWith('own:') ? tuning.strings : null),
  };
}

export const lowestNote = (instrument) => Math.min(...instrument.strings.map((s) => s.midi));
