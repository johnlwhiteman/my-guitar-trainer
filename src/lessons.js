// Lessons for the picking hand: fingerpicking and strumming, from the simplest on. Each is a pattern that goes on over some chords, one to a bar.

import { readSlot, strumSteps } from './strum-patterns.js';
import { ABOVE, newNote, newTab, tabInstrument } from './tab.js';

export const LEVELS = ['Basic', 'Intermediate', 'Advanced'];

/** How the chords are held, from string 6 to string 1. These are the usual ones, in standard tuning. */
export const SHAPES = {
  C: 'x32010', G: '320003', D: 'xx0232', A: 'x02220', E: '022100', F: '133211', Am: 'x02210', Em: '022000', Dm: 'xx0231',
  G7: '320001', C7: 'x32310', D7: 'xx0212', A7: 'x02020', E7: '020100', B7: 'x21202', Am7: 'x02010', Em7: '022030', Dm7: 'xx0211',
  Cmaj7: 'x32000', Fmaj7: 'xx3210', Gmaj7: '320002', Cadd9: 'x32030',
};

/** A shape as a way to play a chord, from string 1: { frets, first }. */
export const wayTo = (name) => ({ frets: [...SHAPES[name]].reverse().map((fret) => (fret === 'x' ? null : Number(fret))), first: 1 });

const make = (level, all) => Object.entries(all).map(([name, [signature, parts, bpm, pattern, chords, about, key = '']]) => ({
  id: `${level} ${name}`.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-'), level, name, signature, parts, bpm, pattern, chords: chords.split(' '), about, key,
}));

// ---------- Fingerpicking ----------

