// Tabs as they are written in plain text on Ultimate Guitar and elsewhere: a line of
// dashes for each string, with the frets on it. This reads them and writes them.

import { findInstrument } from './instruments.js';
import { keyName, readKey } from './key.js';
import { beatMarks } from './tab-time.js';
import { ABOVE, CHORD_LENGTH, FINGERS, HIDDEN, SIGNATURES, WORD_LENGTH, isBlank, lines, newTab, stringNames, tabInstrument, withRoom } from './tab.js';

const WIDEST = 12; // The most letters from one column to the next
const WIDTH = 78; // Letters across a page, unless there is another width
const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
const plain = (name) => name.replaceAll('♯', '#').replaceAll('♭', 'b');

// ---------- Writing ----------

const LEGEND = {
  h: 'hammer-on', p: 'pull-off', '/': 'slide up', '\\': 'slide down', b: 'bend', r: 'release', '~': 'vibrato',
  tr: 'trill', t: 'tap', '=': 'tie or slur', x: 'muted string',
};

/** The marks of a note as they are written there. A tap goes before its fret. */
const marksOf = ({ marks }) => marks.filter((mark) => mark !== 'T').map((mark) => (mark === '_' ? '=' : mark));
const cellText = (cell) => {
  if (!cell) return '';
  const fret = cell.wrap === '(' ? `(${cell.fret})` : cell.wrap === '<' ? `<${cell.fret}>` : String(cell.fret);
  return `${cell.marks.includes('T') ? 't' : ''}${fret}${marksOf(cell).join('')}`;
};

/** The signs over a column, and the fingers, which are written on a line of their own. */
const apart = (above) => [above.filter((sign) => !FINGERS.includes(sign)), above.filter((sign) => FINGERS.includes(sign))];

/** How many letters apart columns must be for what is over each to end before the next begins. */
function spacingOf(tab) {
  const gaps = lines(tab).flatMap(({ from, to }) => {
    const chords = tab.columns.slice(from, to + 1).filter((column) => !column.bar)
      .flatMap(({ chord }, i) => (chord ? [{ i, length: chord.length }] : []));
    return chords.slice(1).map(({ i }, k) => Math.ceil((chords[k].length + 1) / (i - chords[k].i)));
  });
  const signs = tab.columns.flatMap(({ above = [] }) => apart(above).map((row) => row.join('').length + 1));
  return Math.min(WIDEST, Math.max(2, ...gaps, ...signs));
}

/** How many letters apart the columns of a bar must be for each word to end before the next. */
function roomForWords(columns) {
  const words = columns.flatMap(({ word }, i) => (word ? [{ i, length: word.length }] : []));
  return Math.min(WIDEST, Math.max(0, ...words.map(({ i, length }, k) => Math.ceil((length + 1) / ((words[k + 1]?.i ?? columns.length) - i)))));
}

/**
 * A tab as text: { title, about, systems, legend, places }, each a list of lines but
 * the title. places says where each system has its columns, or null for a heading:
 * { from, to, at, width, over }, in letters, over being how many rows are over the strings, at being the middle of each column. least is
 * the fewest letters from one column to the next, counted whether to write the beats
 * over the strings, and worded whether to write what is sung under them.
 */
