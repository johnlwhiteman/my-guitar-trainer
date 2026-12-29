// A tab: which instrument and tuning it is for, its speed, and its columns. All
// the functions that change one return a new tab.
//
//   bpm       beats per minute
//   capo      the fret it is on, or 0. Frets in a tab are counted from it
//   signature one of SIGNATURES, or '' for none
//   key       one of KEYS in key.js, by its id, or '' for none
//   columns   each either a barline, { bar }, or a moment in time:
//             { cells, above, chord, word }. cells has one cell for each string, from
//             string 1. above lists the signs written over the column. chord is
//             the name of a chord over it, if there is one, and word what
//             is sung there.
//   starts    where each line begins, as column numbers. The first is always 0
//
// A cell is null, or a note: { fret, wrap, marks }.
//   fret      a number, or 'x' for a muted string
//   wrap      '(' for one in parentheses, '<' for a harmonic, or ''
//   marks     the signs written after it, in the order of MARKS

import { findKey, moveKey } from './key.js';
import { INSTRUMENTS, findInstrument, setUp, learnTuning } from './instruments.js';
import { noteName } from './notes.js';

export const COLUMNS = 16; // In a new line
export const HIDDEN = '¦'; // Ends a bar, but is not drawn. A barline can still be put there
export const BARS = ['|', '||', '|:', ':|', '|]', HIDDEN];
export const LINKS = ['h', 'p', '/', '\\', '_']; // Marks that lead to the next note on the string
export const MARKS = ['b', 'r', 'tr', 'T', '~', ...LINKS];
export const FINGERS = ['p', 'i', 'm', 'a']; // Of the picking hand: thumb, index, middle and ring
export const ABOVE = ['PM', '>', 'n', 'V', ...FINGERS];
/** The tab without them, to be shown so. */
export const withoutFingers = (tab) => ({ ...tab, columns: tab.columns.map((column) => (column.above?.length ? { ...column, above: column.above.filter((sign) => !FINGERS.includes(sign)) } : column)) });
const CLOSE = { '': '', '(': ')', '<': '>' };

export const SIGNATURES = ['2/4', '3/4', '4/4', '5/4', '6/4', '7/4', '3/8', '6/8', '7/8', '9/8', '12/8'];
const DEFAULT_BPM = 100;
const REACH = 4; // Frets from the first finger to the last

export const CHORD_LENGTH = 20; // Letters
/** A chord's name as it is kept: on one line, without the sign that goes between two of them. */
const chordName = (text) => text.replace(/[|\s]+/g, ' ').trim().slice(0, CHORD_LENGTH).trim();

export const WORD_LENGTH = 30;

export const newNote = (fret) => ({ fret, wrap: '', marks: [] });
const emptyColumn = (strings) => ({ cells: Array(strings).fill(null), above: [] });
const emptyColumns = (strings, count) => Array.from({ length: count }, () => emptyColumn(strings));

/** The instrument a tab is for, tuned, with the capo on. */
export const tabInstrument = (tab) => setUp(findInstrument(tab.instrument), tab.tuning, undefined, tab.capo, tab.frets);

/** The highest fret there is, counted from the capo. */
export const lastFret = (tab) => tabInstrument(tab).frets - tab.capo;

/**
 * The tab with another capo or tuning. The frets stay, so everything sounds higher or
 * lower, and the key goes with it. A tuning that only changes some strings leaves it.
 */
export function withSetUp(tab, changes) {
  const after = { ...tab, ...changes };
  const [was, now] = [tab, after].map((t) => tabInstrument(t).strings);
  const moved = now.map(({ midi }, string) => midi - was[string].midi);
  const tuned = moved.every((semitones) => semitones === moved[0]) ? moved[0] : 0;
  return { ...after, key: moveKey(tab.key, tuned + after.capo - tab.capo) };
}

// The semitones a harmonic is above the open string, at each fret with one
const HARMONICS = { 3: 31, 4: 28, 5: 24, 7: 19, 9: 28, 12: 12, 16: 28, 19: 19 };

/** The note a cell sounds, on its string. For a muted string, that is the open string. */
export function pitchOf(tab, { fret, wrap }, string) {
  const open = tabInstrument(tab).strings[string].midi + tab.capo;
  if (fret === 'x') return open;
  if (wrap === '<') return open + (HARMONICS[fret] ?? fret + 12);
  return open + fret;
}

