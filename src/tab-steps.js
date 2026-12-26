// Works out what to play for a tab, as a list of steps. Each step lasts one
// column, and is { column, beats, notes }: how many quarter notes it lasts, and what
// is played. A note is:
//
//   string, midi
//   length      in quarter notes, until the next note on its string, or the end
//   level       how loud, 1 being usual
//   legato      not plucked, as after a hammer-on
//   mute        only a thud, or palm for a palm-muted note
//   glide       semitones to slide by its end; off if there is no note to reach
//   bend, release, vibrato, trill
//   delay       its place in a strum, counted in strings

import { LINKS, pitchOf, tabInstrument } from './tab.js';
import { columnBeats } from './tab-time.js';

const SLIDE_OFF = 4; // Semitones, for a slide to or from nowhere
const REVERSED = { h: 'p', p: 'h', '/': '\\', '\\': '/', _: '_' };

/**
 * The steps for the columns { from, to }, or for the whole tab if range is null,
 * to its very end, whether or not there are notes there.
 */
export function tabSteps(tab, range, backwards = false) {
  const { from, to } = range ?? { from: 0, to: tab.columns.length - 1 };
  const order = withRepeats(tab.columns, from, to);
  const lengths = columnBeats(tab);
  const steps = order.filter((i) => !tab.columns[i].bar).map((column) => ({ column, beats: lengths[column], notes: [] }));
  if (backwards) steps.reverse();
  const columns = steps.map(({ column }) => column);
  const times = [0]; // When each step begins, and the end
  for (const { beats } of steps) times.push(times.at(-1) + beats);

  const { strings } = tabInstrument(tab);
  strings.forEach((_, string) => {
    const played = columns.flatMap((column, step) => {
      const cell = tab.columns[column].cells[string];
      return cell ? [{ step, cell, link: cell.marks.find((m) => LINKS.includes(m)) }] : [];
    });
    if (backwards) {
      // A link leads to the note that is now before, so it moves over to that one
      const links = played.map((_, i) => REVERSED[played[i + 1]?.link]);
      played.forEach((note, i) => { note.link = links[i]; });
    }
    let before = null;
    for (let i = 0; i < played.length; i++) {
      const { step, cell } = played[i];
      // Notes tied to this one only make it longer
      while (played[i].link === '_' && played[i + 1]?.cell.fret === cell.fret) i++;
      const { link } = played[i];
      const next = played[i + 1];
      const pitch = pitchOf(tab, cell, string);
      const note = {
        string,
        midi: pitch,
        length: times[next?.step ?? steps.length] - times[step],
        ...howToPlay(cell, tab.columns[steps[step].column].above, string, strings.length),
        legato: before !== null || cell.marks.includes('T'),
      };
      if (link === '/' || link === '\\') {
        note.glide = next ? pitchOf(tab, next.cell, string) - pitch : SLIDE_OFF * (link === '/' ? 1 : -1);
        note.off = !next;
      }
      steps[step].notes.push(note);
      before = link && next ? link : null;
    }
  });
  return steps;
}

function howToPlay({ fret, wrap, marks, level = 1 }, above, string, strings) {
  return {
    level: level * (wrap === '(' ? 0.5 : 1) * (above.includes('>') ? 1.3 : 1),
    mute: fret === 'x',
    palm: above.includes('PM'),
    bend: marks.includes('b'),
    release: marks.includes('r'),
    vibrato: marks.includes('~'),
    trill: marks.includes('tr'),
    // A downstroke meets the thickest string first, and an upstroke the thinnest
    delay: above.includes('n') ? strings - 1 - string : above.includes('V') ? string : 0,
  };
}

/** Column numbers in playing order, with what is between repeat signs twice. */
function withRepeats(columns, from, to) {
  const order = [];
  let start = from;
  for (let i = from; i <= to; i++) {
    order.push(i);
    if (columns[i].bar === '|:') start = i + 1;
    if (columns[i].bar === ':|') {
      for (let again = start; again < i; again++) order.push(again);
      if (start < i) order.push(i);
      start = i + 1;
    }
  }
  return order;
}