export function writeTab(tab, name, across = WIDTH, least = 2, counted = false, worded = true) {
  const instrument = tabInstrument(tab);
  // The highest is only in small letters to tell it from another of the same name
  const capital = (n) => n[0].toUpperCase() + n.slice(1);
  const own = stringNames(tab).map(plain);
  const names = own.map((n, i) => (own.filter((m) => capital(m) === capital(n)).length > 1 ? n : capital(n)));
  const margin = Math.max(...names.map((n) => n.length));
  const open = instrument.tunings.find((t) => t.id === tab.tuning).notes.replace(/\d/g, '');
  const spacing = spacingOf(tab);
  const marks = counted ? beatMarks(tab) : [];
  const about = [
    `Tuning: ${open}`,
    `Capo: ${tab.capo ? `${ordinal(tab.capo)} fret` : 'no capo'}`,
    ...(tab.key ? [`Key: ${plain(keyName(tab.key))}`] : []),
    `Tempo: ${tab.bpm} bpm`,
    ...(tab.signature ? [`Time signature: ${tab.signature}`] : []),
    ...(spacing > 2 ? [`Spacing: ${spacing}`] : []), // Which cannot always be told from where the notes are
  ];

  const systems = [];
  const places = [];
  const all = lines(tab);
  all.forEach(({ from, to: last }, part) => {
    // Without the empty space at the end, unless it is all empty
    let to = last;
    while (to > from && isBlank(tab.columns[to])) to--;
    if (isBlank(tab.columns[to])) to = last;
    if (all.length > 1) {
      systems.push([`[Part ${part + 1}]`]);
      places.push(null);
    }
    let rows = null;
    const begin = () => { rows = { above: '', fingers: '', chords: '', beats: '', words: '', strings: names.map(() => ''), from: null, at: [] }; };
    const end = () => {
      if (!rows?.strings[0]) return;
      const over = [rows.chords, rows.fingers, rows.above, rows.beats].filter((row) => row.trim()).map((row) => `${' '.repeat(margin + 1)}${row}`.trimEnd());
      places.push({ over: over.length, from: rows.from, to: rows.from + rows.at.length - 1, at: rows.at, width: margin + 1 + rows.strings[0].length });
      systems.push([...over, ...rows.strings.map((row, i) => `${names[i].padEnd(margin)}|${row}`), ...(rows.words ? [`${' '.repeat(margin + 1)}${rows.words}`] : [])]);
    };
    const add = (texts, above = [[], []]) => {
      rows.strings = rows.strings.map((row, i) => row + texts[i]);
      [rows.above, rows.fingers] = [rows.above, rows.fingers].map((row, i) => row + above[i].join('').padEnd(texts[0].length));
    };
    const place = (column, width) => {
      rows.from ??= column;
      rows.at.push(margin + 1 + rows.strings[0].length + width / 2);
    };
    begin();
    let first = true; // In its bar, or on its line, where a dash comes before
    for (let i = from; i <= to; i++) {
      const column = tab.columns[i];
      if (column.bar) {
        const bar = column.bar === HIDDEN ? '|' : column.bar;
        place(i, { '|': 1, '||': 2, '|]': 2 }[bar] ?? 3);
        const middle = (row) => row === Math.floor(names.length / 2) - 1 || row === Math.floor(names.length / 2);
        add(names.map((_, row) => ({
          '|': '|', '||': '||', '|]': '||', '|:': `||${middle(row) ? '*' : '-'}`, ':|': `${middle(row) ? '*' : '-'}||`,
        }[bar])));
        first = true;
        continue;
      }
      // Every column of a bar is as wide as its widest, so that the time can be seen
      let [start, stop] = [i, i];
      while (start > from && !tab.columns[start - 1].bar) start--;
      while (stop < to && !tab.columns[stop + 1].bar) stop++;
      const width = Math.max(least, spacing, worded ? roomForWords(tab.columns.slice(start, stop + 1)) : 0, 1 + Math.max(1, ...tab.columns.slice(start, stop + 1)
        .flatMap(({ cells, above }) => [...apart(above).map((signs) => signs.join('').length), ...cells.map((cell) => cellText(cell).length)])));
      // A bar that does not fit goes on a line of its own, if it fits there
      const whole = (stop - i + 1) * width + 4;
      const used = margin + 1 + rows.strings[0].length;
      if (rows.strings[0] && ((first && used + whole > across && whole < across - margin && used > across / 2) || used + width + 4 > across)) {
        end();
        begin();
        first = true;
      }
      if (first) add(names.map(() => '-'));
      first = false;
      if (column.chord) rows.chords = `${rows.chords.padEnd(rows.strings[0].length)}${rows.chords.length > rows.strings[0].length ? ' ' : ''}${column.chord}`;
      if (worded && column.word) rows.words = `${rows.words.padEnd(rows.strings[0].length)}${rows.words.length > rows.strings[0].length ? ' ' : ''}${column.word}`;
      for (const { at } of marks[i] ?? []) {
        const start = rows.strings[0].length + Math.round(at * width);
        if (rows.beats.length <= start) rows.beats = `${rows.beats.padEnd(start)}'`;
      }
      place(i, Math.max(1, ...column.cells.map((cell) => String(cell?.fret ?? '').length)));
      add(column.cells.map((cell) => cellText(cell).padEnd(width, '-')), apart(column.above));
    }
    // The end is always closed
    if (!/\|$/.test(rows.strings[0])) add(names.map(() => '|'));
    end();
  });

  const cells = tab.columns.flatMap((c) => c.cells ?? []).filter(Boolean);
  const used = new Set(cells.flatMap((cell) => [...marksOf(cell), ...(cell.marks.includes('T') ? ['t'] : []), ...(cell.fret === 'x' ? ['x'] : [])]));
  const legend = Object.entries(LEGEND).filter(([sign]) => used.has(sign)).map(([sign, meaning]) => `${sign.padEnd(3)}${meaning}`);
  return { title: `${name} ${instrument.id === 'guitar' ? '' : `${instrument.name} `}Tab`, about, systems, legend, places };
}

