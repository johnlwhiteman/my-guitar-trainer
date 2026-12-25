// How to read a tab, and what its symbols mean.

import { svg } from './svg.js';
import { SIGNS } from './tabs-view.js';

const $ = (id) => document.getElementById(id);

// What each sign means, by its name in the editor, with how it looks on a string:
// the notes, and what goes over them
const MEANINGS = {
  'Hammer-on': [['5h', '7'], 'Play the first note, then bring another finger down on the higher fret without picking again.'],
  'Pull-off': [['7p', '5'], 'Play the first note, then pull that finger off so that the lower fret sounds without picking again.'],
  'Slide Up': [['5/', '7'], 'Play the first note, then slide the same finger up to the higher fret.'],
  'Slide Down': [['7\\', '5'], 'Play the first note, then slide the same finger down to the lower fret.'],
  'Tie or Slur': [['5', '5'], 'Two notes under a curve. If they are the same, hold the first one on. If not, pick only the first.', { arc: true }],
  Bend: [['7b'], 'Push the string sideways so that the note rises.'],
  Release: [['7b', '7r'], 'Let a bent string go back to where it was.'],
  Vibrato: [['7∿'], 'Rock the finger so that the note wavers.'],
  Trill: [['5tr'], 'Go quickly back and forth between this note and one just above it.'],
  Tap: [['12T'], 'Bring a finger of the picking hand down on the fret.'],
  'Muted String': [['x'], 'Rest a finger on the string without pressing it, and pick. It gives a click with no clear note.'],
  Parentheses: [['(5)'], 'A quiet note, or one that is still sounding from before.'],
  Harmonic: [['<12>'], 'Touch the string right over the fret without pressing, pick, and let go. It rings like a bell.'],
  'Palm Mute': [['0'], 'Rest the side of the picking hand on the strings by the bridge, for a short, dull sound.', { over: 'P.M.' }],
  Accent: [['5'], 'Play it louder than the notes around it.', { over: '>' }],
  Downstroke: [['5'], 'Pick towards the floor.', { over: '⊓' }],
  Upstroke: [['5'], 'Pick towards the ceiling.', { over: 'V' }],
  Barline: [['5', '7'], 'Ends one bar and starts the next. Bars group the beats, often in fours.', { bar: '|' }],
  'Double Barline': [['5', '7'], 'Ends a part of the piece.', { bar: '||' }],
  'Repeat Start': [['', '7'], 'Come back to here at the next Repeat End.', { bar: '|:' }],
  'Repeat End': [['5', ''], 'Go back to the last Repeat Start, or to the beginning, and play it once more.', { bar: ':|' }],
};
const SPACE = 16; // Between two strings

/** Draws strings with notes on them. columns are lists of notes, by string from the top. */
function draw(strings, columns, { names = [], over = [], under = [], step = 44, wide } = {}) {
  const left = names.length ? 78 : 0;
  const top = over.length ? 30 : 12;
  const width = wide ?? left + columns.length * step + 8;
  const high = top + (strings - 1) * SPACE + (under.length ? 34 : 12);
  const x = (i) => left + (i + 0.5) * step;
  const y = (string) => top + string * SPACE + 0.5;
  const words = (list, at) => list.flatMap((text, i) => (text ? [svg('text', { x: x(i), y: at }, text)] : []));
  return svg('svg', { class: 'example', width, height: high, viewBox: `0 0 ${width} ${high}`, 'aria-hidden': 'true' },
    ...Array.from({ length: strings }, (_, i) => svg('path', { class: 'line', d: `M${left} ${y(i)}H${width}` })),
    ...names.map((name, i) => svg('text', { class: 'label start', x: 0, y: y(i) }, name)),
    ...columns.flatMap((column, i) => column.flatMap((note, string) => (note === '' ? [] : [svg('text', { x: x(i), y: y(string) }, note)]))),
    ...words(over, 10),
    ...under.flatMap((text, i) => (text ? [svg('text', { class: 'label', x: x(i), y: high - 10 }, text)] : [])));
}

