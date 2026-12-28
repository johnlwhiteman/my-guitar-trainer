// Writes a song from the song book as a tab for guitar, in one of three versions, in any key and tuning, and
// anywhere on the neck:
//
//   simple        only the melody
//   intermediate  the melody, with the bass of each chord, and a note of the chord while it waits
//   hard          the melody, with the chords picked under it all the time
//
// To pick a melody and a chord together, a shape is found for every chord that leaves a string free
// for the melody over it, and that a hand can hold.

import { neckOf } from './chord-ways.js';
import { findChords, movedName } from './chords.js';
import { KEYS, findKey, moveKey, spelled } from './key.js';
import { findInstrument, setUp } from './instruments.js';
import { SONG_KEYS } from './song-keys.js';
import { readSong } from './songs.js';
import { findStyle, usualHold } from './styles.js';
import { FINGERS, newNote, newTab, withChord } from './tab.js';
import { barBeats } from './tab-time.js';
import { findFingers, findVoicings } from './voicings.js';

export const VERSIONS = [{ id: 'simple', name: 'Basic' }, { id: 'intermediate', name: 'Intermediate' }, { id: 'hard', name: 'Advanced' }];
export const LAST_POSITION = 12;

/** The keys that a song can be in: major ones, or minor. */
export const keysOf = (song) => KEYS.filter(({ minor }) => minor === findKey(song.key).minor);
/** The key that a version of a song starts in. */
export const firstKey = (song, version) => song.keys?.[version] ?? SONG_KEYS[song.id]?.[VERSIONS.findIndex(({ id }) => id === version)] ?? song.key;

const HALF = 0.5; // The shortest note there is, in beats
const LEVELS = { melody: 1, bass: 0.75, inner: 0.5 }; // How loud each is played

/** The finger that plucks a string, from string 1: the ring, middle and index fingers have one each, and the thumb the rest. */
const fingerOf = (string) => FINGERS[Math.max(0, 3 - string)];

/** The name of a chord with its root as it is written in a key, such as D♭ in A♭ rather than C♯. */
export const inKey = (name, key) => name.replace(/^[A-G][♯♭]?/, spelled(60 + findChords(name)[0].tonic, key, false));

const known = new Map(); // Ways to play a chord, by its name and the frets there are

/** The ways to play a chord, by its name. If fits is given, only those that it is true of. */
function find(name, { strings, frets }, { id, fits, anyBass } = {}) {
  const key = `${name} ${frets} ${strings.map(({ midi }) => midi)} ${fits ? id : ''}`;
  if (!known.has(key)) known.set(key, findVoicings(findChords(name)[0], { strings, frets, fits, anyBass }));
  return known.get(key);
}

/** Those that go with one of STYLES at a position, or the usual ones if none do. */
function waysIn(name, position, ready, style) {
  const usual = find(name, ready);
  const { fits } = findStyle(style);
  if (fits) {
    const some = find(name, ready, findStyle(style));
    return some.length ? some : usual;
  }
  const hold = position === 0 ? usualHold(name, ready) : null;
  // Odd ones with open strings give way to the one that everyone plays
  if (hold === 'open') return usual.filter(({ frets }, i) => i === 0 || !frets.includes(0));
  const barred = hold ? find(name, ready, findStyle('barre')) : [];
  if (!barred.length) return usual;
  const isPart = (way) => barred.some(({ frets }) => way.frets.every((fret, string) => fret === null || fret === frets[string]));
  return [...barred, ...usual.filter((way) => way.first > barred[0].first || isPart(way))];
}

/** Every way to play a chord, by its name, with those of a style, and with a barre. */
export function waysOf(name, ready, style = 'usual') {
  const all = new Map([find(name, ready), find(name, ready, findStyle('barre')), find(name, ready, findStyle(style))].flat().map((way) => [shapeKey(way), way]));
  return [...all.values()].sort((a, b) => a.first - b.first);
}