export function newTab(instrument, tuning) {
  const { strings, id, tuning: known } = setUp(findInstrument(instrument), tuning);
  return {
    instrument: id, tuning: known, bpm: DEFAULT_BPM, capo: 0, signature: '', key: '',
    columns: emptyColumns(strings.length, COLUMNS), starts: [0],
  };
}

const stringCount = (tab) => tabInstrument(tab).strings.length;
export const isBlank = (column) => !column.bar && !column.chord && !column.word && column.above.length === 0 && column.cells.every((cell) => cell === null);

/** Signs above a column go with its last note. */
const tidy = (column) => (column.cells.every((cell) => cell === null) ? { ...column, above: [] } : column);

export const isEmpty = (tab) => tab.columns.every(isBlank);

/**
 * The string to play a note on in a column: one with nothing on it, or else keep.
 * It stays on keep if it can, and otherwise near the frets played just before.
 * Returns -1 if there is none.
 */
export function stringFor(tab, column, midi, keep = -1) {
  const last = lastFret(tab);
  const { cells } = tab.columns[column];
  const fretOn = (string) => midi - pitchOf(tab, { fret: 0, wrap: '' }, string);
  const held = cells.flatMap((cell, string) => (cell?.fret > 0 && string !== keep ? [cell.fret] : []));
  const inReach = (fret) => fret === 0 || held.every((other) => Math.abs(other - fret) <= REACH);
  const options = cells.map((_, string) => string)
    .filter((string) => (cells[string] === null || string === keep) && fretOn(string) >= 0 && fretOn(string) <= last && (string === keep || inReach(fretOn(string))));
  if (options.includes(keep)) return keep;
  const fretted = (c) => c.cells?.filter((cell) => cell && cell.fret > 0).map(({ fret }) => fret) ?? [];
  const near = [cells, ...tab.columns.slice(0, column).reverse().map((c) => c.cells ?? [])]
    .map((list) => fretted({ cells: list })).find((frets) => frets.length);
  const hand = near ? near.reduce((a, b) => a + b, 0) / near.length : 0;
  // An open string is easy to reach from anywhere
  const effort = (string) => (fretOn(string) === 0 ? Math.min(2, hand) : Math.abs(fretOn(string) - hand));
  return options.sort((a, b) => effort(a) - effort(b))[0] ?? -1;
}

/** Changes one column, given as a function of the old one. */
const withColumn = (tab, index, change) => ({ ...tab, columns: tab.columns.map((c, i) => (i === index ? change(c) : c)) });

/** Changes one cell, given as a function of the old one. A barline is left alone. */
export function withCell(tab, { column, string }, change) {
  return withColumn(tab, column, (old) => (
    old.bar ? old : tidy({ ...old, cells: old.cells.map((cell, s) => (s === string ? change(cell) : cell)) })));
}

export const withAbove = (tab, index, above) => withColumn(tab, index, (old) => (old.bar ? old : { ...old, above }));

/** Writes the name of a chord over a column, or takes it away with ''. */
export const withChord = (tab, index, name) => withColumn(tab, index, ({ chord, ...old }) => (
  old.bar || !chordName(name) ? old : { ...old, chord: chordName(name) }));

/** Writes what is sung at a column, or takes it away with ''. */
export const withWord = (tab, index, text) => withColumn(tab, index, ({ word, ...old }) => (
  old.bar || !chordName(text) ? old : { ...old, word: text.replace(/[|\s]+/g, ' ').trim().slice(0, WORD_LENGTH) }));

/**
 * Writes a note or chord that was played, frets by string, in the first column from one on that has room. If there are notes
 * in that, it goes in before them. Returns { tab, next }, next being where the one after it goes.
 */
export function withPlayed(tab, column, frets) {
  let at = Math.min(column, tab.columns.length);
  while (tab.columns[at]?.bar) at++;
  const isFree = at < tab.columns.length && tab.columns[at].cells.every((cell) => cell === null);
  const roomy = isFree ? tab : insertColumns(tab, at, 1, at === tab.columns.length);
  const written = withColumn(roomy, at, (old) => ({ ...old, cells: frets.map((fret) => (fret === null ? null : newNote(fret))) }));
  return { tab: withRoom(written, at), next: at + 1 };
}