// What is played in each slot, of which there are as many to a beat as is said, and nothing for a dot. p is the thumb on the lowest string of the
// chord, and P on another one, i, m and a the fingers on strings 3, 2 and 1. A number after any of them is another string. n and N are the same as p and P,
// but with a pick that is held by the thumb and index finger, which leaves m and a.
export const PICKING = [
  ...make('Basic', {
    'Thumb Alone': ['4/4', 1, 70, 'p p p p', 'Em Am Em Am', 'Let the thumb play the lowest string of the chord on every beat.', 'Em'],
    'One Finger at a Time': ['4/4', 1, 70, 'p i m a', 'C G C G', 'Rest the index, middle and ring fingers on strings 3, 2 and 1. Each one stays on its own string.', 'C'],
    'Arpeggio Up and Down': ['3/4', 2, 60, 'p i m a m i', 'Am Em Am Em', 'Go up to the ring finger and back down, as evenly as you can.', 'Am'],
    'Thumb and Three Fingers': ['4/4', 1, 70, 'p ima p ima', 'G C D G', 'After the thumb, pull all three fingers together toward the palm.', 'G'],
    'Arpeggio Down': ['4/4', 1, 70, 'p a m i', 'Am F C G', 'After the thumb, start with the ring finger and come back toward the thicker strings.', 'Am'],
    'Slow Waltz': ['3/4', 1, 90, 'p ima ima', 'C F G C', 'Play the thumb a little louder than the fingers after it.', 'C'],
    'Two Thumb Notes': ['4/4', 1, 80, 'p P p P', 'C G Am Em', 'Move the thumb between two strings without looking at it.', 'C'],
    'Pinch': ['4/4', 1, 70, 'pa m pa m', 'G Em C D', 'Squeeze the thumb and the ring finger together, so that both strings sound at once.', 'G'],
    'Thumb, Then a Roll': ['4/4', 2, 60, 'p i m i a i m i', 'C Am F G', 'Keep the index finger going between the other two.', 'C'],
    'Thumb and Index': ['4/4', 1, 75, 'p i P i', 'C G Am G', 'Only two fingers, one after the other. The thumb does the moving.', 'C'],
    'Arpeggio with Two Fingers': ['4/4', 1, 75, 'p i m i', 'G Em C D', 'Index on string 3 and middle on string 2, there and back.', 'G'],
    'Pinch with Two Fingers': ['4/4', 1, 75, 'pm i pm i', 'C F C G', 'The thumb and the middle finger sound at once, and the index finger answers.', 'C'],
    'Waltz with Two Fingers': ['3/4', 1, 90, 'p im im', 'G C D G', 'The thumb on one, both fingers together on two and three.', 'G'],
    'Pick, Then Two Fingers': ['4/4', 1, 70, 'n m3a2 N m3a2', 'C G Am G', 'Hold the pick as always. Pluck strings 3 and 2 with the middle and ring fingers.', 'C'],
    'Pick and One Finger': ['4/4', 1, 75, 'n m3 N m3', 'Em Am Em Am', 'Downstrokes with the pick, and the middle finger on string 3 in between.', 'Em'],
    'Arpeggio with a Pick': ['4/4', 1, 70, 'n m3 a2 m3', 'G Em C D', 'Pick, middle, ring, middle. Try to have all of them equally loud.', 'G'],
    'Waltz with a Pick': ['3/4', 1, 90, 'n m3a2 m3a2', 'D G A D', 'The pick on one, and the fingers on two and three.', 'D'],
  }),
  ...make('Intermediate', {
    'Arpeggio in Eighths': ['4/4', 2, 80, 'p i m a P i m a', 'C G Am F', 'The thumb comes back halfway through the bar on another string.', 'C'],
    'Ballad': ['4/4', 2, 80, 'p i m a m i m i', 'G Em C D', 'Let every note ring until the chord changes.', 'G'],
    'Arpeggio in Six-Eight': ['6/8', 1, 140, 'p i m a m i', 'Am C D F', 'Count six, and lean a little on one and four.', 'Am'],
    'Pinch and Roll': ['4/4', 2, 80, 'pa i m i Pa i m i', 'D A G D', 'Pinch on one and three. The index and middle fingers fill in.', 'D'],
    'Forward Roll': ['4/4', 2, 90, 'p i m p i m p i', 'G C G D', 'Groups of three over four beats, so that the thumb moves off the beat.', 'G'],
    'Backward Roll': ['4/4', 2, 85, 'pa m i a m i a m', 'C F C G', 'The same the other way around, from the ring finger down.', 'C'],
    'Country Bass': ['4/4', 2, 90, 'p . ima . P . ima .', 'C G G C', 'Keep the fingers short and the bass long.', 'C'],
    'Travis Picking, Step 1': ['4/4', 2, 80, 'p . P i p . P i', 'C G Am G', 'The thumb never stops. Add the index finger after the second and the fourth beat.', 'C'],
    'Travis Picking, Step 2': ['4/4', 2, 80, 'p m P i p m P i', 'C G Am G', 'Now the middle finger fills the other gaps.', 'C'],
    'Travis Picking, Step 3': ['4/4', 2, 80, 'pm . P i p m P i', 'C Am F G', 'Start each bar with a pinch, and leave room after it.', 'C'],
    'Banjo Roll: Forward': ['4/4', 2, 90, 'i2 m1 p i2 m1 p i2 m1', 'G C G D', 'Index, middle, thumb, over and over. The order never changes, but the beat falls on another finger each time.', 'G'],
    'Banjo Roll: Backward': ['4/4', 2, 90, 'm1 i2 p m1 i2 p m1 i2', 'G C G D', 'Middle, index, thumb. Lean on the first note of the bar to keep your place.', 'G'],
    'Banjo Roll: Forward and Backward': ['4/4', 2, 85, 'p3 i2 m1 p m1 i2 p3 m1', 'G Em C D', 'Forward for half of the bar, and back for the rest.', 'G'],
    'Banjo Roll: Alternating Thumb': ['4/4', 2, 90, 'p3 i2 p m1 p4 i2 p m1', 'G C D G', 'The thumb plays every other note, each time on another string.', 'G'],
    'Two-Finger Arpeggio in Six-Eight': ['6/8', 1, 140, 'p i m P i m', 'Am G F E', 'Two groups of three, with the thumb at the start of each.', 'Am'],
    'Arpeggio in Eighths with a Pick': ['4/4', 2, 80, 'n m3 a2 m3 N m3 a2 m3', 'C G Am F', 'Keep the pick hand still. Only the fingertips move.', 'C'],
    'Pinch with a Pick': ['4/4', 2, 80, 'na2 . m3 . Na2 . m3 .', 'G D Em C', 'The pick goes down as the ring finger goes up, at the same moment.', 'G'],
    'Country Bass with a Pick': ['4/4', 2, 95, 'n . m3a2 . N . m3a2 .', 'C F G C', 'Rest the side of the palm near the bridge, so that the bass notes stay short.', 'C'],
    'Banjo Roll with a Pick': ['4/4', 2, 85, 'n3 m2 a1 n3 m2 a1 n3 m2', 'G C G D', 'A forward roll: pick, middle, ring.', 'G'],
  }),
  ...make('Advanced', {
    'Travis Picking with a Melody': ['4/4', 2, 95, 'pa . P m p a P i', 'C G Am F', 'The ring finger plays the tune on string 1. Keep the thumb softer than that.', 'C'],
    'Travis Picking off the Beat': ['4/4', 2, 100, 'p a P m . i P a | pm . P a p i P m', 'G C D G', 'The fingers land between the notes of the thumb, and one of those is left out.', 'G'],
    'Steady Blues Bass': ['4/4', 2, 95, 'pa . pm a p m pa .', 'E7 A7 E7 B7', 'The thumb stays on one string and mutes it a little with the side of the palm.', 'E'],
    'Arpeggio in Triplets': ['12/8', 1, 170, 'p i m a m i P i m a m i', 'Am Dm E7 Am', 'Three notes to each beat of the foot.', 'Am'],
    'Arpeggio in Sixteenths': ['4/4', 4, 60, 'p i m a m i m i P i m a m i m i', 'Am F C G', 'Start slowly, and only go faster when every note is as loud as the next.', 'Am'],
    'Bossa Nova': ['4/4', 2, 110, 'p . ima . P ima . ima | p ima . ima P . ima .', 'Am7 Dm7 G7 Cmaj7', 'The thumb is the drum on one and three. The fingers play across it.', 'C'],
    'Mixed Roll': ['4/4', 4, 60, 'p i m a p i m a p i m a p m a m', 'G Em C D', 'Three rolls the same, and one that turns around.', 'G'],
    'Tremolo': ['4/4', 4, 60, 'p a1 m1 i1 P a1 m1 i1 p4 a1 m1 i1 P a1 m1 i1', 'Am G C E', 'Ring, middle and index finger one after another on string 1, while the thumb plays the tune.', 'Am'],
    'Banjo Rolls, One after Another': ['4/4', 2, 110, 'i2 m1 p i2 m1 p i2 m1 | p3 i2 m1 p m1 i2 p3 m1', 'G C D G', 'A forward roll, and then one that turns around. Change without a gap.', 'G'],
    'Banjo Roll in Sixteenths': ['4/4', 4, 60, 'p3 i2 p m1 p4 i2 p m1 p3 i2 p m1 p4 i2 p m1', 'G C D G', 'The alternating thumb at twice the speed. Stay relaxed, and stop when the hand gets tired.', 'G'],
    'Two-Finger Travis with a Melody': ['4/4', 2, 100, 'pm1 . P i pm P i2 .', 'C G Am G', 'The middle finger goes to string 1 for the first note of the tune.', 'C'],
    'Two-Finger Triplets': ['12/8', 1, 160, 'p i m P i m p i m P i m', 'Em C G D', 'Three notes to each beat, and the thumb between two strings.', 'Em'],
    'Travis Picking with a Pick': ['4/4', 2, 90, 'na2 . N m3 n a2 N m3', 'C G Am F', 'The pick does what the thumb does in Travis picking, always down.', 'C'],
    'Pick Down and Up': ['4/4', 4, 60, 'n v4 m3 a2 n v4 m3 a2 N v3 m2 a1 N v3 m2 a1', 'Em G C D', 'Down and up with the pick, and then the two fingers.', 'Em'],
    'Triplets with a Pick': ['12/8', 1, 160, 'n m3 a2 N m3 a2 n m3 a2 N m3 a2', 'Am G F E', 'Pick, middle, ring, as evenly as with a pick alone.', 'Am'],
    'Sixteenth Roll with a Pick': ['4/4', 4, 60, 'n3 m2 a1 n3 m2 a1 n3 m2 a1 n3 m2 a1 n3 m2 a1 m2', 'G Em C D', 'Forward rolls over the beat, five of them and one note more.', 'G'],
  }),
];