/** The way to play a chord that is nearest to a position, in one of STYLES. */
export function shapeAt(name, position, ready, style) {
  return waysIn(name, position, ready, style).reduce((a, b) => (Math.abs(b.first - position) < Math.abs(a.first - position) ? b : a));
}

/** How the frets of a way to play a chord are written, from string 1. */
export const shapeKey = ({ frets }) => frets.map((fret) => fret ?? 'x').join(' ');

const FURTHEST = 12; // Half steps to transpose by
const lowestOf = ({ strings }) => Math.min(...strings.map(({ midi }) => midi));
const highestOf = ({ strings, frets }) => Math.max(...strings.map(({ midi }) => midi)) + frets;
const starts = new Map(); // What startOf() found before

/** How many half steps the keys that a song is written in and that a version starts in are apart. */
const apart = (song, version) => findKey(firstKey(song, version)).tonic - findKey(song.key).tonic;

// From here on ready is as from neckOf(), so that its strings sound as they do from the capo, and frets are counted from that

/** How far a version is from the song as it is written, in half steps, before it is transposed: in the octave that lies best there. */
function startOf(song, version, position, ready) {
  const key = `${song.id} ${version} ${position} ${ready.frets} ${ready.strings.map(({ midi }) => midi)}`;
  if (!starts.has(key)) {
    const up = apart(song, version);
    const midis = readSong(song).notes.map(({ midi }) => midi);
    const fits = (moved) => Math.min(...midis) + moved >= lowestOf(ready) && Math.max(...midis) + moved <= highestOf(ready);
    // As it is written, if there is nothing between them
    const all = song.low ? [up - 24, up - 12, up].filter(fits).slice(0, 1) : [up, up - 12, up + 12, up - 24].filter(fits);
    // Another tuning or a capo does not change how it sounds, if it can be played there at all
    const usual = ready.tuning === 'standard' && !ready.capo ? null : startOf(song, version, position, setUp(findInstrument('guitar'), 'standard', ready.material, 0, ready.frets + ready.capo));
    const places = usual !== null && fits(usual) ? [usual] : all.length ? all : [up]; // See layOut()
    const costs = places.map((moved) => ({ moved, cost: layOut(song, version, position, moved, {}, ready).cost + Math.abs(moved) * 0.05 }));
    starts.set(key, costs.reduce((a, b) => (b.cost < a.cost ? b : a)).moved);
  }
  return starts.get(key);
}

/** How far a song can be transposed, as { min, max } half steps. */
export function rangeOf(song, { version, position }, guitar) {
  const ready = neckOf(guitar);
  const start = startOf(song, version, position, ready);
  const midis = readSong(song).notes.map(({ midi }) => midi + start);
  return { min: Math.min(0, Math.max(-FURTHEST, lowestOf(ready) - Math.min(...midis))), max: Math.max(0, Math.min(FURTHEST, highestOf(ready) - Math.max(...midis))) };
}

/** The key that a song is in once it is transposed. */
export const keyAt = (song, { version, transpose }) => moveKey(firstKey(song, version), transpose);

function layOut(song, version, position, moved, shapes, ready, style) {
  const music = readSong(song);
  const key = moveKey(song.key, moved);
  // A few tunings do not reach low enough for every song. What is under them is then played an octave higher
  const raise = (midi) => midi + 12 * Math.max(0, Math.ceil((lowestOf(ready) - midi) / 12));
  const notes = music.notes.map((note) => ({ ...note, midi: raise(note.midi + moved) }));
  const chords = music.chords.map((chord) => ({ ...chord, name: inKey(movedName(chord.name, moved), key) }));
  const all = { ...music, notes, chords };
  return { key, music: all, ...(version === 'simple' ? placeMelody(all, position, ready) : pick(all, position, ready, version, song.signature, shapes, style)) };
}

