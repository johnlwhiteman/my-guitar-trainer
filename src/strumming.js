// Strums the chords of a tab along with its notes.

import { bars, columnBeats, placeInBar } from './tab-time.js';
import { tabSteps } from './tab-steps.js';

// When to strum in a bar, in beats, and which way
const PATTERNS = {
  '2/4': [[0, 'D'], [0.5, 'D'], [1, 'D'], [1.5, 'U']],
  '3/4': [[0, 'D'], [1, 'D'], [1.5, 'U'], [2, 'D'], [2.5, 'U']],
  '4/4': [[0, 'D'], [1, 'D'], [1.5, 'U'], [2.5, 'U'], [3, 'D'], [3.5, 'U']],
  '6/8': [[0, 'D'], [1, 'U'], [1.5, 'D'], [2.5, 'U']],
  '9/8': [[0, 'D'], [1.5, 'D'], [2.5, 'U'], [3, 'D'], [4, 'U']],
};
// Other ways to strum, by the feel of a song
const FEELS = { reggae: { pattern: { '4/4': [[1, 'D'], [3, 'D']] }, length: 0.5 } }; // On the off-beat, and cut short
// How loud each string is, 1 being a note of the melody. Under that, a whole strum is a little softer than it
const LEVEL = 0.4;
const UNDER = 0.35;
const NEAR = 1e-6;

/** The strokes over a tab, as lists of { at, sign, chord } by column: how far through it each is, and what it strums. feel is one of FEELS, if any. */
export function strokesOf(tab, feel) {
  const pattern = FEELS[feel]?.pattern[tab.signature] ?? PATTERNS[tab.signature] ?? [[0, 'D']];
  const lengths = columnBeats(tab);
  const strokes = new Map();
  let chord = null;
  for (const { columns } of bars(tab)) {
    let time = placeInBar(tab, columns[0]);
    for (const column of columns) {
      chord = tab.columns[column].chord ?? chord;
      const end = time + lengths[column];
      const from = time;
      const inside = pattern.filter(([at]) => at > from - NEAR && at < end - NEAR);
      if (chord && inside.length) strokes.set(column, inside.map(([at, sign]) => ({ at: (at - from) / lengths[column], sign, chord })));
      time = end;
    }
  }
  return strokes;
}

/** One stroke down wherever the chord changes, and where the steps begin, in the form of strokesOf(). */
function changesOf(tab, first) {
  const strokes = new Map();
  let chord = null;
  tab.columns.forEach((column, i) => {
    const changes = column.chord && column.chord !== chord;
    chord = column.chord ?? chord;
    if (chord && (changes || i === first)) strokes.set(i, [{ at: 0, sign: 'D', chord }]);
  });
  return strokes;
}

/** Whether a note that is played is one of a strum. */
export const isStrum = ({ string }) => typeof string !== 'number';

/**
 * The steps of a tab, as from tabSteps(), with strums, and stroke, 'D' or 'U', where there is one. shapeOf(chord) is
 * how to play a chord. under is whether they go under the melody: softly, and only where the chord changes.
 */
export function strummedSteps(tab, range, shapeOf, feel, under = false) {
  const steps = tabSteps(tab, range);
  const strokes = under ? changesOf(tab, steps[0]?.column) : strokesOf(tab, feel);
  const split = steps.flatMap(({ column, beats, notes }) => {
    const here = strokes.get(column) ?? [];
    const cuts = [...new Set([0, ...here.map(({ at }) => at)])];
    return cuts.map((at, i) => ({
      column, beats: ((cuts[i + 1] ?? 1) - at) * beats, notes: at === 0 ? notes : [], stroke: here.find((stroke) => stroke.at === at),
    }));
  });
  return split.map(({ stroke, notes, ...step }, i) => {
    const shape = stroke && shapeOf(stroke.chord);
    if (!shape) return { ...step, notes }; // Or nobody knows how it is played
    const next = split.findIndex((other, k) => k > i && other.stroke);
    const length = Math.min((!under && FEELS[feel]?.length) || Infinity, split.slice(i, next < 0 ? undefined : next).reduce((sum, { beats }) => sum + beats, 0));
    const played = shape.midis.flatMap((midi, string) => (midi === null ? [] : [{ midi, string }]));
    if (stroke.sign === 'D') played.reverse(); // Down from the thickest
    // On strings of its own, as if somebody else strummed
    return { ...step, stroke: stroke.sign, notes: [...notes, ...played.map(({ midi, string }, delay) => ({ string: `strum ${string}`, midi, length, level: under ? UNDER : LEVEL, delay, legato: false }))] };
  });
}