/** Which fingers there are to learn with, and what each is called. */
export const PATHS = { four: '4 Digits: p i m a', three: '2–3 Digits: p i m', hybrid: 'Hybrid Picking' };

/** The paths that a lesson is on. One for the thumb alone is a start for both of those with it. */
export const pathsOf = ({ pattern }) => (/n/i.test(pattern) ? ['hybrid'] : /[im]/.test(pattern) ? [pattern.includes('a') ? 'four' : 'three'] : ['four', 'three']);

const STRINGS = { i: 2, m: 1, a: 0 }; // Where each finger is, counted from string 1
const FOURTH = 3;

/** The string for the thumb: the lowest of the chord, or for isOther another low one. */
function bassString(frets, isOther) {
  const lowest = frets.findLastIndex((fret) => fret !== null);
  if (!isOther) return lowest;
  return lowest === FOURTH ? FOURTH + 1 : FOURTH;
}

/** What a word of a pattern plays with a chord: a list of { finger, string }, finger being one of ABOVE. */
export const readPicks = (word, frets) => (word === '.' ? [] : [...word.matchAll(/([pPnNvima])([1-6]?)/g)].map(([, finger, string]) => ({
  finger: { P: 'p', N: 'n', v: 'V' }[finger] ?? finger, string: string ? Number(string) - 1 : STRINGS[finger] ?? bassString(frets, 'PN'.includes(finger)),
})));

