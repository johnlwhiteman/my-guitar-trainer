// Guesses the key and the time signature of a tab from its notes. Each needs enough
// of them, and says null otherwise.

import { KEYS } from './key.js';
import { SIGNATURES, isBlank, pitchOf } from './tab.js';
import { bars } from './tab-time.js';

const ENOUGH = 8; // Notes
const sum = (list) => list.reduce((total, n) => total + n, 0);
const mean = (list) => (list.length ? sum(list) / list.length : 0);

/** The notes of a column that have a pitch, the highest string first. */
const pitches = (tab, column) => (tab.columns[column].cells ?? [])
  .flatMap((cell, string) => (cell && cell.fret !== 'x' ? [pitchOf(tab, cell, string)] : []));
/** The columns with something in them, barlines left out. */
const written = (tab) => tab.columns.flatMap((column, i) => (column.bar || isBlank(column) ? [] : [i]));

// ---------- The key ----------

// How well each note above the tonic fits, after David Temperley
const FITS = {
  major: [5, 2, 3.5, 2, 4.5, 4, 2, 4.5, 2, 3.5, 1.5, 4],
  minor: [5, 2, 3.5, 4.5, 2, 4, 2, 4.5, 3.5, 2, 3, 3.5],
};

export function canGuessKey(tab) {
  const notes = written(tab).flatMap((column) => pitches(tab, column));
  return notes.length >= ENOUGH && new Set(notes.map((midi) => midi % 12)).size >= 4;
}

/** The likely keys, best first: the best, and another if it is nearly as likely. */
export function guessKey(tab) {
  if (!canGuessKey(tab)) return null;
  const columns = written(tab).filter((column) => pitches(tab, column).length);
  const weights = Array(12).fill(0);
  columns.forEach((column, i) => {
    const long = Math.min(4, (columns[i + 1] ?? column + 2) - column);
    const notes = pitches(tab, column);
    for (const midi of notes) weights[midi % 12] += Math.sqrt(long) * (midi === Math.min(...notes) && notes.length > 1 ? 1.5 : 1);
  });
  const lowest = (column) => Math.min(...pitches(tab, column)) % 12;
  const [first, last] = [lowest(columns[0]), lowest(columns.at(-1))];
  const ranked = KEYS.map(({ id, tonic, minor }) => {
    const fits = FITS[minor ? 'minor' : 'major'];
    // Music tends to end on its tonic, and often starts there
    const ends = (last === tonic ? 0.12 : 0) + (first === tonic ? 0.06 : 0);
    return { id, score: correlation(weights, weights.map((_, pitch) => fits[(pitch - tonic + 12) % 12])) + ends };
  }).sort((a, b) => b.score - a.score);
  return ranked.filter(({ score }, i) => i === 0 || (i === 1 && ranked[0].score - score < 0.06)).map(({ id }) => id);
}

function correlation(a, b) {
  const [ma, mb] = [mean(a), mean(b)];
  const by = (x, y, mx, my) => sum(x.map((n, i) => (n - mx) * (y[i] - my)));
  return by(a, b, ma, mb) / Math.sqrt(by(a, a, ma, ma) * by(b, b, mb, mb) || 1);
}

// ---------- The time signature ----------

// How common each is, and how often a column is some part of an eighth note
const COMMON = { '4/4': 1, '3/4': 0.9, '6/8': 0.9, '5/4': 0.8, '7/8': 0.8, '2/4': 0.7, '12/8': 0.7, '9/8': 0.7, '6/4': 0.5, '3/8': 0.5, '7/4': 0.5 };
const COLUMNS = [[1, 1], [2, 0.8], [0.5, 0.7], [4, 0.5]]; // For each eighth note

export function canGuessSignature(tab) {
  const columns = written(tab);
  return columns.length >= ENOUGH && columns.at(-1) - columns[0] >= 11;
}

