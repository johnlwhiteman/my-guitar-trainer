// Scales: finding them, naming their notes, and where they lie on a neck. A scale is { id, name, steps, group, genres },
// steps being its notes as half steps over the root, or one of the user's own, which has own as true and no genres.

import { noteName } from './notes.js';
import { GROUPS } from './scale-data.js';

const LETTERS = 'CDEFGAB';
const NATURALS = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_STEPS = [0, 2, 4, 5, 7, 9, 11]; // Of the degrees 1 to 7
const [NARROW, WIDE] = [4, 5]; // Frets that a hand covers, usually and at a stretch
const POSITIONS = 5;

export const SCALES = GROUPS.flatMap(([group, scales]) => scales.map(([name, steps, genres, also]) => ({
  id: `${group} ${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, group, also, genres: genres.split(', '), steps: steps.split(' ').map(Number),
})));

/** The kinds of music to choose scales by. */
export const SCALE_GENRES = [...new Set(SCALES.flatMap(({ genres }) => genres))].sort();
export const OWN_SCALES = 'My Custom Scales';

export const ownScale = ({ name, steps }) => ({ id: `own:${name}`, name, steps, own: true, group: OWN_SCALES, genres: [], also: '' });
/** The scale with an id, out of these and the user's own, or null. */
export const findScale = (id, own = []) => [...own, ...SCALES].find((scale) => scale.id === id) ?? null;

const plain = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '');

/**
 * The scales under their headings, as [heading, scales], with the user's own first: those with every word typed in their
 * names, headings or kinds of music, and for a genre, those that are common in that. OWN_SCALES as a genre is only the user's own.
 */
export function groupScales(own, { typed = '', genre = '' } = {}) {
  const words = plain(typed).split(' ').filter(Boolean);
  const fits = ({ name, group, genres, also }) => {
    const text = ` ${plain([name, group, ...genres, also].join(' '))}`;
    return words.every((word) => text.includes(` ${word}`));
  };
  const known = genre === OWN_SCALES ? [] : SCALES.filter(({ genres }) => !genre || genres.includes(genre));
  const groups = [[OWN_SCALES, genre && genre !== OWN_SCALES ? [] : own], ...GROUPS.map(([name]) => [name, known.filter(({ group }) => group === name)])];
  return groups.map(([name, scales]) => [name, scales.filter(fits)]).filter(([, scales]) => scales.length);
}

// ---------- Names ----------

/** What each note is called by its distance from the root, as { degree, sign }: 1 to 7, and 1 for a sharp or -1 for a flat. */
export function degreesOf(steps) {
  const has = (...some) => some.every((step) => steps.includes(step));
  return steps.map((step) => {
    if (step === 3 && has(4) && !has(1) && !has(2)) return { degree: 2, sign: 1 };
    if (step === 6 && !has(5) && (has(7) || has(2, 4))) return { degree: 4, sign: 1 };
    if (step === 8 && !has(7) && (has(9) || has(2, 4, 6))) return { degree: 5, sign: 1 };
    const natural = NATURAL_STEPS.indexOf(step);
    return natural >= 0 ? { degree: natural + 1, sign: 0 } : { degree: NATURAL_STEPS.indexOf(step + 1) + 1, sign: -1 };
  });
}

const signs = (sign) => ({ '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }[sign]);
/** Such as '♭3'. */
export const degreeNames = (steps) => degreesOf(steps).map(({ degree, sign }) => `${signs(sign)}${degree}`);

/** The names of the notes of a scale from a root, 0 being C, by their steps, as a Map. Each degree has a letter of its own. */
export function namesOf(steps, root) {
  const degrees = degreesOf(steps);
  const ways = [...LETTERS].flatMap((_, letter) => {
    const sign = ((root - NATURALS[letter] + 18) % 12) - 6;
    if (Math.abs(sign) > 1) return [];
    const names = steps.map((step, i) => {
      const at = (letter + degrees[i].degree - 1) % 7;
      const off = ((root + step - NATURALS[at] + 30) % 12) - 6;
      return { name: `${LETTERS[at]}${signs(off)}`, off };
    });
    return [{ names, cost: names.reduce((sum, { off }) => sum + Math.abs(off) + (Math.abs(off) > 1 ? 3 : 0), 0), flat: sign < 0 }];
  });
  const best = ways.reduce((a, b) => (b.cost < a.cost || (b.cost === a.cost && b.flat) ? b : a));
  return new Map(steps.map((step, i) => [step, best.names[i].name]));
}

/** The name of the note some half steps over a root, such as 'B♭' for 3 over 'G'. */
export function noteOver(root, step) {
  const letter = LETTERS.indexOf(root[0]);
  const tonic = NATURALS[letter] + ({ '♯': 1, '♭': -1 }[root[1]] ?? 0);
  const [{ degree }] = degreesOf([step]);
  const at = (letter + degree - 1) % 7;
  const off = ((tonic + step - NATURALS[at] + 30) % 12) - 6;
  return Math.abs(off) > 1 ? noteName(tonic + step, off > 0) : `${LETTERS[at]}${signs(off)}`;
}

/** The name of a scale with its root, such as 'E♭ Dorian'. */
export const fullName = ({ name, steps }, root) => `${namesOf(steps, root).get(0)} ${name}`;

// ---------- Places on the neck ----------

// Frets are counted from the capo, as in a tab
const neckOf = ({ strings, frets, capo = 0 }) => ({ strings: strings.map(({ midi }) => ({ midi: midi + capo })), frets: frets - capo });

const stepOf = (midi, root) => (((midi - root) % 12) + 12) % 12;

/** Every place where a scale is, as { string, fret, midi, step }. */
export const everywhere = ({ strings, frets }, steps, root) => strings.flatMap((open, string) => (
  Array.from({ length: frets + 1 }, (_, fret) => ({ string, fret, midi: open.midi + fret, step: stepOf(open.midi + fret, root) }))
    .filter(({ step }) => steps.includes(step))));

/** Whether every string is higher than the last, which those of a ukulele or a banjo are not. */
const climbs = ({ strings }) => strings.every(({ midi }, i) => !i || midi < strings[i - 1].midi);

/** Goes up the scale from the thickest string with a hand over the frets from low to high. Returns null if it does not reach. */
function climb({ strings }, steps, root, low, high) {
  const places = [];
  let string = strings.length - 1;
  let midi = strings[string].midi + low;
  while (string >= 0) {
    if (!steps.includes(stepOf(midi, root))) {
      midi++;
      continue;
    }
    const fretOn = (other) => midi - strings[other].midi;
    // On to the next string as soon as the hand reaches the note there
    while (string > 0 && fretOn(string - 1) >= low) string--;
    if (fretOn(string) > high) {
      if (string === 0) break;
      return null;
    }
    places.push({ string, fret: fretOn(string), midi, step: stepOf(midi, root) });
    midi++;
  }
  return strings.every((_, i) => places.some((place) => place.string === i)) ? places : null;
}

/** So many notes on each string, from one of the notes on the thickest. */
function perString({ strings }, steps, root, first, count) {
  const places = [];
  let midi = strings.at(-1).midi + first;
  for (let string = strings.length - 1; string >= 0; string--) {
    for (let n = 0; n < count; midi++) {
      if (!steps.includes(stepOf(midi, root))) continue;
      places.push({ string, fret: midi - strings[string].midi, midi, step: stepOf(midi, root) });
      n++;
    }
  }
  return places;
}

const span = (places) => Math.max(...places.map(({ fret }) => fret)) - Math.min(...places.map(({ fret }) => fret)) + 1;

/** Moves them by octaves to the lowest place on the neck, or returns null if they do not fit on it. */
function settle(places, frets) {
  const lowest = Math.min(...places.map(({ fret }) => fret));
  const by = -Math.floor(lowest / 12) * 12;
  const moved = places.map((place) => ({ ...place, fret: place.fret + by, midi: place.midi + by }));
  return moved.every(({ fret }) => fret <= frets) ? moved : null;
}

/** Five windows around the neck that need as little stretching as can be, as [low, high]. */
function windows(ready, steps, root) {
  const start = stepOf(root, ready.strings.at(-1).midi % 12); // The fret of the root on the thickest string
  const all = Array.from({ length: 12 }, (_, i) => {
    const low = start - 3 + i;
    for (let width = NARROW; width <= 7; width++) if (climb(ready, steps, root, low + 12, low + 11 + width)) return { low, width };
    return { low, width: 9 };
  });
  // Neighbours are two or three frets apart, and it comes around again after an octave
  const costOf = ({ width }) => (width <= WIDE ? width - NARROW : (width - NARROW) * 3);
  let best = null;
  const go = (chosen, at, cost) => {
    if (chosen.length === POSITIONS) {
      if (at === chosen[0] + 12 && (!best || cost < best.cost)) best = { chosen, cost };
      return;
    }
    if (at >= chosen[0] + 12) return;
    const next = [...chosen, at];
    for (const gap of [2, 3]) go(next, at + gap, cost + costOf(all[at % 12]));
  };
  for (const first of [0, 1, 2]) for (const gap of [2, 3]) go([first], first + gap, costOf(all[first]));
  return best.chosen.map((i) => ({ low: all[i % 12].low + (i >= 12 ? 12 : 0), width: all[i % 12].width })).map(({ low, width }) => [low + 12, low + 11 + width]);
}

const known = new Map();

/**
 * The ways to play a scale in one place on the neck, as { id, name, places }, from the lowest note up. There are five
 * positions, of which the first has the root under it on the thickest string, and for a scale of seven notes, seven with
 * three notes on each string. instrument is from setUp(), and frets are counted from its capo.
 */
export function positionsOf(instrument, steps, root) {
  const ready = neckOf(instrument);
  const key = `${ready.strings.map(({ midi }) => midi)} ${ready.frets} ${steps} ${root}`;
  if (!known.has(key)) known.set(key, findPositions(ready, steps, root));
  return known.get(key);
}

function findPositions(ready, steps, root) {
  const { strings, frets } = ready;
  const start = stepOf(root, strings.at(-1).midi % 12);
  const lay = (all, what) => all.flatMap((places, i) => {
    const settled = places && settle(places, frets);
    return settled ? [{ id: `${what}${i + 1}`, name: `Position ${i + 1}`, threes: what === 'three-', places: settled }] : [];
  });
  if (!climbs(ready)) { // Whatever is under the hand
    const five = [0, 2, 4, 7, 9].map((more) => {
      const low = (start + more) % 12;
      const seen = new Set();
      return everywhere(ready, steps, root).filter(({ fret }) => fret >= low && fret < low + NARROW)
        .sort((a, b) => a.midi - b.midi).filter(({ midi }) => !seen.has(midi) && seen.add(midi));
    }).filter((places) => places.length);
    return lay(five, '');
  }
  const twos = steps.length === 5 ? steps.map((step) => perString(ready, steps, root, start + step + 12, 2)) : [];
  let five = twos;
  if (!twos.length || twos.some((places) => span(places) > WIDE)) {
    const all = windows(ready, steps, root).map(([low, high]) => ({ low, places: climb(ready, steps, root, low, high) }));
    // The first is the one that the root is in, as near to its low end as can be
    const away = ({ low, places }) => (places ? (start - low + 48) % 12 : 99);
    const first = all.indexOf(all.reduce((a, b) => (away(b) < away(a) ? b : a)));
    five = [...all.slice(first), ...all.slice(0, first)].map(({ places }) => places);
  }
  const threes = steps.length === 7 ? steps.map((step) => perString(ready, steps, root, start + step + 12, 3)) : [];
  return [...lay(five, ''), ...lay(threes, 'three-')];
}

/** The places for a choice of position, which may not be there for every scale: { places, run }, run being what is played, from the lowest. */
export function placesFor(ready, steps, root, position) {
  const all = positionsOf(ready, steps, root);
  const chosen = all.find(({ id }) => id === position);
  if (chosen) return { places: chosen.places, run: chosen.places };
  return { places: everywhere(neckOf(ready), steps, root), run: all[0]?.places ?? [] };
}