const barsOf = (pattern) => pattern.split('|').map((bar) => bar.trim().split(/\s+/));

/** A lesson in fingerpicking as a tab. */
export function writePicking({ signature, bpm, pattern, chords, key }) {
  const blank = newTab('guitar', 'standard');
  const count = tabInstrument(blank).strings.length;
  const written = barsOf(pattern);
  const columns = chords.flatMap((chord, bar) => {
    const { frets } = wayTo(chord);
    const isNew = chord !== chords[bar - 1];
    return [...written[bar % written.length].map((word, i) => {
      const picks = readPicks(word, frets);
      const cells = Array.from({ length: count }, (_, string) => (picks.some((pick) => pick.string === string) ? newNote(frets[string] ?? 0) : null)); // Open, if the chord has none there
      return { cells, above: ABOVE.filter((finger) => picks.some((pick) => pick.finger === finger)), ...(i === 0 && isNew ? { chord } : {}) };
    }), { bar: '|' }];
  });
  return { ...blank, signature, bpm, key, columns, starts: [0] };
}

/** Steps in which nothing rings on into the next chord. chordAt(column) says which there is. */
export function dampened(steps, chordAt) {
  let [left, next] = [0, null]; // Until the end, as it is played over and over
  return steps.toReversed().map((step) => {
    const chord = chordAt(step.column);
    left = next !== null && chord !== next ? step.beats : left + step.beats;
    next = chord;
    return { ...step, notes: step.notes.map((note) => ({ ...note, length: Math.min(note.length, left) })) };
  }).reverse();
}

// ---------- Strumming ----------

