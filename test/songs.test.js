import test from 'node:test';
import assert from 'node:assert/strict';
import { VERSIONS, arrange, canHold, chordsOf, firstKey, keyAt, keysOf, rangeOf, shapeAt, shapeKey, tiedNotes, waysOf } from '../src/arrange.js';
import { firstShape } from '../src/chord-ways.js';
import { findChords } from '../src/chords.js';
import { findInstrument, setUp } from '../src/instruments.js';
import { findKey } from '../src/key.js';
import { Own } from '../src/own.js';
import { score } from '../src/score.js';
import { GENRE_NAMES } from '../src/song-genres.js';
import { SONGS, findSong, readSong, searchSongs } from '../src/songs.js';
import { strokesOf, strummedSteps } from '../src/strumming.js';
import { fromText, pitchOf, toText } from '../src/tab.js';
import { tabSteps } from '../src/tab-steps.js';
import { barBeats, bars, columnBeats } from '../src/tab-time.js';
import { wordDocument } from '../src/word.js';

const guitar = setUp(findInstrument('guitar'), 'standard');
const simple = (id) => arrange(findSong(id), { version: 'simple', position: 0, transpose: 0 }, guitar);
const sum = (list) => list.reduce((a, b) => a + b, 0);
/** Every song in every version as it is, and a few as far up and down as they go, at a few places on the neck. */
function* everything(positions) {
  const moved = ['amazing-grace', 'ode-to-joy', 'twinkle', 'greensleeves', 'pop-goes-the-weasel'];
  for (const song of SONGS) {
    for (const { id: version } of VERSIONS) {
      for (const position of positions) {
        const { min, max } = moved.includes(song.id) ? rangeOf(song, { version, position }, guitar) : { min: 0, max: 0 };
        for (let transpose = min; transpose <= max; transpose++) yield { song, version, transpose, position, tab: arrange(song, { version, position, transpose }, guitar) };
      }
    }
  }
}

test('every song adds up, in bars and in length', () => {
  for (const song of SONGS) {
    const { bars: written } = readSong(song);
    const full = barBeats(song);
    const said = sum(written.map(({ beats }) => beats));
    assert.equal(said % full, 0, song.id); // A pick-up is made up for by the last bar
    const early = written[0].beats;
    const total = said + (early < full && early >= full / 2 ? full : 0); // Or both are filled up with rests
    for (const { beats } of written.slice(1, -1)) assert.equal(beats, full, song.id);
    for (const { id: version } of VERSIONS) {
      const tab = arrange(song, { version, position: 0, transpose: 0 }, guitar);
      const lengths = columnBeats(tab);
      assert.equal(sum(lengths), total, `${song.id} ${version}`);
      for (const { columns } of bars(tab).slice(1, -1)) assert.equal(sum(columns.map((i) => lengths[i])), full);
      assert.equal(tab.starts.length, song.lines);
    }
  }
});

test('the simple version is the melody as it is written', () => {
  for (const song of SONGS) {
    const { notes } = readSong(song);
    const shown = score(simple(song.id)).events.filter((event) => event.notes.length).map(({ value, dotted }) => value * (dotted ? 1.5 : 1));
    // The last note is held to the end of its bar
    assert.deepEqual(shown.slice(0, -1), notes.slice(0, -1).map(({ beats }) => beats), song.id);
    assert.ok(shown.at(-1) >= notes.at(-1).beats, song.id);
    const heard = tabSteps(simple(song.id), null).flatMap((step) => step.notes.map(({ midi }) => midi));
    const written = notes.filter(({ held }) => !held).map(({ midi }) => midi);
    assert.deepEqual(heard, written.map((midi) => midi + heard[0] - written[0]), song.id);
  }
  assert.equal(tiedNotes(simple('amazing-grace')).size, 2);
});

test('the melodies are what they should be', () => {
  // As steps from the first note of the scale
  const melody = (id, tonic) => readSong(findSong(id)).notes.map(({ midi }) => midi - tonic);
  assert.deepEqual(melody('twinkle', 48).slice(0, 14), [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0]);
  assert.deepEqual(melody('ode-to-joy', 55).slice(0, 15), [4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 4, 2, 2]);
  assert.deepEqual(melody('amazing-grace', 55).slice(0, 9), [-5, 0, 4, 0, 4, 2, 0, -3, -5]);
});

