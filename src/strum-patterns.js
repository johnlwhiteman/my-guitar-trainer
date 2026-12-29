// Strumming patterns: what they are made of, how they are written and played, and a library of common ones.
//
// A pattern is { name, genre, signature, parts, bpm, slots }. Each beat of its bars has as many slots as parts says, and each
// slot is a word: a stroke, D for down, U for up, B for only the lowest string, or R for a rest, and then its marks, if any. A
// slot in which nothing is done, so that what sounds goes on, is a dot.

import { SIGNATURES } from './tab.js';

export const OWN_STRUMS = 'My Custom Strumming Patterns';
export const STRUM_NAME = 40;
export const EMPTY = '.';
/** What can be done in a slot, by its letter. */
export const STROKES = { D: 'Down', U: 'Up', B: 'Bass Note', R: 'Rest' };
/** What a stroke can have, by how it is kept. */
export const MARKS = { x: 'Mute', p: 'Palm Mute', '>': 'Accent', '(': 'Soft', s: 'Short' };
export const PARTS = [1, 2, 3, 4]; // Slots to a beat
export const MOST_BARS = 4;

/** A slot as { stroke, marks }, stroke being '' if nothing is done. */
export const readSlot = (slot) => (slot === EMPTY ? { stroke: '', marks: [] } : { stroke: slot[0], marks: [...slot.slice(1)] });
const writeSlot = ({ stroke, marks }) => (stroke ? stroke + (stroke === 'R' ? '' : Object.keys(MARKS).filter((mark) => marks.includes(mark)).join('')) : EMPTY);
const isSlot = (slot) => slot === EMPTY || (slot[0] in STROKES && [...slot.slice(1)].every((mark) => mark in MARKS));

const beatsOf = (signature) => signature.split('/').map(Number);
/** How many slots there are in a bar. */
export const inBar = ({ signature, parts }) => beatsOf(signature)[0] * parts;
/** How long a slot is, in quarter notes. */
export const slotLength = ({ signature, parts }) => 4 / beatsOf(signature)[1] / parts;
export const barCount = (pattern) => pattern.slots.length / inBar(pattern);

/** What is counted at each slot of a bar: 1 e & a. */
export function countAt({ signature, parts }, i) {
  const part = i % parts;
  return part ? { 2: ['&'], 3: ['&', 'a'], 4: ['e', '&', 'a'] }[parts][part - 1] : String((i % inBar({ signature, parts })) / parts + 1);
}

/** The way that a hand which keeps moving goes at a slot. */
export function usualStroke({ signature, parts }, i) {
  const [, unit] = beatsOf(signature);
  if (unit === 8 && parts === 1) return (i % inBar({ signature, parts })) % 3 === 1 ? 'U' : 'D';
  const part = i % parts;
  return parts === 3 ? (part === 0 ? 'D' : 'U') : part % 2 ? 'U' : 'D';
}

const withSlots = (pattern, at, change) => ({ ...pattern, slots: pattern.slots.map((slot, i) => (at.includes(i) ? writeSlot(change(readSlot(slot), i)) : slot)) });

/** With a stroke in some slots, or nothing in them for ''. Marks that are there stay. */
export const withStroke = (pattern, at, stroke) => withSlots(pattern, at, ({ marks }) => ({ stroke, marks: stroke && stroke !== 'R' ? marks : [] }));

/** With a mark on some slots, or without it if all of them have it. Where there is no stroke, it comes with the usual one. */
export function withMark(pattern, at, mark) {
  const inUse = at.filter((i) => !['', 'R'].includes(readSlot(pattern.slots[i]).stroke));
  const some = inUse.length ? inUse : at;
  const all = some.every((i) => readSlot(pattern.slots[i]).marks.includes(mark));
  // It is not both louder and softer
  const against = { '>': '(', '(': '>', x: 'p', p: 'x' }[mark];
  return withSlots(pattern, some, ({ stroke, marks }, i) => ({
    stroke: ['', 'R'].includes(stroke) ? usualStroke(pattern, i) : stroke, marks: all ? marks.filter((other) => other !== mark) : [...marks.filter((other) => other !== against), mark],
  }));
}