/**
 * The tab of a song. position is the fret that the first finger is over, or 0 for open strings, transpose how many
 * half steps to play it higher, and shapes the ways chosen to play some chords, by their names, as from shapeKey(), and style one of STYLES.
 * guitar is from setUp(). With a capo it sounds the same, and its chords are called the same, but the frets are counted from that and
 * the shapes of the chords are others. Its columns also have word, the syllable that is sung there, and way, how
 * to play a chord that begins there. Its cells have level, how loud they are.
 */
export function arrange(song, { version, position, transpose, style, shapes = {} }, guitar) {
  const ready = neckOf(guitar);
  const moved = startOf(song, version, position, ready) + transpose;
  const { key, music, sounds, ways = new Map() } = layOut(song, version, position, moved, shapes, ready, style);
  const wayAt = ({ start, name }) => ways.get(start) ?? chosenWay(name, position, shapes, ready, style);
  return write(song, music, sounds, music.chords.map((chord) => ({ ...chord, way: wayAt(chord) })), key, ready, version);
}

/** The way chosen to play a chord, or else the nearest to the position. */
export const chosenWay = (name, position, shapes, ready, style) => (
  waysOf(name, ready, style).find((way) => shapeKey(way) === shapes[name]) ?? shapeAt(name, position, ready, style));

// ---------- The melody by itself ----------

/** How far a fret is from the hand. */
function reach(fret, position) {
  if (position === 0) return fret <= 3 ? fret * 0.1 : (fret - 3) * 1.5;
  if (fret === 0) return 2.5;
  const away = Math.max(position - fret, fret - position - 3, 0);
  return away <= 1 ? away * 0.6 : 2 + away * 1.5;
}

function placeMelody({ notes }, position, { strings, frets }) {
  let before = null;
  let cost = 0;
  const sounds = [];
  for (const { start, midi, held } of notes) {
    if (held) {
      sounds.push({ start, ...before, held });
      continue;
    }
    const options = strings.map((open, string) => ({ string, fret: midi - open.midi })).filter(({ fret }) => fret >= 0 && fret <= frets)
      .map((place) => ({ ...place, cost: reach(place.fret, position) + (before ? Math.abs(place.string - before.string) * 0.1 : 0) }));
    if (!options.length) return { cost: Infinity, sounds };
    const best = options.reduce((a, b) => (b.cost < a.cost ? b : a));
    cost += best.cost;
    before = { string: best.string, fret: best.fret, part: 'melody' };
    sounds.push({ start, ...before });
  }
  return { cost, sounds };
}

// ---------- The melody with its chords ----------

/** Whether a hand can hold these frets, by string, all at once. */
export function canHold(frets) {
  const pressed = frets.filter((fret) => fret > 0);
  if (!pressed.length) return true;
  const [low, high] = [Math.min(...pressed), Math.max(...pressed)];
  return high - low <= (low >= 5 ? 4 : 3) && findFingers(frets) !== null;
}

/**
 * How a note of the melody goes with a shape: { string, fret, inner, bass, cost }. inner are the strings between
 * the bass and the melody that can be held with it, and bass whether that can be. place is where the note
 * is already, if it only goes on.
 */
function fitNote(midi, way, bass, position, { strings, frets }, place = null) {
  const options = place ? [place] : strings.map((open, string) => ({ string, fret: midi - open.midi }))
    .filter(({ string, fret }) => string < bass && fret >= 0 && fret <= frets);
  let best = null;
  for (const { string, fret } of options) {
    const held = strings.map(() => null);
    held[string] = fret;
    const add = (other) => {
      held[other] = way.frets[other];
      if (canHold(held)) return true;
      held[other] = null;
      return false;
    };
    const withBass = string < bass && way.midis[bass] < midi && add(bass);
    const inner = [];
    if (withBass) {
      for (let other = string + 1; other < bass; other++) if (way.frets[other] !== null && way.midis[other] < midi && add(other)) inner.push(other);
    }
    const cost = (withBass ? [4, 1][inner.length] ?? 0 : 12) + (fret === way.frets[string] ? 0 : 0.3) + (position && fret === 0 ? 0.5 : 0) + (withBass ? 0 : reach(fret, position));
    if (!best || cost < best.cost) best = { string, fret, inner, bass: withBass, cost };
  }
  return best ?? { cost: 40 };
}

