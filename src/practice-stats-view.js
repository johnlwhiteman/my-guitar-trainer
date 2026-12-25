// Shows how a practice session is going: figures, two graphs, and a table by note.

import { bothNames } from './note-words.js';
import { byNote, halves, progress, streaks } from './practice-stats.js';
import { svg } from './svg.js';

const NONE = '–';
const percent = (x) => (x === null ? NONE : `${Math.round(x * 100)}%`);
const seconds = (x) => (x === null ? NONE : `${x.toFixed(1)} s`);
const number = (x) => (x === null ? NONE : String(x));

const MEASURES = [
  ['Right first time', 'first', percent],
  ['Right within three tries', 'right', percent],
  ['Response time', 'seconds', seconds],
  ['Tries for each note', 'tries', (x) => (x === null ? NONE : x.toFixed(1))],
  ['Times without an answer', 'missed', number],
];

// The graphs, in the units of their viewBox
const WIDTH = 440;
const HEIGHT = 170;
const [LEFT, RIGHT, TOP, BOTTOM] = [48, 392, 12, 140];

export function showStats(element, rounds) {
  const points = progress(rounds);
  const { now, best } = streaks(rounds);
  element.replaceChildren(
    table(['', 'First half', 'Second half', 'Whole session'], MEASURES.map(([name, key, format]) => (
      [name, ...halves(rounds).map((part) => format(part[key]))]))),
    paragraph(`Notes played: ${rounds.length}. Right first time in a row: ${now} now, ${best} at best.`),
    graphs(points),
    noteTable(rounds),
  );
}

function paragraph(text) {
  return Object.assign(document.createElement('p'), { textContent: text });
}

function table(head, rows) {
  const element = document.createElement('table');
  const cell = (tag, text, scope) => {
    const made = Object.assign(document.createElement(tag), { textContent: text });
    if (scope) made.scope = scope;
    return made;
  };
  element.createTHead().insertRow().append(...head.map((text) => cell(text ? 'th' : 'td', text, text && 'col')));
  const body = element.createTBody();
  for (const [name, ...values] of rows) {
    body.insertRow().append(cell('th', name, 'row'), ...values.map((value) => cell('td', value)));
  }
  return element;
}

function noteTable(rounds) {
  const notes = byNote(rounds);
  const row = (name, format) => [name, ...notes.map(format)];
  return table(['', ...notes.map((_, note) => bothNames(note))], [
    row('Played', ({ asked }) => String(asked)),
    row('Right first time', ({ first }) => percent(first)),
    row('Response time', (note) => seconds(note.seconds)),
    row('Mistaken for', ({ mistaken }) => (mistaken === null ? NONE : bothNames(mistaken))),
  ]);
}

function graphs(points) {
  const element = Object.assign(document.createElement('div'), { className: 'graphs' });
  if (points.length < 2) return element; // Nothing to join up yet
  const slowest = Math.max(...points.map((point) => point.seconds ?? 0));
  element.append(
    graph('Right first time', points, 'first', 1, percent),
    graph('Response time', points, 'seconds', Math.max(2, Math.ceil(slowest)), seconds),
  );
  return element;
}

function graph(title, points, key, top, format) {
  const from = points[0].count;
  const to = points.at(-1).count;
  const x = (count) => LEFT + ((count - from) / (to - from)) * (RIGHT - LEFT);
  const y = (value) => BOTTOM - (value / top) * (BOTTOM - TOP);
  const known = points.filter((point) => point[key] !== null);

  // The line breaks wherever there is nothing to show
  const line = points.map((point, i) => {
    if (point[key] === null) return '';
    const start = i === 0 || points[i - 1][key] === null;
    return `${start ? 'M' : 'L'}${x(point.count).toFixed(1)} ${y(point[key]).toFixed(1)}`;
  }).join('');

  const text = (at, down, anchor, words) => svg('text', { x: at, y: down, 'text-anchor': anchor }, words);
  const mark = svg('circle', { r: 4 });
  const label = svg('text', {});
  const point = (chosen) => {
    const at = x(chosen.count);
    const height = y(chosen[key]);
    mark.setAttribute('cx', at);
    mark.setAttribute('cy', height);
    label.setAttribute('x', at + 8);
    label.setAttribute('y', height + 5);
    label.textContent = format(chosen[key]);
  };

  const drawing = svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img', 'aria-label': `${title}, average of the last ten notes` },
    ...[0, top / 2, top].map((value) => svg('path', { class: value ? 'grid' : 'axis', d: `M${LEFT} ${y(value)}H${RIGHT}` })),
    ...[0, top / 2, top].map((value) => text(LEFT - 8, y(value) + 4, 'end', format(value))),
    text(LEFT, BOTTOM + 20, 'middle', String(from)),
    text(RIGHT, BOTTOM + 20, 'middle', String(to)),
    text((LEFT + RIGHT) / 2, BOTTOM + 20, 'middle', 'Notes played'),
    svg('path', { class: 'line', d: line }));
  if (known.length) {
    drawing.append(mark, label);
    point(known.at(-1));
    drawing.addEventListener('pointermove', (event) => {
      const box = drawing.getBoundingClientRect();
      const at = ((event.clientX - box.left) / box.width) * WIDTH;
      point(known.reduce((a, b) => (Math.abs(x(b.count) - at) < Math.abs(x(a.count) - at) ? b : a)));
    });
    drawing.addEventListener('pointerleave', () => point(known.at(-1)));
  }

  const figure = document.createElement('figure');
  const caption = Object.assign(document.createElement('figcaption'), { textContent: `${title}, average of the last ten notes` });
  figure.append(caption, drawing);
  return figure;
}