/** The lines, as { from, to } columns. */
export const lines = ({ columns, starts }) => starts.map((from, i) => ({ from, to: (starts[i + 1] ?? columns.length) - 1 }));

export const lineAt = (tab, column) => lines(tab).findLast(({ from }) => from <= column);

/** How many of these last some time. */
const count = (columns) => columns.filter((column) => !column.bar).length;

/**
 * Takes out columns and puts others in their place. Lines keep their ends, and
 * one with nothing left goes. Where one line ends and the next begins, columns
 * are put in the next, or with ending, in the one that ends.
 */
function splice(tab, from, removed, added, ending = false) {
  const columns = tab.columns.toSpliced(from, removed, ...added);
  const starts = tab.starts.map((start) => {
    if (start < from || (start === from && !(ending && start > 0))) return start;
    return start <= from + removed ? from + added.length : start - removed + added.length;
  });
  return { ...tab, columns, starts: [...new Set(starts)].filter((start) => start === 0 || start < columns.length) };
}

/**
 * Puts a barline before a column, or after it. One that is there already, or in the
 * column itself, changes instead. Returns { tab, at }, at being where the barline is.
 */
export function insertBar(tab, column, bar, after = false) {
  const { from, to } = lineAt(tab, column);
  const beside = after ? Math.min(to, column + 1) : Math.max(from, column - 1);
  const there = [column, beside].find((i) => tab.columns[i].bar);
  if (there !== undefined) return { tab: withColumn(tab, there, () => ({ bar })), at: there };
  const at = after ? column + 1 : column;
  return { tab: splice(tab, at, 0, [{ bar }], after), at };
}

/** Whether there is anything in a column, on any string or above them. */
export const isWritten = (tab, column) => !tab.columns[column].bar && !isBlank(tab.columns[column]);

/** Takes away the empty columns at the start or the end of the line a column is in. */
export function trimLine(tab, column, side) {
  const { from, to } = lineAt(tab, column);
  const line = tab.columns.slice(from, to + 1);
  const [first, last] = [line.findIndex((c) => !isBlank(c)), line.findLastIndex((c) => !isBlank(c))];
  if (first < 0) return tab; // It is all empty
  if (side === 'left') return first > 0 ? removeColumns(tab, from, from + first - 1) : tab;
  return from + last < to ? removeColumns(tab, from + last + 1, to) : tab;
}

/** Puts empty columns before the one at index. ending is as for splice. */
export const insertColumns = (tab, index, number = 1, ending = false) =>
  splice(tab, index, 0, emptyColumns(stringCount(tab), number), ending);

/**
 * Puts in empty bars of so many columns each, with barlines after them: in the place of
 * the empty end of a line if the column is there, and otherwise after the bar that it
 * is in. Without lines, those between the bars put in are hidden. Returns { tab, at }, at
 * being the first column of them.
 */
export function insertBars(tab, column, number, size, lines = true) {
  const line = lineAt(tab, column);
  const isBar = (i) => Boolean(tab.columns[i]?.bar);
  let from = column;
  while (!isBar(column) && from > line.from && !isBar(from - 1)) from--;
  let to = column;
  while (to < line.to && !isBar(to)) to++;
  const added = Array.from({ length: number }, (_, i) => [
    ...emptyColumns(stringCount(tab), size), { bar: lines || i === number - 1 ? '|' : HIDDEN },
  ]).flat();
  if (isBar(to)) return { tab: splice(tab, to + 1, 0, added, to === line.to), at: to + 1 };
  if (tab.columns.slice(from, to + 1).every(isBlank)) return { tab: splice(tab, from, to - from + 1, added), at: from };
  return { tab: splice(tab, to + 1, 0, [{ bar: '|' }, ...added], true), at: to + 2 };
}

/** Starts a new line below the one that a column is in. */
export function insertLine(tab, column) {
  const at = lineAt(tab, column).to + 1;
  const added = emptyColumns(stringCount(tab), COLUMNS);
  return {
    ...tab,
    columns: tab.columns.toSpliced(at, 0, ...added),
    starts: [...tab.starts.filter((start) => start < at), at, ...tab.starts.filter((start) => start >= at).map((start) => start + added.length)],
  };
}

