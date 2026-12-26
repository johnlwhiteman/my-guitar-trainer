// The song book: songs that are in the public domain, as a melody with chords and words.

import { signsOf } from './key.js';
import { SONG_DATA } from './song-data.js';
import { genreOf } from './song-genres.js';

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LOWEST = 48; // The C that is written without a mark, as it sounds on a guitar
const MODES = { mix: 5, dor: 10 }; // What the major key with the same signs is, in half steps over the tonic
const MAJORS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** A name without its accents and marks, for its id and to search for it. */
export const plain = (name) => name.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** The key of a song as { key, signs }: 'A dor' is written in the key of 'Am', with the signs of G. */
function readKey(text) {
  const [tonic, mode] = text.split(' ');
  if (!mode) return { key: text, signs: text };
  return { key: tonic + (mode === 'dor' ? 'm' : ''), signs: MAJORS[(MAJORS.indexOf(tonic) + MODES[mode]) % 12] };
}

function withId(song) {
  const id = song.id ?? plain(song.name).replaceAll(' ', '-');
  return { verses: [], ...song, id, genre: genreOf(id) };
}

export const SONGS = SONG_DATA.map((song) => ({
  ...withId(song), ...readKey(song.key), lines: song.music.trim().split('\n').filter((line) => !line.startsWith('w:')).length,
})).sort((a, b) => plain(a.name).localeCompare(plain(b.name)));

export const findSong = (id) => SONGS.find((song) => song.id === id) ?? null;

/** Songs that have some words in their names, in their genres, or in the names of whoever wrote them. */
export function searchSongs(text) {
  const words = plain(text).split(' ');
  return SONGS.filter(({ name, by, genre }) => words.every((word) => ` ${plain(`${name} ${by} ${genre}`)}`.includes(` ${word}`) || plain(name).includes(word)));
}

const NOTE = /(?:"([^"]+)")?([_^=]?)([A-Ga-g])([,']*)(\d*)(\/?)(\d*)(-?)\s*/y;
const SIGNS = { '^': 1, _: -1, '=': 0 };
const read = new WeakMap(); // What readSong() made of each

/**
 * What is in a song, with times in beats from its start: { notes, chords, bars }. notes are { start, beats, midi,
 * word, held }, held for one that only goes on from the last. chords are { start, name }, and bars { start,
 * beats, line }.
 */
export function readSong(song) {
  if (!read.has(song)) read.set(song, readMusic(song));
  return read.get(song);
}

function readMusic({ name: title, music, signs, each }) {
  const [notes, chords, bars] = [[], [], []];
  const inKey = new Map(signsOf(signs).map(({ letter, sign }) => [letter, sign === 'sharp' ? 1 : -1]));
  let start = 0;
  let tied = false;
  let line = -1;
  let written = []; // The notes of each bar in the last line
  const wrong = (what) => new Error(`${title}: ${what}`);
  for (const text of music.trim().split('\n')) {
    if (text.startsWith('w:')) {
      text.slice(2).split('|').forEach((words, i) => {
        const free = (written[i] ?? []).filter(({ held }) => !held);
        const said = words.trim().split(/\s+/).filter(Boolean);
        if (said.length !== free.length) throw wrong(`Not a word for each note: ${words}`);
        said.forEach((word, k) => { free[k].word = word === '_' ? '' : word.replaceAll('~', ' '); });
      });
      continue;
    }
    line += 1;
    written = text.split('|').map((bar) => {
      const from = start;
      const marked = new Map(); // Signs last until the end of the bar
      const inside = [];
      const all = bar.trim();
      for (NOTE.lastIndex = 0; NOTE.lastIndex < all.length;) {
        const [, chord, sign, name, octaves, times, slash, parts, tie] = NOTE.exec(all) ?? [];
        if (!name) throw wrong(`Not a note: ${bar}`);
        if (chord) chords.push({ start, name: chord.replace('#', '♯').replace(/^([A-G])b/, '$1♭') });
        const letter = name.toUpperCase();
        const height = letter + (name === letter ? '' : "'") + octaves;
        if (sign) marked.set(height, SIGNS[sign]);
        const midi = LOWEST + STEPS[letter] + (name === letter ? 0 : 12) + [...octaves].reduce((sum, mark) => sum + (mark === ',' ? -12 : 12), 0)
          + (marked.get(height) ?? inKey.get(letter) ?? 0);
        const beats = (each * Number(times || 1)) / (slash ? Number(parts || 2) : 1);
        const note = { start, beats, midi, word: '', held: tied };
        tied = tie === '-';
        notes.push(note);
        inside.push(note);
        start += beats;
      }
      bars.push({ start: from, beats: start - from, line });
      return inside;
    });
  }
  return { notes, chords, bars };
}