test('every version keeps the melody, on top, and goes up and down with the transposing', () => {
  const starts = new Map(); // How far each is from the song as it is written, before it is transposed
  for (const { song, version, transpose, position, tab } of everything([0, 5, 12])) {
    const at = `${song.id} ${version} ${transpose} ${position}`;
    const { notes } = readSong(song);
    const lengths = columnBeats(tab);
    const highest = new Map();
    const early = readSong(song).bars[0].beats;
    let time = early >= barBeats(song) / 2 ? early - barBeats(song) : 0; // After any rests
    tab.columns.forEach(({ cells }, i) => {
      if (!cells) return;
      const midis = cells.flatMap((cell, string) => (cell ? [pitchOf(tab, cell, string)] : []));
      if (midis.length) highest.set(time, Math.max(...midis));
      time += lengths[i];
    });
    const moved = notes.filter(({ held }) => !held).map(({ start, midi }) => highest.get(start) - midi - transpose);
    assert.equal(new Set(moved.map((up) => up.toFixed(3))).size, 1, at);
    const place = `${song.id} ${version} ${position}`;
    if (!starts.has(place)) starts.set(place, moved[0]);
    assert.equal(moved[0], starts.get(place), at);
    assert.equal(tab.key, keyAt(song, { version, transpose }));
  }
});

test('a hand can hold what is played together, and all of it is near to where it should be', () => {
  for (const { song, version, transpose, position, tab } of everything([0, 3, 7])) {
    const at = `${song.id} ${version} ${transpose} ${position}`;
    const frets = [];
    for (const { cells } of tab.columns) {
      if (!cells) continue;
      assert.ok(canHold(cells.map((cell) => cell?.fret ?? null)), at);
      frets.push(...cells.flatMap((cell) => (cell?.fret ? [cell.fret] : [])));
    }
    const middle = frets.sort((a, b) => a - b)[Math.floor(frets.length / 2)];
    if (transpose === 0 && !song.low && song.id !== 'spanish-romance') assert.ok(Math.abs(middle - (position + 2)) <= 4, // Not every key has open strings to use, and Spanish Romance is played along the thinnest string
       `${at}: ${middle}`);
    for (const name of chordsOf(tab)) assert.ok(findChords(name).length && shapeAt(name, position, guitar), name);
  }
});

test('a harder version has more to play', () => {
  for (const song of SONGS) {
    const count = (version) => sum(arrange(song, { version, position: 0, transpose: 0 }, guitar).columns.map(({ cells }) => cells?.filter(Boolean).length ?? 0));
    assert.ok(count('simple') < count('intermediate') && count('intermediate') < count('hard'), song.id);
  }
});

test('chords are called what they are in the key', () => {
  const { columns } = arrange(findSong('amazing-grace'), { version: 'simple', position: 0, transpose: 1 }, guitar);
  assert.deepEqual(chordsOf({ columns }), ['A♭', 'D♭', 'E♭', 'E♭7', 'Fm']);
});

test('every note has its word', () => {
  const words = simple('amazing-grace').columns.flatMap(({ word }) => word || []);
  assert.equal(words.slice(0, 9).join(' '), 'A- ma- zing grace! how sweet the sound That');
});

test('strums go with the chords, and leave the length and the melody as they are', () => {
  for (const { id } of SONGS) {
    const tab = simple(id);
    const steps = strummedSteps(tab, null, (chord) => shapeAt(chord, 0, guitar));
    const plain = tabSteps(tab, null);
    assert.ok(Math.abs(sum(steps.map(({ beats }) => beats)) - sum(plain.map(({ beats }) => beats))) < 1e-9);
    const melody = (list) => list.flatMap(({ notes }) => notes.filter(({ string }) => typeof string === 'number'));
    assert.deepEqual(melody(steps), melody(plain));
  }
  const strokes = strokesOf(simple('twinkle'));
  assert.deepEqual([0, 1, 2, 3].map((column) => strokes.get(column)?.map(({ at, sign }) => `${sign}${at}`).join() ?? ''), ['D0', 'D0,U0.5', 'U0.5', 'D0,U0.5']);
  assert.ok(!strokesOf(simple('amazing-grace')).has(0)); // There is no chord yet
});