/** The pattern with another signature, slots to a beat, or number of bars. What is in it stays at its time, or as near as can be. */
export function reshaped(pattern, { signature = pattern.signature, parts = pattern.parts, bars = barCount(pattern) }) {
  const after = { ...pattern, signature, parts };
  const [was, size] = [inBar(pattern), inBar(after)];
  const slots = Array(bars * size).fill(EMPTY);
  pattern.slots.forEach((slot, i) => {
    const at = Math.round(((i % was) * slotLength(pattern)) / slotLength(after));
    const bar = Math.floor(i / was);
    if (slot !== EMPTY && bar < bars && at < size && slots[bar * size + at] === EMPTY) slots[bar * size + at] = slot;
  });
  return { ...after, slots };
}

/** A pattern from what was saved, or null if it is damaged. slots can be written as one text, with | between bars. */
export function readPattern({ name, genre, signature, parts, bpm, slots } = {}) {
  const list = typeof slots === 'string' ? slots.split(/[\s|]+/).filter(Boolean) : [];
  if (!SIGNATURES.includes(signature) || !PARTS.includes(parts) || !list.length || !list.every(isSlot)) return null;
  const bars = list.length / inBar({ signature, parts });
  if (!Number.isInteger(bars) || bars > MOST_BARS) return null;
  return { name, genre, signature, parts, bpm: Number.isInteger(bpm) && bpm >= 30 && bpm <= 250 ? bpm : 100, slots: list.map((slot) => writeSlot(readSlot(slot))) };
}

/** Its slots as one text, as they are kept. */
export const slotsText = ({ slots }) => slots.join(' ');

// ---------- Playing ----------

const SHORT = 0.45; // Of a slot
const SCRATCHED = 0.1; // Quarter notes that a muted strum lasts, at most
const vary = (by) => (Math.random() * 2 - 1) * by;
// How a hand meets the strings, from the first one that it meets: how loud each is, 1 being a note by itself, how long it takes
// over all six, in seconds, and how much brighter the first and last are than usual, in decibels
const DOWN = { levels: [0.75, 0.78, 0.75, 0.69, 0.62, 0.54], across: 0.042, bright: [-2.5, 1.5], skip: 0.004 };
const UP = { levels: [0.62, 0.58, 0.48, 0.3, 0.15, 0], across: 0.027, bright: [2, -1], skip: 0.013 }; // Lighter and quicker, and it hardly gets to the thick ones
const [LOUD, SOFT] = [1.45, 0.5]; // Times that
const FIFTH = 7; // Half steps

/** The string that the thumb or pick goes to for a bass note: the lowest, and every other time the one that has the fifth, or else the next. */
function bassOf(strings, isOther) {
  const lowest = strings.at(-1);
  if (!isOther || strings.length < 3) return lowest;
  const others = strings.slice(-3, -1).toReversed();
  return others.find(({ midi }) => (midi - lowest.midi + 24) % 12 === FIFTH) ?? others[0];
}

/** The strings that a stroke meets, in the order that it does, each as a note for the player. No two strokes are the same. */
function brushed(strings, stroke, marks, isOther) {
  const [isLoud, isSoft, mute, palm] = ['>', '(', 'x', 'p'].map((mark) => marks.includes(mark));
  const force = (isLoud ? LOUD : isSoft ? SOFT : 1) * (1 + vary(0.08));
  const more = isLoud ? 2 : isSoft ? -4 : 0; // Harder is also brighter
  const make = ({ midi, string }, level, wait, bright, skip) => ({
    midi, string, level: level * force * (1 + vary(0.09)), delay: 0, legato: false,
    hand: { wait, bright: bright + more, cents: vary(3) - (mute ? 60 + Math.random() * 90 : 0), pan: (string / 5 - 0.5) * -0.24 + vary(0.03), skip: mute ? 0 : skip + Math.random() * 0.004, mute, palm },
  });
  // With a hand on the strings there are no notes, but only the pick that goes over them
  if (mute && stroke !== 'B') {
    const level = (stroke === 'D' ? 1 : 0.8) * (isLoud ? 1.35 : isSoft ? 0.55 : 1) * (1 + vary(0.12));
    return [{ string: 'scratch', level, delay: 0, scratch: { way: stroke === 'D' ? 'down' : 'up', bright: more } }];
  }
  if (stroke === 'B') return [make(bassOf(strings, isOther), 0.95, vary(0.004), -1, 0.001)];
  const { levels, across, bright, skip } = stroke === 'D' ? DOWN : UP;
  const met = stroke === 'D' ? strings.toReversed() : strings;
  const time = across * (isLoud ? 0.75 : isSoft ? 1.3 : 1) * (1 + vary(0.15));
  const late = vary(0.005);
  return met.flatMap((note, i) => {
    const part = met.length > 1 ? i / (met.length - 1) : 0;
    // One that is only grazed now and then
    const level = levels[Math.round(part * (levels.length - 1))] * (i && Math.random() < 0.08 ? 0.5 : 1);
    if (level < 0.05 || (stroke === 'U' && level * Math.random() < 0.02)) return [];
    // It speeds up on its way, and is on the beat about a third of the way over
    const wait = time * (part ** 0.85 - 0.3) + late + vary(0.0012);
    return [make(note, level, wait, bright[0] + (bright[1] - bright[0]) * part, skip)];
  });
}

