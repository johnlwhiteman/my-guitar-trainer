// The tracks of ear training. Each has a title; ask, the question; answers, as { id, name, picture, title };
// words, what may be said for each; typed(text), the answer that was typed, if it can be; keys, for each key
// that answers; and next(level), something to play: { answer, sounds, from, about }. sounds are lists of notes
// that sound together, one list after the other, and once the one at from is heard it can be answered. about is
// what it was, for afterwards. grows is whether it gets harder with right answers.

import { CHORD_LISTS, chordToName, nameOfType, readType, wordsFor } from './chord-types.js';
import { WORDS, pair } from './higher-lower.js';

const chordTrack = (title, symbols) => ({
  title,
  ask: 'What type of chord is it?',
  answers: symbols.map((symbol) => ({ id: symbol, name: nameOfType(symbol) })),
  words: wordsFor(symbols),
  typed: (text) => readType(text, symbols),
  keys: {},
  next: () => {
    const { answer, name, notes } = chordToName(symbols);
    return { answer, sounds: [notes], from: 0, about: name };
  },
});

export const TRACKS = {
  'ear-notes': {
    title: 'Track 1: Higher or Lower',
    ask: 'Is the second note lower, the same or higher?',
    answers: [
      { id: 'lower', name: 'Lower', title: 'Down arrow', picture: 'M12 4V20M5 13L12 20L19 13' },
      { id: 'same', name: 'Same', title: 'Right arrow or =', picture: 'M4 9H20M4 15H20' },
      { id: 'higher', name: 'Higher', title: 'Up arrow', picture: 'M12 20V4M5 11L12 4L19 11' },
    ],
    words: WORDS,
    keys: { ArrowDown: 'lower', ArrowUp: 'higher', ArrowRight: 'same', '=': 'same' },
    grows: true,
    next: (level) => {
      const { first, second, answer } = pair(level);
      return { answer, sounds: [[first], [second]], from: 1, about: null };
    },
  },
  'ear-basic': chordTrack('Track 2: Chord Types, Basic', CHORD_LISTS.basic),
  'ear-intermediate': chordTrack('Track 3: Chord Types, Intermediate', CHORD_LISTS.intermediate),
  'ear-hard': chordTrack('Track 4: Chord Types, Hard', CHORD_LISTS.hard),
};
