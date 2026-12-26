// Track 1 of ear training: which two notes to play, and how hard to make it.

export const ANSWERS = ['lower', 'same', 'higher'];
/** What may be said for each answer. */
export const WORDS = new Map([
  ['lower', 'lower'], ['low', 'lower'], ['down', 'lower'], ['same', 'same'], ['equal', 'same'], ['higher', 'higher'], ['high', 'higher'], ['up', 'higher'],
]);

/** How far apart the notes of each level are, in semitones: at least, and at most. */
export const LEVELS = [[14, 24], [11, 18], [8, 14], [6, 11], [5, 8], [3, 6], [2, 4], [2, 3], [1, 2], [1, 1]];
const [LOWEST, HIGHEST] = [40, 88];
const SAME = 0.2; // How often both notes are the same
const UP = 4; // Right answers in a row that lead to the next level
const DOWN = 2; // Wrong ones in a row that lead back

/** Two notes to compare, as { first, second, answer }. random gives numbers from 0 to 1. */
export function pair(level, random = Math.random) {
  const between = (from, to) => from + Math.floor(random() * (to - from + 1));
  const first = between(LOWEST, HIGHEST);
  if (random() < SAME) return { first, second: first, answer: 'same' };
  const [least, most] = LEVELS[level - 1];
  const apart = between(least, most);
  // Away from the end that is too near
  const up = first + apart > HIGHEST ? false : first - apart < LOWEST || random() < 0.5;
  return { first, second: up ? first + apart : first - apart, answer: up ? 'higher' : 'lower' };
}

/** How it is going, after an answer: { level, right, wrong }, the last two being in a row. */
export function after({ level, right, wrong }, correct) {
  if (correct) return right + 1 >= UP && level < LEVELS.length ? { level: level + 1, right: 0, wrong: 0 } : { level, right: right + 1, wrong: 0 };
  return wrong + 1 >= DOWN && level > 1 ? { level: level - 1, right: 0, wrong: 0 } : { level, right: 0, wrong: wrong + 1 };
}