/** After a note at the end of its line, adds a column to go on in. */
export function withRoom(tab, column) {
  if (isBlank(tab.columns[column]) || lineAt(tab, column).to !== column) return tab;
  return insertColumns(tab, column + 1, 1, true);
}

/** Takes columns out. There is always something left to write on. */
export function removeColumns(tab, from, to) {
  const left = splice(tab, from, to - from + 1, []);
  return count(left.columns) > 0 ? left : splice(left, left.columns.length, 0, emptyColumns(stringCount(tab), COLUMNS));
}

/**
 * Clears an area: { from, to } columns and { top, bottom } strings. Barlines in
 * it go altogether, and so do chords over an area with every string. Returns the tab, and how many columns of the area are left.
 */
export function clearArea(tab, { from, to, top, bottom }) {
  let left = tab;
  let last = to;
  for (let i = to; i >= from; i--) {
    if (!tab.columns[i].bar) continue;
    left = splice(left, i, 1, []);
    last--;
  }
  const over = top === 0 && bottom >= stringCount(tab) - 1;
  const clear = ({ chord, ...column }) => tidy({
    ...column, ...(chord && !over ? { chord } : {}), cells: column.cells.map((cell, string) => (string >= top && string <= bottom ? null : cell)),
  });
  const columns = left.columns.map((column, i) => (i >= from && i <= last ? clear(column) : column));
  return { tab: { ...left, columns }, left: last - from + 1 };
}

/**
 * Clears an area and closes the gap. If other strings have notes in it, it is
 * only cleared, as they would be lost; left is 0 once it is gone.
 */
export function deleteArea(tab, area) {
  const { tab: cleared, left } = clearArea(tab, area);
  const [first, last] = [area.from, area.from + left - 1];
  if (left > 0 && !cleared.columns.slice(first, last + 1).every(isBlank)) return { tab: cleared, left };
  return { tab: left > 0 || cleared.columns.every((c) => c.bar) ? removeColumns(cleared, first, last) : cleared, left: 0 };
}

/**
 * The bars that an area { from, to } of columns touches, as { from, to, number }, to being the barline that ends the last of
 * them if there is one. A barline is of the bar that it ends.
 */
export function barsIn(tab, area) {
  const line = lineAt(tab, area.from);
  const isBar = (i) => Boolean(tab.columns[i].bar);
  let { from, to } = area;
  while (from > line.from && !isBar(from - 1)) from--;
  const last = lineAt(tab, to).to;
  while (to < last && !isBar(to)) to++;
  const inside = tab.columns.slice(from, to).filter(({ bar }, i) => bar && i > 0).length;
  return { from, to, number: 1 + inside };
}

/** Empties bars, and leaves them as long as they are. */
export function clearBars(tab, area) {
  const { from, to } = barsIn(tab, area);
  const [empty] = emptyColumns(stringCount(tab), 1);
  return { ...tab, columns: tab.columns.map((column, i) => (i >= from && i <= to && !column.bar ? empty : column)) };
}

/** Takes bars out, with the barline at their end. */
export function deleteBars(tab, area) {
  const { from, to } = barsIn(tab, area);
  return removeColumns(tab, from, to);
}

/**
 * Copies an area. The copy is { whole, columns, starts }: whole if it has every string,
 * and so can be put between other columns. If not, it has no barlines or signs
 * above, and its cells are only those of the strings copied.
 */
export function copyArea(tab, { from, to, top, bottom }) {
  const columns = tab.columns.slice(from, to + 1);
  if (top === 0 && bottom === stringCount(tab) - 1) {
    const starts = tab.starts.filter((start) => start > from && start <= to).map((start) => start - from);
    return { whole: true, columns, starts: [0, ...starts] };
  }
  return {
    whole: false,
    columns: columns.filter((column) => !column.bar).map(({ cells }) => ({ cells: cells.slice(top, bottom + 1), above: [] })),
  };
}

/**
 * Pastes a copy at a column. One with every string fills the empty columns there,
 * and only moves the rest of the line along if it needs more. One of only some strings goes over what is there, from the
 * string given down. ending is as for splice. Returns the tab, and the last
 * column pasted.
 */