export function guessSignature(tab) {
  if (!canGuessSignature(tab)) return null;
  const closed = bars(tab).filter((bar) => bar.closed).map(({ columns }) => columns);
  // The first may be a short one that leads in
  const whole = closed.length > 1 && closed[0].length < closed[1].length ? closed.slice(1) : closed;
  const strengths = tab.columns.map((column, i) => strength(tab, i));
  const usable = whole.filter((columns) => columns.length > 1);
  const guesses = usable.length ? fromBars(usable, strengths) : fromRepeats(tab, strengths);
  return guesses.sort((a, b) => b.score - a.score)[0]?.id ?? null;
}

/** How much a column stands out: for its chord, a low note or an accent. */
function strength(tab, column) {
  const { cells, above } = tab.columns[column];
  const strings = cells?.flatMap((cell, string) => (cell ? [string] : [])) ?? [];
  if (!strings.length) return 0;
  return 1 + 0.4 * (strings.length - 1) + (strings.at(-1) >= cells.length - 2 ? 0.8 : 0) + (above.includes('>') ? 1.5 : 0);
}

/** Every signature with how many columns its bar would have: { id, length, beat, score }. */
const candidates = () => SIGNATURES.flatMap((id) => {
  const [beats, unit] = id.split('/').map(Number);
  const eighths = (beats * 8) / unit;
  const beat = unit === 8 ? (beats % 3 === 0 ? 3 : 1) : 2;
  return COLUMNS.map(([each, usual]) => ({ id, length: eighths * each, beat: beat * each, score: COMMON[id] * usual }));
}).filter(({ length, beat }) => Number.isInteger(length) && Number.isInteger(beat));

/** How much more there is on the beats than elsewhere. around has the strength of each place in a bar. */
function onBeats(around, beat) {
  const beats = around.filter((_, i) => i % beat === 0);
  const all = mean(around) || 1;
  return 0.5 + 0.35 * (mean(beats) / all) + 0.15 * (around[0] / all);
}

function fromBars(whole, strengths) {
  const counts = new Map();
  for (const { length } of whole) counts.set(length, (counts.get(length) ?? 0) + 1);
  const [usual] = [...counts].sort((a, b) => b[1] - a[1])[0];
  const same = whole.filter(({ length }) => length === usual);
  const around = Array.from({ length: usual }, (_, i) => mean(same.map((columns) => strengths[columns[i]])));
  // Bars often have some space left over at the end, which would make 4/4 look longer than it is
  const used = around.findLastIndex((n) => n > 0) + 1;
  const spare = usual - used <= usual / 4;
  return candidates().filter(({ id, length }) => length === usual || (id === '4/4' && spare && length < usual && length - used >= 0 && length - used <= 1))
    .map(({ id, length, beat, score }) => ({ id, score: score * (length === usual ? 1 : 0.9) * onBeats(around.slice(0, length), beat) }));
}

/** Without barlines, a bar is as long as what the music does again. */
function fromRepeats(tab, strengths) {
  const all = tab.columns.flatMap((column, i) => (column.bar ? [] : [i]));
  const columns = all.slice(all.indexOf(written(tab)[0]), all.indexOf(written(tab).at(-1)) + 1);
  const notes = columns.map((column) => new Set(pitches(tab, column)));
  const alike = (a, b) => {
    const both = [...a].filter((note) => b.has(note)).length;
    // Much the same, if not the same notes, when both are chords or both single notes
    return both / Math.max(a.size, b.size) || (a.size && b.size && (a.size > 1) === (b.size > 1) ? 0.3 : 0);
  };
  return candidates().filter(({ length }) => length >= 3 && columns.length >= length * 2 - 1).map(({ id, length, beat, score }) => {
    const pairs = columns.slice(length).map((_, i) => [notes[i], notes[i + length]]).filter(([a, b]) => a.size || b.size);
    const around = Array.from({ length }, (_, i) => mean(columns.filter((__, k) => k % length === i).map((column) => strengths[column])));
    return { id, score: score * onBeats(around, beat) * (0.3 + mean(pairs.map(([a, b]) => alike(a, b)))) };
  });
}
