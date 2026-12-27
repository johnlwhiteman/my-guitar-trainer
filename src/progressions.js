// Chord progressions, written in numerals so that they can be played in any key: I to VII for the notes of the major
// scale, small letters for minor chords, ♭ or ♯ before one that is a half step off, and the rest as in the name of a
// chord. There is one for each bar, or some joined by a dash that share it.

import { findChords } from './chords.js';
import { noteOver } from './scales.js';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const STEPS = [0, 2, 4, 5, 7, 9, 11];
const FLATS = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♭V', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const MOST = 32; // Bars

const GROUPS = {
  Blues: [
    ['12-Bar Blues', 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'],
    ['12-Bar Blues, Quick Change', 'I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'],
    ['12-Bar Minor Blues', 'i7 i7 i7 i7 iv7 iv7 i7 i7 ♭VI7 V7 i7 V7'],
    ['8-Bar Blues', 'I7 V7 IV7 IV7 I7 V7 I7 V7'],
    ['Jazz Blues', 'I7 IV7 I7 I7 IV7 IV7 I7 VI7 ii7 V7 I7-VI7 ii7-V7'],
    ['One Chord', 'I7 I7 I7 I7'],
  ],
  Country: [
    ['Two Chords', 'I I V7 V7 V7 V7 I I'],
    ['Three Chords', 'I I IV IV V7 V7 I I'],
    ['With a Walk to IV', 'I I7 IV IV I V7 I I'],
    ['With a Minor', 'I vi IV V7'],
  ],
  Bluegrass: [
    ['Three Chords, 8 Bars', 'I I IV I I I V I'],
    ['Three Chords, 16 Bars', 'I I IV IV I I V V I I IV IV I V I I'],
    ['With a Flat Seventh', 'I I ♭VII ♭VII I I V I'],
  ],
  Folk: [
    ['Three Chords', 'I IV V I'],
    ['Minor', 'i i ♭VII ♭VII i i V i'],
    ['Dorian', 'i IV i IV'],
    ['Mixolydian', 'I ♭VII IV I'],
  ],
  'Rock and Pop': [
    ['Four Chords', 'I V vi IV'],
    ['Four Chords, from the Minor', 'vi IV I V'],
    ['Fifties', 'I vi IV V'],
    ['Three Chords', 'I IV V IV'],
    ['Minor', 'i ♭VI ♭III ♭VII'],
    ['Minor, Falling', 'i ♭VII ♭VI ♭VII'],
  ],
  Jazz: [
    ['ii–V–I', 'ii7 V7 Imaj7 Imaj7'],
    ['Minor ii–V–i', 'iim7♭5 V7 im7 im7'],
    ['Turnaround', 'Imaj7 vi7 ii7 V7'],
    ['Modal', 'i7 i7 i7 i7'],
  ],
  Classical: [
    ['Cadence', 'I IV V I'],
    ['Falling Fourths', 'I V vi iii IV I IV V'],
    ['Circle of Fifths', 'i iv ♭VII ♭III ♭VI iidim V i'],
  ],
  Flamenco: [
    ['Andalusian Cadence', 'i ♭VII ♭VI V'],
    ['Phrygian', 'I ♭II ♭III ♭II'],
  ],
  Reggae: [
    ['Two Chords', 'I I IV IV'],
    ['Minor', 'i i iv iv'],
  ],
  Metal: [
    ['Phrygian', 'i5 ♭II5 i5 ♭VII5'],
    ['Power Chords', 'i5 ♭VI5 ♭VII5 i5'],
  ],
  'One Chord to Play Over': [
    ['Major', 'I I I I'],
    ['Minor', 'i i i i'],
    ['Power Chord', 'I5 I5 I5 I5'],
    ['Suspended', 'Isus4 Isus4 Isus4 Isus4'],
  ],
};

/** All of them, as { id, name, group, chords }. */
export const PROGRESSIONS = Object.entries(GROUPS).flatMap(([group, all]) => all.map(([name, chords]) => ({ id: `${group}: ${name}`, name, group, chords })));

export const ownProgression = ({ name, chords }) => ({ id: `own:${name}`, name, chords, own: true });

/** A chord in numerals, as { step, kind }: how many half steps its root is over the key, and the rest of its name. Null if it is not one. */
export function readNumeral(text) {
  const [, sign, numeral, rest] = /^([♭b♯#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(text) ?? [];
  if (!numeral) return null;
  const step = (STEPS[NUMERALS.indexOf(numeral.toUpperCase())] + ({ '♭': 11, b: 11, '♯': 1, '#': 1 }[sign] ?? 0)) % 12;
  // A small letter says that it is minor, unless the rest does
  const kind = numeral === numeral.toUpperCase() || /^(m(?!a)|dim|5|sus)/.test(rest) ? rest : `m${rest}`;
  const chord = findChords(`C${kind}`)[0];
  return chord ? { step, kind: chord.name.slice(1) } : null;
}

const writeNumeral = ({ step, kind }) => (kind.startsWith('m') && !kind.startsWith('maj') ? `${FLATS[step].toLowerCase()}${kind === 'm7♭5' ? kind : kind.slice(1)}` : `${FLATS[step]}${kind}`);

/** The bars of a progression over a root, such as 'E♭', as lists of the names of chords. */
export function chordsIn(chords, root) {
  return chords.split(' ').map((bar) => bar.split('-').flatMap((text) => {
    const read = readNumeral(text);
    if (!read) return [];
    return [noteOver(root, read.step) + read.kind];
  }));
}

/**
 * Reads what was typed, as chords in a key or as numerals, one for each bar, or some joined by a dash that share it.
 * Returns it in numerals, or { wrong }, the first thing that is not a chord.
 */
export function readProgression(text, tonic) {
  const bars = text.replaceAll(/\s*[-–]\s*/g, '-').split(/[\s|,]+/).filter(Boolean).slice(0, MOST);
  const read = [];
  for (const bar of bars) {
    const inside = [];
    for (const one of bar.split('-').filter(Boolean)) {
      const numeral = readNumeral(one);
      const chord = numeral || !/^[A-G]/.test(one) ? null : findChords(one)[0];
      if (!numeral && !chord) return { wrong: one };
      inside.push(writeNumeral(numeral ?? { step: (chord.tonic - tonic + 12) % 12, kind: chord.name.replace(/^[A-G][♯♭]?/, '') }));
    }
    if (inside.length) read.push(inside.slice(0, 4).join('-'));
  }
  return { chords: read.join(' ') };
}