// Written as in strum-patterns.js
export const STRUMMING = [
  ...make('Basic', {
    'One Strum a Bar': ['4/4', 1, 70, 'D . . .', 'Em G Em G', 'Strum once and let it ring. Use the time to get to the next chord.', 'Em'],
    'Two Strums a Bar': ['4/4', 1, 75, 'D . D .', 'G C G C', 'Down on one and three. The hand comes back up without touching the strings.', 'G'],
    'Down on Every Beat': ['4/4', 1, 80, 'D D D D', 'G Em C D', 'Keep all four as loud as each other, also while you change chords.', 'G'],
    'Three in a Bar': ['3/4', 1, 90, 'D D D', 'D A A D', 'A waltz. Count one, two, three.', 'D'],
    'First Upstroke': ['4/4', 2, 70, 'D . D . D . D U', 'A D E A', 'The upstroke comes on “and”, on the way back to the next beat. It only needs the thin strings.', 'A'],
    'Down, Down Up': ['4/4', 2, 75, 'D . D U D . D U', 'G D Em C', 'The hand goes down on every beat and up between them, whether it strums or not.', 'G'],
    'Down Up All the Way': ['4/4', 2, 75, 'D U D U D U D U', 'C Am F G', 'Loosely, from the wrist, with the same time between all of them.', 'C'],
  }),
  ...make('Intermediate', {
    'Miss a Beat': ['4/4', 2, 85, 'D . D U . U D U', 'G Em C D', 'On three, the hand goes down past the strings without a sound.', 'G'],
    'Waltz with Upstrokes': ['3/4', 2, 95, 'D . D U D U', 'C F G C', 'Lean on one.', 'C'],
    'Bass, Then Strum': ['4/4', 1, 95, 'B D B D', 'G C D G', 'Only the lowest string, and then the rest of the chord.', 'G'],
    'Bass, Down Up': ['4/4', 2, 95, 'B . D U B . D U', 'C G G C', 'The same with an upstroke. Keep the bass notes apart from the strums.', 'C'],
    'Loud on Two and Four': ['4/4', 2, 90, 'D . D> U D . D> U', 'A D E A', 'Make those two louder with a quicker wrist, and not with more arm.', 'A'],
    'Six in a Bar': ['6/8', 1, 150, 'D . U D . U', 'Am C D F', 'Two groups of three. Down on one and four.', 'Am'],
    'Mute on Two and Four': ['4/4', 2, 85, 'D . Dx U . U Dx U', 'Em G D A', 'Lay the side of the palm on the strings just as you strum, like a snare drum.', 'Em'],
    Shuffle: ['4/4', 3, 100, 'D . U D . U D . U D . U', 'E7 A7 E7 B7', 'Long and short. The upstroke comes late, just before the next beat.', 'E'],
  }),
  ...make('Advanced', {
    'Tied over the Bar': ['4/4', 2, 95, 'D . D U . U . U | . U D U . U D U', 'G Em C D', 'The second bar starts with nothing on one. Let the last upstroke ring over it.', 'G'],
    'Palm Mute and Release': ['4/4', 2, 110, 'Dp Dp D> Dp Dp Dp D> D', 'Em C G D', 'Lift the palm only for the loud ones.', 'Em'],
    'Reggae Chop': ['4/4', 2, 110, 'R . Ds> . R . Ds> .', 'Am Dm Am E7', 'Lift the fingers of the other hand right after each strum to cut it short.', 'Am'],
    'Slow Sixteenths': ['4/4', 4, 60, 'D . D U D . D U D . D U D U D U', 'C G Am F', 'Four to a beat. The hand moves twice as often, so make the strokes smaller.', 'C'],
    'Sixteenths with Gaps': ['4/4', 4, 65, 'D . . . D . D U . U D U D . D U', 'G D Em C', 'Keep the hand going through the gaps.', 'G'],
    'Train Beat': ['4/4', 4, 80, 'Dx Ux D> Ux Dx Ux D> Ux Dx Ux D> Ux Dx Ux D> U', 'E A E B7', 'All of them muted but the loud ones.', 'E'],
    'Funk Scratch': ['4/4', 4, 80, 'Ds> . Dx Ux Dx Us Dx Ux Dx Ux Ds Us Dx Ux Dx Us', 'Em7 A7 Em7 A7', 'Press the chord only where it is to sound. Everywhere else, rest the fingers on the strings.', 'Em'],
    Jig: ['6/8', 1, 220, 'D> U D D> U D', 'D G A D', 'Down, up, down, twice. Two downstrokes follow each other, so the hand has to hurry back.', 'D'],
  }),
];

/** A lesson in strumming as one long pattern, as in strum-patterns.js. */
export function writeStrumming({ signature, parts, bpm, pattern, chords }) {
  const written = barsOf(pattern);
  return { signature, parts, bpm, slots: chords.flatMap((_, bar) => written[bar % written.length]) };
}

/** Its steps. midisOf(chord) is what each string sounds, from string 1, null for one that is not played. */
export function strummingSteps(lesson, midisOf, backwards = false) {
  const pattern = writeStrumming(lesson);
  const size = pattern.slots.length / lesson.chords.length;
  const chordAt = (slot) => lesson.chords[Math.floor(slot / size)];
  const all = lesson.chords.map((chord, bar) => strumSteps(pattern, { from: bar * size, to: (bar + 1) * size - 1 }, midisOf(chord), backwards));
  // How long something rings is worked out for each bar by itself, so the end of one that goes on may be too long
  const steps = (backwards ? all.reverse() : all).flat();
  const stops = steps.map(({ column }) => { const { stroke, marks } = readSlot(pattern.slots[column]); return stroke === 'R' || marks.includes('x'); });
  return dampened(steps, chordAt).map((step, i) => {
    const stop = stops.findIndex((is, k) => is && k > i);
    return stop < 0 ? step : { ...step, notes: step.notes.map((note) => ({ ...note, length: Math.min(note.length, (stop - i) * step.beats) })) };
  });
}

/** The lessons to list, by level: [level, lessons], of the level that is chosen and with what is typed in their names. path is one of PATHS, or '' for all. */
export const groupLessons = (lessons, { typed = '', level = '', path = '' } = {}) => LEVELS.filter((one) => !level || one === level).flatMap((one) => {
  const some = lessons.filter((lesson) => lesson.level === one && (!path || pathsOf(lesson).includes(path)) && lesson.name.toLowerCase().includes(typed.trim().toLowerCase()));
  return some.length ? [[one, some]] : [];
});