test('a song of the user\'s own is kept beside the others', async () => {
  let kept;
  const own = new Own({ tunings: [], chords: [], songs: [{ name: 'Bad' }, 3] }, async (all) => { kept = all; });
  const mine = { name: 'Mine', song: 'twinkle', version: 'hard', position: 5, key: 'G', text: toText(simple('twinkle')) };
  await own.saveSong(mine);
  await own.saveSong({ ...mine, name: 'Yours' }, 'mine');
  assert.deepEqual(kept.songs.map(({ name }) => name), ['Yours']);
  assert.ok(own.hasSong('yours') && Array.isArray(kept.chords));
  assert.equal(toText(fromText(new Own(kept, null).songs[0].text)), mine.text);
  await own.removeSong('Yours');
  assert.equal(own.songs.length, 0);
});

test('a Word file is a zip file with everything that it needs', () => {
  const bytes = wordDocument([{ lines: ['A & B'], heading: true }, { image: new Uint8Array([1, 2, 3]), wide: 10, high: 5 }], 'A4');
  const text = new TextDecoder('latin1').decode(bytes);
  assert.equal(text.slice(0, 4), 'PK\x03\x04');
  for (const part of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/media/image1.png', 'A &amp; B', 'w:w="11906"', 'r:embed="image1"']) assert.ok(text.includes(part), part);
});

test('a way chosen to play a chord is the one that is used', () => {
  const song = findSong('ode-to-joy');
  const [, second] = waysOf('C', guitar);
  const { columns } = arrange(song, { version: 'hard', position: 0, transpose: 0, shapes: { C: shapeKey(second) } }, guitar);
  const used = columns.filter(({ chord }) => chord === 'C').map(({ way }) => shapeKey(way));
  assert.ok(used.length && used.every((shape) => shape === shapeKey(second)));
});

test('every version starts in a key that the song can be in, and has chords that there are', () => {
  for (const song of SONGS) {
    const keys = keysOf(song).map(({ id }) => id);
    for (const { id } of VERSIONS) assert.ok(keys.includes(firstKey(song, id)), song.id);
    for (const { name } of readSong(song).chords) assert.equal(findChords(name)[0]?.name, name, song.id);
  }
  assert.ok(keysOf(findSong('greensleeves')).every(({ minor }) => minor) && !findKey(firstKey(findSong('ode-to-joy'), 'hard')).minor);
});

test('songs are found by words in their names, or whoever wrote them, without accents and marks', () => {
  const found = (text) => searchSongs(text).map(({ id }) => id);
  assert.deepEqual(found('frere'), ['frere-jacques']);
  assert.deepEqual(found('shell be'), ['shell-be-comin-round-the-mountain']);
  assert.deepEqual(found('Stephen Foster'), ['beautiful-dreamer', 'camptown-races', 'oh-susanna']);
  assert.deepEqual(found('nothing like it'), []);
  assert.equal(new Set(SONGS.map(({ id }) => id)).size, SONGS.length);
});

test('every song has a genre that there is, and is found by it', () => {
  for (const { id, genre } of SONGS) assert.ok(GENRE_NAMES.includes(genre), id);
  for (const name of GENRE_NAMES) assert.ok(SONGS.some(({ genre }) => genre === name), name);
  assert.deepEqual(searchSongs('flamenco').map(({ id }) => id), ['los-cuatro-muleros', 'malaguena']);
});

test('reggae is strummed on the off-beat, and cut short', () => {
  const tab = simple('linstead-market');
  const signs = [...strokesOf(tab, 'reggae').values()].flat();
  assert.ok(signs.length > 0 && signs.length < [...strokesOf(tab).values()].flat().length && signs.every(({ sign }) => sign === 'D'));
  const strums = strummedSteps(tab, null, (chord) => shapeAt(chord, 0, guitar), 'reggae').flatMap(({ notes }) => notes.filter(({ string }) => typeof string !== 'number'));
  assert.ok(strums.length && strums.every(({ length }) => length <= 0.5));
});

test('the first way to play a chord is the user\'s own, if there is one for the tuning', () => {
  const saved = { name: 'C', tonic: 0, frets: [3, 1, 0, 2, 3, null], fingers: [4, 1, 0, 2, 3, null], tuning: { name: 'Standard', notes: guitar.tunings.find(({ id }) => id === guitar.tuning).notes } };
  const none = { chords: () => [] };
  assert.deepEqual(firstShape('C', guitar, { chords: () => [saved] }).way.frets, saved.frets);
  assert.deepEqual(firstShape('C', guitar, none).way.frets, [0, 1, 0, 2, 3, null]);
  assert.equal(firstShape('C', setUp(findInstrument('guitar'), 'standard', undefined, 2), none).chord.tonic, 2);
  assert.equal(firstShape('what', guitar, none), null);
});

test('under the melody, a chord is strummed once, softly, where it changes', () => {
  const tab = simple('amazing-grace');
  const isStrummed = ({ string }) => typeof string !== 'number';
  const steps = strummedSteps(tab, null, (chord) => shapeAt(chord, 0, guitar), undefined, true);
  const changes = tab.columns.flatMap(({ chord }) => chord ?? []).filter((chord, i, all) => chord !== all[i - 1]);
  const struck = steps.filter(({ notes }) => notes.some(isStrummed));
  assert.equal(struck.length, changes.length);
  assert.ok(struck.every(({ stroke }) => stroke === 'D'));
  for (const { notes } of struck) assert.ok(sum(notes.filter(isStrummed).map(({ level }) => level ** 2)) < 1);
  // A part that begins within a chord begins with it
  const at = tab.columns.findIndex(({ chord }) => chord) + 1;
  assert.equal(strummedSteps(tab, { from: at, to: tab.columns.length - 1 }, (chord) => shapeAt(chord, 0, guitar), undefined, true)[0].stroke, 'D');
});

test('sounds the same in another tuning, with other frets', () => {
  const song = findSong('amazing-grace');
  const dropped = setUp(findInstrument('guitar'), 'dadgad');
  for (const version of ['simple', 'intermediate', 'hard']) {
    const [usual, other] = [guitar, dropped].map((ready) => {
      const tab = arrange(song, { version, position: 0, transpose: 0 }, ready);
      return { tab, melody: tab.columns.flatMap(({ cells }) => (cells ?? []).flatMap((cell, string) => (cell?.level === 1 ? [ready.strings[string].midi + cell.fret] : []))) };
    });
    assert.equal(other.tab.tuning, 'dadgad');
    assert.deepEqual(other.melody, usual.melody);
    assert.notDeepEqual(other.tab.columns.map(({ cells }) => cells), usual.tab.columns.map(({ cells }) => cells));
  }
});

test('a capo leaves a song in its key, and changes the frets and the shapes of the chords', () => {
  const heard = (tab) => tab.columns.map(({ cells }) => Math.max(-1, ...(cells ?? []).flatMap((cell, string) => (cell ? [pitchOf(tab, cell, string)] : []))));
  for (const song of SONGS) {
    for (const { id: version } of VERSIONS) {
      const open = arrange(song, { version, position: 0, transpose: 0 }, guitar);
      for (const capo of [2, 5, 12]) {
        const tab = arrange(song, { version, position: 0, transpose: 0 }, setUp(findInstrument('guitar'), 'standard', undefined, capo));
        assert.equal(tab.key, open.key);
        assert.equal(tab.capo, capo);
        for (const { cells } of tab.columns) for (const cell of cells ?? []) assert.ok(!cell || (cell.fret >= 0 && cell.fret + capo <= tab.frets), `${song.id} ${version} ${capo}`);
        if (version === 'simple' && capo < 12) assert.ok(heard(tab).every((midi, i) => midi < 0 || (midi - heard(open)[i]) % 12 === 0), `${song.id} ${capo}`);
        for (const { way } of tab.columns) if (way) for (const [string, fret] of way.frets.entries()) assert.ok(fret === null || way.midis[string] === guitar.strings[string].midi + capo + fret);
      }
    }
  }
  const tab = arrange(findSong('amazing-grace'), { version: 'intermediate', position: 0, transpose: 0 }, setUp(findInstrument('guitar'), 'standard', undefined, 5));
  assert.deepEqual([tab.key, chordsOf(tab)[0]], ['C', 'G']); // Which sounds as C there
});