/** A tab as text without its title. */
export function tabToText(tab) {
  const { about, systems } = writeTab(tab, '');
  return [about.join('\n'), ...systems.map((rows) => rows.join('\n'))].join('\n\n');
}

/** Whether there is a tab in some text that can be read. */
export function isWriting(text) {
  try {
    readTab(text);
    return true;
  } catch {
    return false;
  }
}

/** A tab as one piece of text, for a file. */
export function tabToWriting(tab, name) {
  const { title, about, systems, legend } = writeTab(tab, name);
  const parts = [title, about.join('\n'), ...systems.map((rows) => rows.join('\n')), ...(legend.length ? [legend.join('\n')] : [])];
  return `${parts.join('\n\n')}\n`;
}

// ---------- Reading ----------

const LABEL = String.raw`(?:([A-Ga-g][#b♯♭]?)\s*)?`;
const STRING = new RegExp(String.raw`^\s*${LABEL}([|:]?[-|].*)$`);
const BODY = /^[-\d|:*.oxXhHpPbBrRtTsSvV/\\~()<>^= _]+$/;
// The name of a chord, and a line with nothing else on it
const CHORD = /^(?:N\.?C\.?|\(?[A-G][#b♯♭]?(?:maj|min|dim|aug|sus|add|alt|omit|no|[mM°øΔo+\-(),]|[#b♯♭]?\d{1,2})*(?:\/[A-G][#b♯♭]?)?\)?)$/;
const chordsOn = (line = '') => {
  const words = [...line.matchAll(/\S+/g)];
  return words.length && words.every(([word]) => CHORD.test(word)) ? words.map(({ 0: name, index: at }) => ({ name, at })) : [];
};
const COUNT = /^\s*'[\s']*$/; // Marks for the beats, which are not read
const PICKING = /^\s*[pima]{1,4}(?:\s+[pima]{1,4})*\s*$/;
const SIGNS = /^[\sPpMm.\->nV⊓|]+$/;
const HEADING = /^\s*(?:\[.+\]|[A-Za-z][\w '-]{1,24}\s*\d*:)\s*$/;
const PART = /^\s*\[Part \d+\]\s*$/; // Which writeTab() puts over what is on a line of its own. Another heading, such as for a verse, only begins a bar

/** What is sung, on the line under the strings, which begins to the right of their names. Anything else there is a remark. */
const wordsOn = (line = '') => (/^\s{2,}\S/.test(line) && /[A-Za-z]/.test(line) && !chordsOn(line).length && !PICKING.test(line) && !SIGNS.test(line) ? [...line.matchAll(/\S+/g)].map(({ 0: name, index: at }) => ({ name, at })) : []);

/** A line of a tab as { label, body, at }, or null if it is something else. */
function readString(line) {
  const match = STRING.exec(line);
  if (!match) return null;
  // What follows the last barline or dash is a remark, such as x2
  const body = match[2].slice(0, Math.max(match[2].lastIndexOf('|'), match[2].lastIndexOf('-')) + 1);
  if (body.split('-').length < 4 || !BODY.test(body)) return null;
  return { label: match[1] ?? '', body };
}

/**
 * Reads a tab from text. Returns { tab, name, remarks }, where name is a title if
 * there is one. Throws, with a message to show, if there is no tab in it that can be
 * read. What it does not say is as in like, a tab: the speed, the signature, the key, and
 * which instrument, when four strings could be either. like.spacing is how far apart its
 * columns are at least, if that is known.
 */
export function readTab(text, like = {}) {
  const { instrument = 'guitar' } = like;
  const all = text.replaceAll('\r', '').replaceAll('\t', '    ').replace(/[–—−‐‑]/g, '-').replaceAll('’', "'").split('\n');
  const runs = []; // Strings on lines in a row: { strings, above, heading }
  let heading = null; // What came before, 'part' or 'section'
  all.forEach((line, i) => {
    const string = readString(line);
    if (!string) {
      if (PART.test(line)) heading = 'part';
      else if (HEADING.test(line)) heading ||= 'section';
      return;
    }
    if (runs.length && runs.at(-1).end === i - 1) {
      runs.at(-1).strings.push(string);
      runs.at(-1).end = i;
    } else {
      const over = all.slice(Math.max(0, i - 4), i).filter((row) => !COUNT.test(row)).reverse();
      runs.push({ strings: [string], end: i, above: over, heading, start: i });
      heading = null;
    }
  });
  if (!runs.length) throw new Error('No tab in text format was found there');
  const height = [6, 4].find((n) => runs.filter(({ strings }) => strings.length % n === 0).length >= runs.length / 2);
  if (!height) throw new Error('Only tabs with six strings, or four for bass and ukulele, can be converted');
  const systems = runs.filter(({ strings }) => strings.length % height === 0).flatMap(({ strings, above, heading: starts, start, end }) => (
    Array.from({ length: strings.length / height }, (_, i) => ({
      strings: strings.slice(i * height, (i + 1) * height), above: i ? [] : above, line: all[start], starts: i ? null : starts,
      below: (i + 1) * height === strings.length ? wordsOn(all[end + 1]) : [],
    }))));

  const remarks = [];
  const head = all.slice(0, runs[0].start);
  const id = height === 6 ? 'guitar' : fourStrings(systems[0], head, instrument);
  const { tuning, unknown } = findTuning(findInstrument(id), systems[0], [...head, ...all], like);
  if (unknown) remarks.push(`Its tuning, ${unknown}, is not in the app, so Standard was used`);
  const find = (...patterns) => patterns.map((pattern) => pattern.exec(text)?.[1]).find(Boolean);
  const bpm = Number(find(/\b(?:tempo|bpm)\b\s*[:=]?\s*(\d{2,3})/i, /\b(\d{2,3})\s*bpm\b/i, /[♩q]\s*=\s*(\d{2,3})/));
  const capo = Number(find(/\bcapo\b\s*[:.]?\s*(?:on\s+)?(?:fret\s+)?(\d{1,2})/i));
  const signature = find(/\b(?:time(?: signature)?|signature)\s*[:=]?\s*(\d{1,2}\/\d{1,2})/i);
  const tab = {
    ...newTab(id, tuning),
    bpm: bpm >= 30 && bpm <= 250 ? bpm : like.bpm ?? newTab(id, tuning).bpm,
    capo: capo > 0 && capo <= findInstrument(id).fretRange[1] ? capo : 0,
    signature: SIGNATURES.includes(signature) ? signature : like.signature ?? '',
    key: readKey(find(/^\s*key\s*(?:of)?\s*[:=]\s*(.+)/im) ?? '')?.id ?? like.key ?? '',
  };

  const spacing = Math.max(like.spacing ?? 2, Number(find(/^\s*spacing\s*[:=]\s*(\d{1,2})/im) ?? 2));
  const most = findInstrument(id).fretRange[1];
  const read = systems.map((system) => readSystem(system, most));
  const even = read.every((system) => barsOf(system).every((bar) => evenWidth(bar, spacing)));
  const unit = usualGap(read);
  tab.columns = [];
  tab.starts = [];
  read.forEach((system, i) => {
    if (i === 0 || (systems[i].starts === 'part' && tab.columns.length > tab.starts.at(-1))) tab.starts.push(tab.columns.length);
    else if (systems[i].starts && !tab.columns.at(-1).bar) tab.columns.push({ bar: '|' });
    tab.columns.push(...toColumns(system, even ? spacing : 0, unit, height));
  });
  if (tab.columns.every((column) => column.bar || isBlank(column))) throw new Error('There are no notes in that tab');
  return { tab: withRoom(tab, tab.columns.length - 1), name: findTitle(head), remarks };
}

function fourStrings({ strings }, head, instrument) {
  const labels = strings.map(({ label }) => label.toUpperCase()).join('');
  if (/^AECG$/.test(labels) || /\bukulele\b/i.test(head.join('\n'))) return 'ukulele';
  if (labels || /\bbass\b/i.test(head.join('\n'))) return 'bass';
  return findInstrument(instrument).count === 4 ? instrument : 'bass';
}

const CLASSES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const classOf = (note) => (CLASSES[note[0].toUpperCase()] + (/[#♯]/.test(note) ? 1 : /[b♭]/.test(note.slice(1)) ? 11 : 0)) % 12;

/** The tuning, from what the text says or else from the names of the strings: { tuning, unknown }. */
function findTuning({ id, tunings, count }, system, text, like) {
  const said = text.map((line) => /\btuning\b\s*[:=-]?\s*(.+)/i.exec(line)?.[1]).find(Boolean) ?? '';
  const notes = new RegExp(String.raw`(?:^|[^A-Za-z])((?:[A-Ga-g][#b♯♭]?[\s,-]*){${count}})(?![A-Za-z#])`).exec(said)?.[1].match(/[A-Ga-g][#b♯♭]?/g);
  const labels = system.strings.map(({ label }) => label).reverse();
  const same = (a, b) => a.length === b.length && a.every((note, i) => classOf(note) === classOf(b[i]));
  // Octaves are not written, so of those that fit the one in use comes first
  const mine = like.instrument === id ? tunings.filter((t) => t.id === like.tuning) : [];
  const find = (wanted) => wanted && [...mine, ...tunings].find((t) => same(t.notes.replace(/\d/g, '').split(' '), wanted));
  const known = find(notes);
  if (known) return { tuning: known.id };
  const simple = (name) => plain(name).toLowerCase().replace(/[^a-z#]/g, '');
  const named = said && tunings.filter((t) => simple(said).includes(simple(t.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (named) return { tuning: named.id };
  if (/half|\beb\b/i.test(said) && tunings.some((t) => t.id === 'e-flat')) return { tuning: 'e-flat' };
  // Only then by the names of the strings, which are often left as they usually are
  const written = labels.every(Boolean) ? labels : null;
  return { tuning: find(written)?.id ?? 'standard', unknown: notes?.join(' ') ?? (written && !find(written) ? written.join(' ') : null) };
}

/** 'Song - Artist' from the lines before a tab. */
function findTitle(head) {
  const rows = head.map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean);
  for (let i = 0; i < rows.length; i++) {
    const [, song, artist] = /^(.+?)\s+(?:bass |ukulele |guitar )?tabs?(?:\s*\(?ver(?:sion)?\.? ?\d+\)?)?(?:\s+by\s+(.+))?$/i.exec(rows[i]) ?? [];
    const by = artist ?? /^by\s+(.+)/i.exec(rows[i + 1] ?? '')?.[1];
    if (song && song.length <= 80) return (by ? `${song} - ${by}` : song).slice(0, 80);
  }
  return '';
}

// ---------- One system: the strings of one line of a tab ----------

const NOTE = /^([tT]?)([(<]?)(\d{1,2}|[xX])([)>]?)/;
const LINK = { h: 'h', H: 'h', p: 'p', P: 'p', '/': '/', '\\': '\\', '=': '_' };

/** Finds the barlines, and the notes with where they are: { bars, notes, above, end }. */
function readSystem({ strings, above, line, below }, most) {
  // Names of different lengths would put the strings out of step
  const bodies = strings.map(({ body }) => body.replaceAll(' ', '-').replace(/^[|:]/, '|'));
  const end = Math.max(...bodies.map((body) => body.length));
  const isBar = (at) => bodies.filter((body) => body[at] === '|').length >= bodies.length - 1;
  const dotted = (at) => bodies.some((body) => /[*o:.]/.test(body[at] ?? ''));
  const bars = [];
  for (let at = 0; at < end; at++) {
    if (!isBar(at)) continue;
    let last = at;
    while (isBar(last + 1)) last++;
    const [before, after] = [at > 0 && dotted(at - 1), dotted(last + 1)];
    bars.push({ from: before ? at - 1 : at, to: after ? last + 1 : last, before, after, double: last > at });
    at = last;
  }

  const notes = bodies.flatMap((body, string) => readNotes(body, most).map((note) => ({ ...note, string })));
  // What is over the strings lines up with the first of them
  const shift = Math.max(0, line.indexOf(strings[0].body.slice(0, 8)));
  // Chords are over any signs, or right over the strings
  const kind = (row) => (PICKING.test(row) ? 'fingers' : SIGNS.test(row) && row.trim() ? 'signs' : chordsOn(row).length ? 'chords' : null);
  const rows = {};
  for (const row of above) {
    const is = kind(row);
    if (!is || rows[is] || rows.chords) break;
    rows[is] = row;
  }
  const chords = chordsOn(rows.chords).map(({ name, at }) => ({ name, at: at - shift }));
  const signs = [...(rows.signs ?? '').matchAll(/P\.? ?M\.?[-. ]*\|?|[>nV⊓]/gi)].map((match) => ({
    sign: { '⊓': 'n' }[match[0]] ?? (/^[>nV]$/.test(match[0]) ? match[0] : 'PM'),
    from: match.index - shift,
    to: match.index - shift + (/^P/i.test(match[0]) ? match[0].trimEnd().length - 1 : 0),
  }));
  // Signs right after each other are all over the same note
  signs.forEach((sign, i) => { if (i && sign.from === signs[i - 1].to + 1) Object.assign(sign, { from: signs[i - 1].from }); });
  for (const { 0: letters, index } of (rows.fingers ?? '').matchAll(/[pima]+/g)) {
    signs.push(...[...letters].map((sign) => ({ sign, from: index - shift, to: index - shift })));
  }
  return { bars, notes, signs, chords, words: below.map(({ name, at }) => ({ name, at: at - shift })), end };
}

function readNotes(body, most) {
  const notes = [];
  let i = 0;
  while (i < body.length) {
    const match = NOTE.exec(body.slice(i));
    if (match) {
      let [whole, tap, open, fret, close] = match;
      if (Number(fret) > most) { // Two notes with nothing between them
        fret = fret[0];
        whole = `${tap}${open}${fret}`;
        close = '';
      }
      const wrap = open === '(' && close === ')' ? '(' : open === '<' && close === '>' ? '<' : '';
      notes.push({ at: i, width: whole.length, full: whole.length, fret: /x/i.test(fret) ? 'x' : Number(fret), wrap, marks: tap ? ['T'] : [] });
      i += whole.length;
      continue;
    }
    const note = notes.at(-1);
    const rest = body.slice(i);
    const mark = (sign) => { if (note && !note.marks.includes(sign)) note.marks.push(sign); };
    const before = note?.marks.length;
    const start = i;
    const bend = /^[bB^rR]\(?\d*\)?/.exec(rest); // With the fret that it goes to
    if (/^tr/i.test(rest)) {
      mark('tr');
      i += 2;
    } else if (bend) {
      mark(/r/i.test(bend[0]) ? 'r' : 'b');
      i += bend[0].length;
    } else {
      const next = Number(/^[sS]\(?(\d+)/.exec(rest)?.[1]);
      if (/^[sS]/.test(rest) && note && next >= 0) mark(next < note.fret ? '\\' : '/');
      // A sign that is on its own belongs to nothing
      else if (LINK[rest[0]] && note && i - note.at - note.width <= 3) mark(LINK[rest[0]]);
      else if (/^[~vV]/.test(rest)) mark('~');
      i += 1;
    }
    if (note && note.marks.length > before && start === note.at + note.full) note.full += i - start;
  }
  return notes;
}

/** Where notes begin within each bar, as lists of { at, width, notes }, and the spaces around them. */
function barsOf({ bars, notes, end }) {
  const edges = bars[0]?.from === 0 ? bars : [{ from: -1, to: -1 }, ...bars];
  return edges.map((bar, i) => {
    const from = bar.to;
    const to = edges[i + 1]?.from ?? end;
    const moments = [];
    for (const note of notes.filter(({ at }) => at > from && at < to).sort((a, b) => a.at - b.at)) {
      const last = moments.at(-1);
      // A fret of two digits is often moved over by one to line up on the right
      const together = last && (note.at === last.at || (note.at === last.at + 1 && last.notes.every((n) => n.string !== note.string)));
      if (together) {
        last.notes.push(note);
        last.width = Math.max(last.width, note.width);
        last.full = Math.max(last.full, note.full);
      } else moments.push({ at: note.at, width: note.width, full: note.full, notes: [note] });
    }
    return { bar: i === 0 ? null : bar, start: bar, from, to, moments };
  }).map((part, i, all) => (
    // Dashes after the last barline are nothing
    i > 0 && i === all.length - 1 && !part.moments.length ? { ...part, to: part.from } : part));
}

/** How far apart in letters notes usually are when they follow at once. */
function usualGap(systems) {
  const gaps = systems.flatMap((system) => barsOf(system).flatMap(({ moments }) => (
    moments.slice(1).map((moment, i) => moment.at - moments[i].at - (moments[i].width - 1)))));
  const counts = new Map();
  for (const gap of gaps) if (gap >= 2) counts.set(gap, (counts.get(gap) ?? 0) + 1);
  return [...counts].filter(([, count]) => count >= gaps.length / 10).map(([gap]) => gap).sort((a, b) => a - b)[0] ?? 2;
}

/** The width of the columns of a bar, if its notes are evenly spaced, or null. */
function evenWidth({ from, to, moments }, spacing) {
  if (to - from < 2) return 1; // There is nothing in it
  const widest = Math.max(1, ...moments.map(({ full }) => full));
  for (let width = Math.max(widest + 1, spacing); width <= WIDEST; width++) {
    if ((to - from - 2) % width === 0 && moments.every(({ at }) => (at - from - 2) % width === 0)) return width;
  }
  return null;
}

/** even is how far apart columns are at least if they are evenly spaced, or else 0. */
function toColumns(system, even, unit, height) {
  const columns = [];
  const spots = []; // Where some of the columns are, for the chords over them
  const empty = (number, at) => {
    if (at !== undefined) spots.push({ at, column: columns.length });
    for (let i = 0; i < number; i++) columns.push({ cells: Array(height).fill(null), above: [] });
  };
  const add = (bar) => columns.push({ bar });
  const write = ({ at, full, notes }) => {
    const cells = Array(height).fill(null);
    for (const { string, fret, wrap, marks } of notes) cells[string] = { fret, wrap, marks };
    const above = system.signs.filter((s) => s.from <= at + full - 1 && s.to >= at).map(({ sign }) => sign);
    spots.push({ at, column: columns.length });
    columns.push({ cells, above: ABOVE.filter((sign) => above.includes(sign)) });
  };
  barsOf(system).forEach((part) => {
    const { bar, start, from, to, moments } = part;
    if (bar) {
      if (bar.before) add(':|');
      if (bar.after) add('|:');
      if (!bar.before && !bar.after) add(bar.double ? '||' : '|');
    } else if (start.after) add('|:');
    if (to - from < 2) return; // After the last barline
    if (even) {
      for (let at = from + 2; at < to; at += evenWidth(part, even)) {
        const moment = moments.find((m) => m.at === at);
        if (moment) write(moment);
        else empty(1, at);
      }
      return;
    }
    if (!moments.length) {
      empty(Math.max(1, Math.round((to - from - 1) / unit)), from + 2);
      return;
    }
    empty(Math.max(0, Math.floor((moments[0].at - from - 2) / unit)));
    moments.forEach((moment, i) => {
      write(moment);
      const next = moments[i + 1]?.at ?? to;
      const gap = (next - moment.at - (moment.width - 1)) / unit;
      // A dash more before a barline is only there for looks
      empty(Math.max(1, i + 1 < moments.length ? Math.round(gap) : Math.ceil(gap - 0.5)) - 1);
    });
  });
  // Each chord goes over the nearest column, unless there is one there
  for (const { name, at } of system.chords) {
    const [nearest] = [...spots].sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at));
    if (nearest && !columns[nearest.column].chord) columns[nearest.column].chord = name.slice(0, CHORD_LENGTH);
  }
  for (const { name, at } of system.words) {
    const [nearest] = spots.toSorted((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at));
    if (!nearest) break;
    const column = columns[nearest.column];
    column.word = `${column.word ? `${column.word} ` : ''}${name}`.slice(0, WORD_LENGTH);
  }
  return columns;
}

