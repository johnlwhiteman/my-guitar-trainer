// What the user has made: tunings and chords, each with a name of its own for its instrument, songs, scales and chord progressions.

import { INSTRUMENTS, OWN_NAME, listOwnTunings } from './instruments.js';

export const SONG_NAME = 80;
export const SCALE_NAME = 40;
export const CHORD_NAME = 20; // Letters. As many as fit over a tab

const alike = (a, b) => a.name.toLowerCase() === b.name.toLowerCase() && a.instrument === b.instrument;
const isCalled = (one, name) => one.name.toLowerCase() === name.toLowerCase();
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
/** A name on one line, without the sign that goes between the names of chords in a tab. */
export const cleanName = (name, most) => String(name ?? '').replace(/[|\s]+/g, ' ').trim().slice(0, most).trim();

export class Own {
  #tunings;
  #chords;
  #songs;
  #added;
  #scales;
  #progressions;
  #write;

  /** saved is { tunings, chords, songs, added, scales, progressions } as it was written, or damaged. write() gets the same, and keeps it, and may fail. */
  constructor(saved, write) {
    this.#write = write;
    this.#tunings = readList(saved?.tunings, readTuning);
    this.#chords = readList(saved?.chords, readChord);
    this.#songs = readList(saved?.songs, readSaved);
    this.#added = readList(saved?.added, readAdded);
    this.#scales = readList(saved?.scales, readScale);
    this.#progressions = readList(saved?.progressions, readProgression);
    listOwnTunings(this.#tunings);
  }

  /** The chords made for an instrument, by name. */
  chords(instrument) {
    return this.#chords.filter((chord) => chord.instrument === instrument).sort(byName);
  }

  hasTuning = (tuning) => this.#tunings.some((other) => alike(other, tuning));
  hasChord = (chord) => this.#chords.some((other) => alike(other, chord));

  /** Saves a tuning, { instrument, name, notes, strings }, in place of any that has the name already. */
  saveTuning = (tuning) => this.#change({ tunings: [...this.#tunings.filter((t) => !alike(t, tuning)), tuning] });
  removeTuning = (tuning) => this.#change({ tunings: this.#tunings.filter((t) => !alike(t, tuning)) });

  /** Saves a chord: { instrument, name, tuning: { name, notes }, frets, fingers, tonic }, for no capo. */
  saveChord = (chord) => this.#change({ chords: [...this.#chords.filter((c) => !alike(c, chord)), chord] });
  removeChord = (chord) => this.#change({ chords: this.#chords.filter((c) => !alike(c, chord)) });

  renameTuning = (from, to) => this.#change({ tunings: [...this.#tunings.filter((t) => !alike(t, from) && !alike(t, to)), to] });
  renameChord = (from, to) => this.#change({ chords: [...this.#chords.filter((c) => !alike(c, from) && !alike(c, to)), to] });

  /** The songs that the user has changed, by name. */
  get songs() {
    return [...this.#songs].sort(byName);
  }

  hasSong = (name) => this.#songs.some((song) => song.name.toLowerCase() === name.toLowerCase());

  /** Saves a song, { name, song, version, position, transpose, tuning, capo, style, shapes, key, text }, in place of any other that has its name or is called old. */
  saveSong = (song, old = song.name) => this.#change({
    songs: [...this.#songs.filter(({ name }) => ![song.name, old].some((other) => other.toLowerCase() === name.toLowerCase())), song],
  });
  removeSong = (name) => this.#change({ songs: this.#songs.filter((song) => song.name !== name) });

  /** The songs that the user has added, as { name, by, genre, lyrics, tabs }, tabs being the text of each version that there is. */
  get added() {
    return [...this.#added].sort(byName);
  }

  hasAdded = (name) => this.#added.some((song) => song.name.toLowerCase() === name.toLowerCase());

  /** Saves one of those, in place of any other that has its name or is called old. */
  saveAdded = (song, old = song.name) => this.#change({
    added: [...this.#added.filter(({ name }) => ![song.name, old].some((other) => other.toLowerCase() === name.toLowerCase())), song],
  });
  removeAdded = (name) => this.#change({ added: this.#added.filter((song) => song.name !== name) });

  /** The scales, as { name, steps, tab, root }, steps being half steps over the root and tab how it is written out from there, if that was changed, and the chord progressions, as { name, chords }, in numerals. */
  get scales() {
    return [...this.#scales].sort(byName);
  }

  get progressions() {
    return [...this.#progressions].sort(byName);
  }

  hasScale = (name) => this.#scales.some((scale) => isCalled(scale, name));
  hasProgression = (name) => this.#progressions.some((progression) => isCalled(progression, name));

  /** Saves one of those, in place of any other that has its name or is called old. */
  saveScale = (scale, old = scale.name) => this.#change({ scales: [...this.#scales.filter((other) => !isCalled(other, scale.name) && !isCalled(other, old)), scale] });
  saveProgression = (made, old = made.name) => this.#change({ progressions: [...this.#progressions.filter((other) => !isCalled(other, made.name) && !isCalled(other, old)), made] });
  removeScale = (name) => this.#change({ scales: this.#scales.filter((scale) => !isCalled(scale, name)) });
  removeProgression = (name) => this.#change({ progressions: this.#progressions.filter((progression) => !isCalled(progression, name)) });

  async #change(changes) {
    const all = { tunings: this.#tunings, chords: this.#chords, songs: this.#songs, added: this.#added, scales: this.#scales, progressions: this.#progressions, ...changes };
    await this.#write(all);
    this.#tunings = all.tunings;
    this.#chords = all.chords;
    this.#songs = all.songs;
    this.#added = all.added;
    this.#scales = all.scales;
    this.#progressions = all.progressions;
    if (changes.tunings) listOwnTunings(all.tunings);
  }
}

const readList = (list, read) => (Array.isArray(list) ? list.flatMap((item) => read(item) ?? []) : []);
const heightOf = (id) => INSTRUMENTS.find((instrument) => instrument.id === id)?.count;

function readTuning({ instrument, name, notes, strings } = {}) {
  const count = heightOf(instrument);
  const known = cleanName(name, OWN_NAME);
  if (!count || !known || typeof notes !== 'string') return null;
  const read = Array.from({ length: count }, (_, i) => {
    const { inches, wound } = strings?.[i] ?? {};
    return inches > 0 && inches < 0.2 ? { inches, wound: wound === true } : null;
  });
  return { instrument, name: known, notes, strings: read };
}

function readChord({ instrument, name, tuning, frets, fingers, tonic } = {}) {
  const count = heightOf(instrument);
  const known = cleanName(name, CHORD_NAME);
  const isList = (list, most) => Array.isArray(list) && list.length === count
    && list.every((n) => n === null || (Number.isInteger(n) && n >= 0 && n <= most));
  if (!count || !known || !isList(frets, 24) || !isList(fingers, 4) || !frets.some((fret) => fret !== null)) return null;
  if (typeof tuning?.name !== 'string' || typeof tuning.notes !== 'string' || !Number.isInteger(tonic)) return null;
  return { instrument, name: known, tuning: { name: tuning.name, notes: tuning.notes }, frets, fingers, tonic: ((tonic % 12) + 12) % 12 };
}

function readScale({ name, steps, tab, root } = {}) {
  const known = cleanName(name, SCALE_NAME);
  const read = Array.isArray(steps) ? [...new Set(steps)].filter((step) => Number.isInteger(step) && step >= 0 && step < 12).sort((a, b) => a - b) : [];
  return known && read.length > 1 && read[0] === 0 ? { name: known, steps: read, ...(typeof tab === 'string' && Number.isInteger(root) ? { tab, root } : {}) } : null;
}

function readProgression({ name, chords } = {}) {
  const known = cleanName(name, SCALE_NAME);
  return known && typeof chords === 'string' && chords.trim() ? { name: known, chords: chords.trim() } : null;
}

/** song is what it was made from, by its id in songs.js, and text the tab as it is now. */
function readSaved({ name, song, version, position, transpose, tuning, capo, style, shapes, key, text } = {}) {
  const known = cleanName(name, SONG_NAME);
  if (!known || [song, version, key, text].some((part) => typeof part !== 'string') || !Number.isInteger(position)) return null;
  return {
    name: known, song, version, position, key, text,
    tuning: typeof tuning === 'string' ? tuning : 'standard',
    capo: Number.isInteger(capo) && capo >= 0 && capo <= 12 ? capo : 0,
    style: typeof style === 'string' ? style : 'usual',
    ...(Number.isInteger(transpose) ? { transpose } : {}), // Those that were saved first have only the key
    shapes: Object.fromEntries(Object.entries(shapes ?? {}).filter(([, shape]) => typeof shape === 'string')),
  };
}

function readAdded({ name, by, genre, lyrics, tabs } = {}) {
  const known = cleanName(name, SONG_NAME);
  const read = Object.fromEntries(Object.entries(tabs ?? {}).filter(([, text]) => typeof text === 'string'));
  if (!known || !Object.keys(read).length) return null;
  return { name: known, by: cleanName(by, SONG_NAME), genre: cleanName(genre, SONG_NAME) || 'Other', lyrics: typeof lyrics === 'string' ? lyrics : '', tabs: read };
}