function pick({ notes, chords, bars }, position, ready, version, signature, shapes, style) {
  const full = version === 'hard';
  const bar = barBeats({ signature });
  const compound = isCompound(signature);
  const end = bars.at(-1).start + bars.at(-1).beats;
  // A shape is held from each chord to the next, or to the end of the bar
  const starts = [...new Set([...chords.map(({ start }) => start), ...bars.map(({ start }) => start).filter((start) => start >= chords[0].start)])].sort((a, b) => a - b);
  const spans = starts.map((start, i) => ({ start, end: starts[i + 1] ?? end, chord: chords.findLast((chord) => chord.start <= start).name }));

  // The best row of shapes for the whole song, each no further from the last than need be
  let rows = null;
  for (const span of spans) {
    const inside = notes.filter(({ start, held }) => !held && start >= span.start && start < span.end);
    const ways = waysOf(span.chord, ready, style);
    const chosen = ways.filter((way) => shapeKey(way) === shapes[span.chord]);
    const next = (chosen.length ? chosen : waysIn(span.chord, position, ready, style)).map((way) => {
      const bass = way.frets.findLastIndex((fret) => fret !== null);
      const away = position ? Math.abs(way.first - position) * (way.first ? 1.2 : 1.6) : way.first * 0.5;
      const own = away + (bass < 3 ? 2 : 0) + inside.reduce((sum, { midi }) => sum + fitNote(midi, way, bass, position, ready).cost, 0);
      const before = rows?.reduce((a, b) => (b.cost + step(b.way, way) < a.cost + step(a.way, way) ? b : a));
      return { way, bass, before, cost: own + (before ? before.cost + step(before.way, way) : 0) };
    });
    rows = next;
  }
  const last = rows.reduce((a, b) => (b.cost < a.cost ? b : a));
  const row = [];
  for (let at = last; at; at = at.before) row.unshift(at);

  const sounds = [];
  let place = null; // Of the note of the melody that sounds
  for (const { start, midi } of notes.filter((note) => note.start < spans[0].start)) { // Before the first chord
    place = placeMelody({ notes: [{ start, midi }] }, position, ready).sounds[0];
    if (!place) return { cost: Infinity, sounds };
    sounds.push(place);
  }
  spans.forEach((span, i) => {
    const { way, bass } = row[i];
    let turn = 0;
    let fit = null;
    for (let time = span.start; time < span.end; time += HALF) {
      const note = notes.find(({ start }) => start === time);
      if (note) {
        fit = fitNote(note.midi, way, bass, position, ready, note.held ? place : null);
        if (fit.string === undefined) fit = { ...placeMelody({ notes: [note] }, position, ready).sounds[0], inner: [], bass: false };
        place = { string: fit.string, fret: fit.fret };
        if (!note.held) sounds.push({ start: time, ...place, part: 'melody' });
      }
      fit ??= fitNote(notes.findLast(({ start }) => start < time).midi, way, bass, position, ready, place);
      const add = (string, part) => sounds.push({ start: time, string, fret: way.frets[string], part });
      const inBar = placeOf(time, bars, bar);
      const sung = note && !note.held;
      if (time === span.start) {
        if (fit.bass) add(bass, 'bass');
      } else if (full && bar !== 3 && inBar === bar / 2 && fit.bass) {
        // The bass goes to and fro
        add(fit.inner.includes(bass - 1) && fit.inner.length > 1 ? bass - 1 : bass, 'bass');
      } else if (!sung && fit.inner.length && (full || (compound ? inBar % 1.5 !== 0.5 : inBar % 1 === 0))) {
        // Up from the thickest, and back down
        const inner = [...fit.inner].reverse();
        const wave = [...inner, ...inner.slice(1, -1).reverse()];
        add(wave[turn++ % wave.length], 'inner');
      }
    }
  });
  return { cost: last.cost, sounds, ways: new Map(spans.map(({ start }, i) => [start, row[i].way])) };
}