export function paste(tab, { whole, columns, starts }, { column, string, ending = false }) {
  const { strings } = tabInstrument(tab);
  const frets = lastFret(tab);
  const fit = (cell) => (cell && typeof cell.fret === 'number' ? { ...cell, fret: Math.min(cell.fret, frets) } : cell);
  if (whole && columns.every((c) => c.bar || c.cells.length === strings.length)) {
    const fitted = columns.map((c) => (c.bar ? c : { ...c, cells: c.cells.map(fit) }));
    const end = ending ? column - 1 : lineAt(tab, Math.min(column, tab.columns.length - 1)).to;
    let room = 0;
    while (room < count(columns) && column + room <= end && isBlank(tab.columns[column + room])) room++;
    const pasted = splice(tab, column, room, fitted, ending);
    // Lines in it stay lines
    const all = [...pasted.starts, ...starts.slice(1).map((start) => start + column)].sort((a, b) => a - b);
    return { tab: { ...pasted, starts: [...new Set(all)] }, last: column + columns.length - 1 };
  }
  let result = tab;
  let at = column;
  for (const { cells } of columns.filter((c) => !c.bar)) {
    while (result.columns[at]?.bar) at++;
    if (at === result.columns.length) result = insertColumns(result, at);
    result = withColumn(result, at, (old) => tidy({
      ...old, cells: old.cells.map((cell, s) => (s >= string && s < string + cells.length ? fit(cells[s - string]) : cell)),
    }));
    at++;
  }
  return { tab: result, last: Math.max(column, at - 1) };
}

/** String names as written beside the strings in text, from string 1, which is written small. */
export function stringNames(tab) {
  const { strings, flats } = tabInstrument(tab);
  return strings.map(({ midi }, string) => {
    const name = noteName(midi, flats);
    return string === 0 ? name.toLowerCase() : name;
  });
}

// ---------- Text ----------

const cellText = (cell) => (cell ? `${cell.wrap}${cell.fret}${CLOSE[cell.wrap]}${cell.marks.join('')}` : '');
const NOTE = /^([(<]?)(\d{1,2}|x)([)>]?)((?:tr|[hp/\\_br~T])*)$/;

function parseCell(text, frets) {
  if (text === '') return null;
  const [, wrap, fret, close, marks] = NOTE.exec(text) ?? [];
  if (fret === undefined || CLOSE[wrap] !== close) throw new Error(`Not a note: ${text}`);
  const found = marks.match(/tr|./g) ?? [];
  return { fret: fret === 'x' ? fret : Math.min(Number(fret), frets), wrap, marks: MARKS.filter((m) => found.includes(m)) };
}

/** Writes a tab as plain text that also reads well elsewhere. */
export function toText(tab) {
  const instrument = tabInstrument(tab);
  const names = stringNames(tab).map((name) => name.replace('♯', '#').replace('♭', 'b'));
  const margin = Math.max(...names.map((n) => n.length));
  const { id: tuning, name, notes } = instrument.tunings.find((t) => t.id === tab.tuning);
  const lengths = tab.columns.flatMap((c) => (c.bar ? [c.bar.length] : [c.above.join('').length, ...c.cells.map((cell) => cellText(cell).length)]));
  const width = 1 + Math.max(2, ...lengths); // Of every column, so that they line up
  const blocks = lines(tab).map(({ from, to }, i) => {
    const row = tab.columns.slice(from, to + 1);
    const written = names.map((label, string) => (
      `${label.padEnd(margin)}|${row.map((c) => `-${(c.bar ?? cellText(c.cells[string])).padEnd(width - 1, '-')}`).join('')}-|`));
    if (row.some((c) => c.above?.length)) {
      written.unshift(`${' '.repeat(margin + 1)}${row.map((c) => ` ${(c.above ?? []).join('').padEnd(width - 1)}`).join('')}`.trimEnd());
    }
    const chords = row.flatMap(({ chord }, at) => (chord ? [`${at} ${chord}`] : []));
    const words = row.flatMap(({ word }, at) => (word ? [`${at} ${word}`] : []));
    return [`Tab ${i + 1}`, ...(words.length ? [`Words: ${words.join(' | ')}`] : []), ...(chords.length ? [`Chords: ${chords.join(' | ')}`] : []), ...written].join('\n');
  });
  const head = [
    `Instrument: ${instrument.name}`, `Tuning: ${name}`,
    ...(tuning.startsWith('own:') ? [`Notes: ${notes}`] : []), // For where the user's own is not known
    `Tempo: ${tab.bpm}`,
    ...(tab.capo ? [`Capo: ${tab.capo}`] : []), ...(tab.signature ? [`Signature: ${tab.signature}`] : []),
    ...(tab.key ? [`Key: ${tab.key}`] : []),
    `Column width: ${width}`,
  ];
  return `${head.join('\n')}\n\n${blocks.join('\n\n')}\n`;
}

