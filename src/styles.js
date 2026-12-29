// Kinds of shapes to play the chords of a song with.

import { findChords, movedName } from './chords.js';

const sounding = ({ frets }) => frets.flatMap((fret, string) => (fret === null ? [] : [string]));
const isMovable = ({ frets }) => !frets.includes(0);
// The first finger lies over all the strings that sound
const isBarre = (way) => way.barres.some(({ fret, from, to }) => fret === Math.min(...way.frets.filter((other) => other !== null)) && Math.min(from, to) === 0 && Math.max(from, to) === sounding(way).at(-1));

/** Each has name; fits(way), for which shapes it is for, if not all; and anyBass, whether the lowest note can be another than the root. */
export const STYLES = [
  { id: 'usual', name: 'Open Chords' },
  { id: 'barre', name: 'Barre Chords', fits: (way) => isMovable(way) && sounding(way).length >= 5 && isBarre(way) },
  { id: 'small', name: 'Top Four Strings', fits: (way) => isMovable(way) && sounding(way).every((string) => string < 4), anyBass: true },
];
export const findStyle = (id) => STYLES.find((style) => style.id === id) ?? STYLES[0];

// The open chords that everyone learns first, by their roots, on strings that are as far apart as in standard tuning
const OPEN = { C: ['', '7', 'maj7'], A: ['', '7', 'm', 'm7', 'maj7'], G: ['', '7', 'maj7'], E: ['', '7', 'm', 'm7', 'maj7'], D: ['', '7', 'm', 'm7', 'maj7'], B: ['7'] };
const BARRED = ['', '7', 'm', 'm7', 'maj7'];
const [LOWEST, APART] = [40, '5 4 5 5 5'];

/** How a chord is usually held where there are open strings: 'open', or with a 'barre', or null if there is no usual way. */
export function usualHold(name, { strings }) {
  if (strings.slice(1).map(({ midi }, i) => strings[i].midi - midi).join(' ') !== APART) return null;
  const [{ root, kind }] = findChords(movedName(name, LOWEST - strings.at(-1).midi));
  if (OPEN[root]?.includes(kind)) return 'open';
  return BARRED.includes(kind) ? 'barre' : null;
}

/** Which of STYLES a way to play a chord goes with, by its id. */
export const styleOf = (way) => STYLES.find(({ fits }) => fits?.(way))?.id ?? 'usual';