/** How hard it is to go from one shape to the next. */
const step = (a, b) => (a.frets.every((fret, string) => fret === b.frets[string]) ? 0 : 0.8 + Math.abs(a.first - b.first) * 0.4);

const isCompound = (signature) => signature.endsWith('/8');

/** How far into its bar a time is. A first bar that is short leads into the next. */
function placeOf(time, bars, full) {
  const { start, beats } = bars.findLast((other) => other.start <= time);
  return time - start + (start === 0 ? full - beats : 0);
}

// ---------- Writing it down ----------

function write(song, { notes, bars }, sounds, chords, key, ready, version) {
  const columns = [];
  const begins = [];
  const names = [];
  const full = barBeats(song);
  const inside = bars.map(({ start, beats }) => [...sounds, ...chords, ...notes].filter((sound) => sound.start >= start && sound.start < start + beats));
  // A bar has as few columns as it needs
  const each = bars.map(({ start, beats }, i) => (beats % 1 || version === 'hard' || isCompound(song.signature) || inside[i].some((sound) => (sound.start - start) % 1) ? HALF : 1));
  // Those at either end that are short go by the ones beside them, or begin or end with a rest if they are not short enough
  const [first, last] = [0, bars.length - 1];
  const waits = bars[first].beats >= full / 2 ? full - bars[first].beats : 0;
  const rests = waits ? full - bars[last].beats : 0;
  if (bars[first].beats < full && !waits) each[first] = each[first + 1] = Math.min(each[first], each[first + 1]);
  if (bars[last].beats < full && !rests) each[last] = each[last - 1] = Math.min(each[last], each[last - 1]);
  const rest = () => ({ cells: ready.strings.map(() => null), above: [], word: '' });
  bars.forEach(({ start, beats, line }, i) => {
    if (line !== bars[i - 1]?.line) begins.push(columns.length);
    if (i === first) for (let time = 0; time < waits; time += each[i]) columns.push(rest());
    for (let time = start; time < start + beats; time += each[i]) {
      const now = sounds.filter((sound) => sound.start === time);
      const cells = ready.strings.map((_, string) => {
        const sound = now.find((other) => other.string === string);
        return sound ? { ...newNote(sound.fret), level: LEVELS[sound.part] } : null;
      });
      const next = sounds.find((sound) => sound.start > time && sound.part === 'melody');
      if (next?.held && now.length) cells[next.string].marks = ['_'];
      const chord = chords.find((other) => other.start === time);
      if (chord) names.push([columns.length, chord]);
      const above = version === 'simple' ? [] : FINGERS.filter((finger) => now.some(({ string }) => fingerOf(string) === finger));
      columns.push({ cells, above, word: notes.find((note) => note.start === time)?.word ?? '' });
    }
    if (i === last) for (let time = 0; time < rests; time += each[i]) columns.push(rest());
    columns.push({ bar: '|' });
  });
  const tab = { ...newTab('guitar', ready.tuning), key, signature: song.signature, bpm: song.bpm, capo: ready.capo, frets: ready.frets + ready.capo, columns, starts: begins };
  return names.reduce((all, [column, { name, way }]) => {
    const named = withChord(all, column, name);
    return { ...named, columns: named.columns.with(column, { ...named.columns[column], way }) };
  }, tab);
}

/** The names of the chords in a tab, each once, in the order they come. */
export const chordsOf = ({ columns }) => [...new Set(columns.flatMap(({ chord }) => chord ?? []))];

/** The notes that only go on from the one before, as they are tied to it. */
export function tiedNotes({ columns }) {
  const tied = new Set();
  const last = [];
  for (const { cells } of columns) {
    cells?.forEach((cell, string) => {
      if (!cell) return;
      if (last[string]?.marks.includes('_') && last[string].fret === cell.fret) tied.add(cell);
      last[string] = cell;
    });
  }
  return tied;
}