/** Reads text written by toText. Throws if it is anything else. */
export function fromText(text) {
  const rows = text.replaceAll('\r', '').split('\n');
  const field = (label) => rows.find((l) => l.startsWith(`${label}: `))?.slice(label.length + 2).trim();
  const number = (label, fallback, min, max) => {
    const value = Number(field(label) ?? fallback);
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  };
  const instrument = INSTRUMENTS.find((i) => i.name === field('Instrument'));
  const tuning = learnTuning(instrument, field('Tuning'), field('Notes'));
  if (!tuning) throw new Error('Not a tab from this app');

  const height = instrument.count;
  const width = number('Column width', 3, 3, 20); // Older tabs do not say
  const STRING = /^([A-Ga-g][#b]? *)\|(-.*)-\|$/;
  const found = rows.flatMap((line, at) => {
    const match = STRING.exec(line);
    return match ? [{ at, margin: match[1].length + 1, body: match[2] }] : [];
  });
  if (!found.length || found.length % height) throw new Error('Not a tab from this app');

  const columns = [];
  const starts = [];
  for (let first = 0; first < found.length; first += height) {
    const block = found.slice(first, first + height);
    const { at, margin, body } = block[0];
    if (body.length % width || block.some((row) => row.body.length !== body.length)) throw new Error('Not a tab from this app');
    const listed = (label) => [1, 2, 3].map((up) => rows[at - up]).find((line) => line?.startsWith(`${label}: `))?.slice(label.length + 2).split(' | ') ?? [];
    const read = (label) => listed(label).map((text) => /^(\d+) (.+)$/.exec(text) ?? []);
    const over = /^(Chords: |Words: |Tab \d)/.test(rows[at - 1]) ? '' : (rows[at - 1] ?? '').slice(margin);
    starts.push(columns.length);
    for (let start = 0; start < body.length; start += width) {
      const texts = block.map((row) => row.body.slice(start, start + width).replaceAll('-', ''));
      if (BARS.includes(texts[0])) columns.push({ bar: texts[0] });
      else {
        const signs = over.slice(start, start + width).match(/PM|[>nVpima]/g) ?? [];
        columns.push({ cells: texts.map((t) => parseCell(t, instrument.fretRange[1])), above: ABOVE.filter((sign) => signs.includes(sign)) });
      }
    }
    for (const [, place, name] of read('Chords')) {
      const column = columns[starts.at(-1) + Number(place)];
      if (column?.cells && chordName(name)) column.chord = chordName(name);
    }
    for (const [, place, word] of read('Words')) {
      const column = columns[starts.at(-1) + Number(place)];
      if (column?.cells) column.word = word.trim().slice(0, WORD_LENGTH);
    }
  }
  // Older tabs may end with this barline. Now it is drawn at the end by itself
  if (columns.at(-1).bar === '|]' && columns.some((column) => !column.bar)) columns.pop();
  const signature = field('Signature');
  return {
    instrument: instrument.id,
    tuning: tuning.id,
    bpm: number('Tempo', DEFAULT_BPM, 30, 250),
    capo: number('Capo', 0, 0, instrument.fretRange[1]),
    signature: SIGNATURES.includes(signature) ? signature : '',
    key: findKey(field('Key'))?.id ?? '',
    columns,
    starts: starts.filter((start) => start === 0 || start < columns.length),
  };
}

/** What a tab is for, from its text, such as 'Guitar, Standard'. */
export const readHead = (text) => /^Instrument: (.*)\r?\nTuning: (.*)/.exec(text)?.slice(1).join(', ') ?? '';
