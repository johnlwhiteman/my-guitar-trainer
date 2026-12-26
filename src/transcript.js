// What was played, as it can be edited, and how it is written as a tab.
//
// A transcript is a list of moments in order: { time, midis, frets, chord, space }. time is in
// seconds, midis are the notes as they were heard, to find them again in another tuning, frets has one for each string from string 1, or null where nothing is played,
// chord is a name or '', and space is how many places have been put in before it by hand.

import { newNote, newTab, tabInstrument, withChord } from './tab.js';
import { barBeats } from './tab-time.js';

const FINE = 0.25; // The shortest note, in quarter notes, where there is a time signature
const PLAIN = 0.5; // And where there is not, as every place is then an eighth note
const PLAIN_BAR = 8; // Places to show for a bar where there are none
const SPEEDS = { min: 50, max: 200 }; // That are guessed

const unitOf = ({ signature }) => (signature ? FINE : PLAIN);

/**
 * How many beats a minute something was most likely played at. It is the speed whose
 * notes fit the pauses best, and of those that do, the one nearest to usual.
 */
export function guessSpeed(moments, { signature, bpm: usual }) {
  const gaps = moments.slice(1).map(({ time }, i) => time - moments[i].time).filter((gap) => gap > 0.05 && gap < 3);
  if (gaps.length < 2) return usual;
  const unit = unitOf({ signature });
  let best = { cost: Infinity };
  for (let bpm = SPEEDS.min; bpm <= SPEEDS.max; bpm++) {
    const place = (60 / bpm) * unit;
    const costs = gaps.map((gap) => {
      const places = Math.max(1, Math.round(gap / place));
      // Short notes are less usual than those on a beat
      const odd = places * unit % 1 === 0 ? 0 : places * unit % 0.5 === 0 ? 0.02 : 0.06;
      return Math.min(0.25, (gap / place - places) ** 2) + odd;
    });
    const cost = costs.reduce((sum, value) => sum + value, 0) / costs.length + 0.05 * Math.log2(bpm / usual) ** 2;
    if (cost < best.cost) best = { cost, bpm };
  }
  return best.bpm;
}

/** The place of every moment, counted from the start. With timed false they follow each other evenly. */
export function placesOf(moments, { signature, bpm, timed }) {
  const unit = unitOf({ signature });
  const place = (60 / bpm) * unit;
  let at = 0;
  return moments.map(({ time, space = 0 }, i) => {
    // Pauses are measured from note to note, as nobody plays exactly in time for long
    if (i === 0) at = Math.max(0, space);
    else at += Math.max(1, (timed ? Math.max(1, Math.round((time - moments[i - 1].time) / place)) : PLAIN / unit) + space);
    return at;
  });
}

/**
 * The tab of a transcript: { tab, columns, step, length }. columns is where each moment is in it,
 * step how many places a column is, and length how many seconds. like is a tab to take the
 * tuning and so on from, and timed is whether pauses are kept. It has least bars or more.
 */
export function written(moments, like, timed, least = 1) {
  const { signature, bpm } = like;
  const places = placesOf(moments, { signature, bpm, timed });
  const empty = newTab(like.instrument, like.tuning);
  const strings = empty.columns[0].cells.length;
  const blank = () => ({ cells: Array(strings).fill(null), above: [] });
  const end = (places.at(-1) ?? -1) + 1;
  const columns = [];
  const at = [];
  let step = 1; // Places in a column
  let full = null; // Columns in a bar
  if (signature) {
    full = barBeats(like) / FINE;
    if (full % 2 === 0 && places.every((place) => place % 2 === 0)) {
      step = 2;
      full /= 2;
    }
  }
  const count = full ? Math.max(least, Math.ceil(end / step / full)) * full : least > 1 ? Math.max(end, least * PLAIN_BAR) : Math.max(end, 1);
  for (let i = 0; i < count; i++) {
    at.push(columns.length);
    columns.push(blank());
    if (full && (i + 1) % full === 0) columns.push({ bar: '|' });
  }
  let tab = { ...empty, capo: like.capo, frets: like.frets, key: like.key, signature, bpm, columns, starts: [0] };
  const found = places.map((place) => at[place / step]);
  moments.forEach(({ frets, chord }, i) => {
    tab.columns[found[i]].cells = frets.map((fret) => (fret === null ? null : newNote(fret)));
    if (chord) tab = withChord(tab, found[i], chord);
  });
  return { tab, columns: found, step, length: (60 / bpm) * unitOf(like) * step };
}

/**
 * Puts a fret on a string in a column, or takes it away for null. shown is from written().
 * If nothing was played there, it makes a new moment.
 */
export function withFret(moments, { tab, columns, step, length }, column, string, fret) {
  const i = columns.indexOf(column);
  if (i >= 0) {
    const frets = moments[i].frets.with(string, fret);
    return frets.every((other) => other === null) ? without(moments, i) : moments.with(i, { ...moments[i], frets });
  }
  if (fret === null || tab.columns[column].bar) return moments;
  const next = columns.findIndex((other) => other > column);
  const at = next < 0 ? moments.length : next;
  const between = (from, to) => tab.columns.slice(from, to).filter(({ bar }) => !bar).length;
  const [before, after] = [moments[at - 1], moments[at]];
  const made = { time: 0, frets: tab.columns[column].cells.map((_, s) => (s === string ? fret : null)), chord: '', space: 0 };
  if (before) return moments.toSpliced(at, 0, { ...made, time: before.time + between(columns[at - 1], column) * length });
  made.space = between(0, column) * step;
  if (!after) return [made];
  return [{ ...made, time: after.time - between(column, columns[at]) * length }, { ...after, space: 0 }, ...moments.slice(1)];
}

/** The moments of a tab, as written() would write it. Whether it does can be told by doing that. */
export function momentsOf(tab) {
  const { strings, capo } = tabInstrument(tab);
  const first = tab.columns.findIndex(({ bar }) => bar);
  const length = (60 / tab.bpm) * (tab.signature && first > 0 ? barBeats(tab) / first : PLAIN);
  const units = Math.round((length * tab.bpm) / 60 / unitOf(tab)); // Places in a column
  const moments = [];
  let place = 0;
  for (const { bar, cells, chord = '' } of tab.columns) {
    if (bar) continue;
    if (cells.some(Boolean)) {
      const frets = cells.map((cell) => (typeof cell?.fret === 'number' ? cell.fret : null));
      const midis = frets.flatMap((fret, string) => (fret === null ? [] : [strings[string].midi + capo + fret])).sort((a, b) => a - b);
      moments.push({ time: place * length, midis, frets, chord, space: moments.length ? 0 : place * units });
    }
    place++;
  }
  return moments;
}

/** Takes a moment out. Those after it stay where they are, unless it was the first. */
export const without = (moments, i) => moments.toSpliced(i, 1);

/** Moves a moment, and all after it, some places later or earlier. */
export const withSpace = (moments, i, places) => moments.with(i, { ...moments[i], space: (moments[i].space ?? 0) + places });