/** One sign, on a short piece of three strings. */
function drawSign([notes, , { over, arc, bar } = {}]) {
  const middle = SPACE + 12.5 + (over ? 18 : 0);
  const picture = draw(3, notes.map((note) => ['', note]), { over: over ? [over] : [], step: 80 / notes.length, wide: 80 });
  if (arc) picture.append(svg('path', { d: `M20 ${middle - 9}Q40 ${middle - 18} 60 ${middle - 9}`, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }));
  if (bar) {
    const line = (x, wide) => svg('rect', { x, y: middle - SPACE, width: wide, height: SPACE * 2 });
    const dots = (x) => [-0.5, 0.5].map((n) => svg('circle', { cx: x, cy: middle + n * SPACE, r: 2 }));
    picture.append(...{
      '|': [line(40, 1)], '||': [line(38, 1), line(42, 1)],
      '|:': [line(34, 4), line(41, 1), ...dots(47)], ':|': [...dots(33), line(38, 1), line(41, 4)],
    }[bar]);
  }
  return picture;
}

const make = (tag, content = [], properties = {}) => {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...[content].flat());
  return element;
};
const heading = (text) => make('h3', text);
const text = (words) => make('p', words);
const figure = (picture) => make('div', picture, { className: 'figure' });

function write() {
  const signs = SIGNS.flat().map((sign) => {
    const meaning = MEANINGS[sign.name];
    return make('tr', [make('td', drawSign(meaning)), make('td', sign.name), make('td', meaning[1])]);
  });
  const NAMES = ['1  E  thin', '2  B', '3  G', '4  D', '5  A', '6  E  thick'];
  return [
    heading('The Lines Are the Strings'),
    text('Each line is one string. The top line is the thinnest string, with the highest sound, and the bottom line is the thickest. It is what you see when you look down at a guitar on your lap. A bass or ukulele tab has four lines.'),
    figure(draw(6, [[], [], [], [], []], { names: NAMES })),
    heading('The Numbers Are the Frets'),
    text('A number says which fret to press on that string. 0 is an open string: play it without pressing anything. With a capo on, count the frets from the capo.'),
    figure(draw(6, [['', '', '', '', '', '0'], ['', '', '', '', '', '3'], ['', '', '', '', '2'], ['', '1']], {
      names: NAMES, step: 100, under: ['open', '3rd fret', '2nd fret', '1st fret'],
    })),
    heading('Read from Left to Right'),
    text('Play the numbers in order, one after another. Numbers right above each other are played together, as a chord. A name over them, such as C or Am, is the name of the chord to hold.'),
    figure(draw(6, [['', '', '', '', '3'], ['', '', '', '2'], ['', '', '0'], ['', '1'], ['0', '1', '0', '2', '3'], ['0', '1', '2', '2', '0']], {
      names: NAMES, step: 62, over: ['', '', '', '', 'C', 'Am'], under: ['1', '2', '3', '4', 'together', 'together'],
    })),
    heading('Time'),
    text('The two numbers at the start are the time signature. In 4/4, a bar has four beats. Barlines show where each bar ends, and the short lines over a bar mark its beats, the first of them thicker.'),
    text('In this app, every place from left to right within a bar lasts equally long, so the space between numbers shows how long to wait. Without a time signature, each place is an eighth note, or half a beat. The score under the tab shows the exact length of every note.'),
    heading('Symbols'),
    make('table', [
      make('thead', make('tr', ['Looks Like', 'Name', 'What to Do'].map((name) => make('th', name)))),
      make('tbody', signs),
    ]),
    heading('Fingers of the Picking Hand'),
    text('Letters over the notes say which finger to pluck with: p is the thumb, i the index finger, m the middle finger and a the ring finger. Two or more letters together are plucked at once.'),
    heading('Tabs in Text'),
    text('Tabs on the web are often written with dashes. They are read in the same way: a line of dashes is a string, and a dash is only space. Some symbols differ: t is a tap and comes before the number, ~ is vibrato, = is a tie or slur, and * at a barline is a repeat.'),
    make('pre', 'e|-------0-----|-------0-----|\nB|-----1---1---|-----1---1---|\nG|---0-------0-|---2-------2-|\nD|-------------|-2-----------|\nA|-3-----------|-0-----------|\nE|-------------|-------------|'),
  ];
}

export function openHelp() {
  if (!$('help-text').childElementCount) $('help-text').append(...write());
  $('help').showModal();
  $('help').scrollTop = 0;
}