/**
 * The steps to play, as from tabSteps(), a column being a slot. part is { from, to }, or null for all of them, and midis what
 * each string of the chord sounds, from string 1, null for one that is not played. What is strummed rings on, also the strings that
 * the next stroke does not meet, until they are muted, or there is a rest or the end of a short stroke.
 */
export function strumSteps(pattern, part, midis, backwards = false) {
  const { from, to } = part ?? { from: 0, to: pattern.slots.length - 1 };
  const order = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (backwards) order.reverse();
  const beats = slotLength(pattern);
  const strings = midis.flatMap((midi, string) => (midi === null ? [] : [{ midi, string }])); // From the highest
  const slots = order.map((column) => readSlot(pattern.slots[column]));
  /** How long what is struck at a slot sounds, in slots. It may be played over and over, so it goes on from the end to the beginning. */
  const ringsFrom = (i) => {
    for (let away = 0; away <= slots.length; away++) {
      const { stroke, marks } = slots[(i + away) % slots.length];
      if (away && (stroke === 'R' || marks.includes('x'))) return away;
      if (marks.includes('s')) return away + SHORT;
    }
    return Infinity;
  };
  const size = inBar(pattern);
  return order.map((column, i) => {
    const { stroke, marks } = slots[i];
    if (!stroke || stroke === 'R') return { column, beats, notes: [], ...(stroke ? { stroke } : {}) };
    const before = pattern.slots.slice(column - (column % size), column).filter((slot) => slot[0] === 'B').length;
    const length = ringsFrom(i) * beats;
    return { column, beats, stroke, notes: brushed(strings, stroke, marks, before % 2 === 1).map((note) => ({ ...note, length: note.scratch ? Math.min(length, SCRATCHED) : length })) };
  });
}

/** Whether there is an "and" between two slots, as they are whole beats. */
export const saysBetween = ({ signature, parts }) => parts === 1 && beatsOf(signature)[1] === 4;

/**
 * What to say at each slot of some steps from strumSteps(): the word for it, or null for nothing. withAnd is whether that is "and" where
 * there is no stroke, though between sixteenths, of four to a beat, only at every other one, as there is no time for more.
 */
export const wordsFor = (pattern, steps, withAnd = false) => steps.map(({ column }) => {
  const { stroke, marks } = readSlot(pattern.slots[column]);
  const hasTime = pattern.parts < 4 || (column % pattern.parts) % 2 === 0;
  return !stroke ? (withAnd && hasTime ? 'and' : null) : stroke !== 'R' && marks.includes('x') ? 'mute' : { D: 'down', U: 'up', B: 'bass', R: 'rest' }[stroke];
});

// ---------- The library ----------

const make = (genre, signature, parts, bpm, all) => Object.entries(all).map(([name, slots]) => ({
  ...readPattern({ name, genre, signature, parts, bpm, slots }), id: `${genre} ${name} ${signature}`.toLowerCase().replaceAll(' ', '-'),
}));

/** Ways of strumming that belong to nobody, by genre and signature. */
export const STRUMS = [
  ...make('Folk', '4/4', 1, 90, { 'Down on Every Beat': 'D D D D' }),
  ...make('Folk', '4/4', 2, 100, {
    'Down, Down Up': 'D . D U D . D U',
    'Campfire Strum': 'D . D U . U D U',
    'Down Up All the Way': 'D U D U D U D U',
    'Half and Half': 'D . . . D U D U',
  }),
  ...make('Folk', '3/4', 2, 100, { 'Simple Waltz': 'D . D . D .', 'Waltz, Down Up at the End': 'D . D . D U', 'Flowing Waltz': 'D . D U D U' }),
  ...make('Folk', '2/4', 2, 100, { March: 'D . D U', Polka: 'B . D .' }),
  ...make('Folk', '6/8', 1, 180, { 'Gentle Six': 'D . . D . .', 'Down, Down Up in Six': 'D . U D . U' }),
  ...make('Country', '4/4', 2, 110, {
    'Boom Chuck': 'B . D . B . D .',
    'Boom Chicka': 'B . D U B . D U',
    'Boom Chuck, Short': 'B . Ds> . B . Ds> .',
  }),
  ...make('Country', '4/4', 4, 100, { 'Train Beat': 'Dx Ux D> Ux Dx Ux D> Ux Dx Ux D> Ux Dx Ux D> U' }),
  ...make('Country', '3/4', 2, 110, { 'Country Waltz': 'B . D . D .', 'Country Waltz with Ups': 'B . D U D U' }),
  ...make('Country', '2/4', 2, 100, { 'Two-Step': 'B . D U' }),
  ...make('Bluegrass', '4/4', 2, 180, {
    'Bluegrass Boom Chuck': 'B . Ds> . B . Ds> .',
    'Boom Chuck with Ups': 'B . D> U B . D> U',
    'Boom Chuck, Up at the End': 'B . D> . B . D> U',
    'Driving Bluegrass': 'B U D> U B U D> U',
    'Offbeat Chop': 'R . Dx> . R . Dx> .',
    'Pushed Bluegrass': 'B . D> U . U D> U',
    'Walk to the Next Chord': 'B . D> . B . D> U | B . D> . B . B .',
  }),
  ...make('Bluegrass', '2/4', 2, 110, { 'Fast Two': 'B D> B D>', 'Hoedown Shuffle': 'D> . D U' }),
  ...make('Bluegrass', '2/4', 4, 100, { 'Fiddle Tune Backup': 'B . D> U B . D> U' }),
  ...make('Bluegrass', '3/4', 2, 140, { 'Bluegrass Waltz': 'B . D> . D .', 'Bluegrass Waltz with Ups': 'B . D> U D U' }),
  ...make('Pop and Rock', '4/4', 2, 110, {
    'Driving Eighths': 'D D D D D D D D',
    'Backbeat Eighths': 'D D D> D D D D> D',
    'Palm-Muted Eighths': 'Dp Dp Dp Dp Dp Dp Dp Dp',
    'Off the Beat': 'D . D U . U . U',
    'Muted Backbeat': 'D . Dx U . U Dx U',
    'Rock Ballad': 'D . . U . U D U',
  }),
  ...make('Pop and Rock', '4/4', 4, 80, {
    'Sixteenth-Note Pop': 'D . . . D . D U . U D U D . D U',
    'Slow Sixteenths': 'D . D U D . D U D . D U D U D U',
  }),
  ...make('Pop and Rock', '6/8', 1, 150, { 'Six-Eight Ballad': 'D . D D U D', 'Six-Eight with Backbeat': 'D . U D> . U' }),
  ...make('Pop and Rock', '12/8', 1, 180, { 'Twelve-Eight Ballad': 'D . . D> . U D . . D> . U' }),
  ...make('Pop and Rock', '5/4', 2, 110, { 'Three and Two': 'D> . D U D . D> . D U' }),
  ...make('Pop and Rock', '7/4', 2, 110, { 'Four and Three': 'D> . D U D . D U D> . D U D .' }),
  ...make('Pop and Rock', '7/8', 1, 200, { 'Two, Two and Three': 'D> U D> U D> U D' }),
  ...make('Pop and Rock', '6/4', 2, 110, { 'Slow Six': 'D . D U D . D> . D U D U' }),
  ...make('Blues', '4/4', 3, 100, {
    Shuffle: 'D . U D . U D . U D . U',
    'Shuffle with Muted Backbeat': 'D . U Dx . U D . U Dx . U',
    'Palm-Muted Shuffle': 'Dp . Dp D>p . Dp Dp . Dp D>p . Dp',
  }),
  ...make('Blues', '12/8', 1, 150, { 'Slow Blues': 'D . . D . U D . . D . U', 'Slow Blues, Full': 'D . U D> . U D . U D> U D' }),
  ...make('Reggae and Ska', '4/4', 2, 120, { 'Two and Four': 'R . Ds . R . Ds .', 'Ska Upstrokes': 'R Us R Us R Us R Us' }),
  ...make('Reggae and Ska', '4/4', 4, 75, { 'Double Chop': 'R . . . Ds . Us . R . . . Ds . Us .' }),
  ...make('Funk', '4/4', 4, 95, {
    'Sixteenth Scratch': 'Dx Ux Dx Ux D> Ux Dx Ux Dx Ux Dx Ux D> Ux Dx Ux',
    'On the One': 'Ds> . Dx Ux Dx Us Dx Ux Dx Ux Ds Us Dx Ux Dx Us',
    'Off-Beat Funk': 'Dx Ux Ds Ux Dx Ux Ds Ux Dx Ux Ds Ux Dx Ux Ds U',
  }),
  ...make('Latin', '4/4', 2, 120, {
    'Bossa Nova': 'D . . U . . D . | . . D . . U . .',
    'Son Clave': 'D . . U . . D . | . . D . D . . .',
    Tango: 'Ds> . Ds . Ds> . Ds .',
    Cumbia: 'B . Ds U B . Ds U',
  }),
  ...make('Latin', '2/4', 4, 80, { Samba: 'D . . U . . D U' }),
  ...make('Jazz', '4/4', 1, 140, { 'Four to the Bar': 'Ds Ds> Ds Ds>' }),
  ...make('Jazz', '4/4', 2, 130, { Charleston: 'Ds . . Us . . . .' }),
  ...make('Jazz', '4/4', 3, 120, { 'Swing Eighths': 'D . U D> . U D . U D> . U' }),
  ...make('Jazz', '3/4', 2, 140, { 'Jazz Waltz': 'D . . U . .' }),
  ...make('Celtic', '4/4', 2, 180, { Reel: 'D> U D U D> U D U' }),
  ...make('Celtic', '6/8', 1, 240, { Jig: 'D> U D D> U D' }),
  ...make('Celtic', '9/8', 1, 240, { 'Slip Jig': 'D> U D D> U D D> U D' }),
  ...make('Celtic', '3/8', 1, 200, { 'Three-Eight': 'D> U D' }),
];

export const STRUM_GENRES = [...new Set(STRUMS.map(({ genre }) => genre))];

/** One of the user's own, as it is saved, in the form of those in the library, or null if it is damaged. */
export function ownStrum(saved) {
  const read = readPattern(saved);
  return read && { ...read, id: `own:${saved.name.toLowerCase()}`, own: true };
}

/** Lists of [heading, patterns], those of the user first, with only what goes with what was typed, a genre and a signature, '' being for any. */
export function groupStrums(own, { typed = '', genre = '', signature = '' } = {}) {
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (heading) => (pattern) => (!signature || pattern.signature === signature)
    && words.every((word) => `${pattern.name} ${heading} ${pattern.genre} ${pattern.signature}`.toLowerCase().includes(word));
  const mine = own.filter((pattern) => !genre || genre === OWN_STRUMS || pattern.genre === genre).filter(fits(OWN_STRUMS));
  const groups = STRUM_GENRES.filter((name) => !genre || name === genre).map((name) => [name, STRUMS.filter((pattern) => pattern.genre === name).filter(fits(name))]);
  return [[OWN_STRUMS, mine], ...groups].filter(([, patterns]) => patterns.length);
}
