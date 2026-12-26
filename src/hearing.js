// Works out which notes were played, and when, from what the note model finds in a recording.

import { midiToFrequency } from './notes.js';
import { judge } from './note-judge.js';
import { FRAMES, HOP, KEYS, LOWEST, RATE, SAMPLES } from './note-model.js';

export const FRAME = HOP / RATE; // Seconds
const EDGE = 15; // Frames at each end of a window that the model is less sure of, as it cannot hear what is beyond
const STRUCK = 0.3; // How likely a note must be to have been struck
const SOUNDING = 0.3; // How likely it must be to go on
const GAP = 4; // Frames a note may seem to be gone for
const SHORTEST = 5; // Frames
const LATE = 0;
const TOGETHER = 0.07; // Seconds between two strings struck at once...
const ROLLED = 0.1; // ...and between those of a slow strum, once there are three
const WINDOW = 0.1; // Seconds that loudness is judged over
const QUIET = 0.004; // The least loudness of a note
const MEMORY = 1.5; // Seconds around a note to compare it with
const OVERTONES = [12, 19, 24, 28, 31, 34, 36]; // In semitones
const PARTIALS = [1, 2, 3, 4, 5, 6];
const STEADY = 12; // Frames
const TWICE = 0.12; // Seconds
const STRUM = 0.16; // Seconds a whole strum may take

/** What the model finds over a recording of any length, a window at a time. */
export class Findings {
  #sounding = [];
  #struck = [];

  /** How many frames are known. */
  get frames() {
    return this.#sounding.length;
  }

  /** The sample that the next window to listen to begins at, of so many there are. There is silence before the start. */
  next(samples) {
    const known = (this.frames - EDGE) * HOP;
    // While playing goes on, a window ends with what was heard last
    return Math.min(known, Math.ceil((samples - SAMPLES) / HOP) * HOP);
  }

  /** Takes what the model made of a window from a sample on, of so many there are. last is whether no more will come. */
  add({ sounding, struck }, from, samples, last) {
    const first = this.frames - from / HOP;
    const end = Math.min(FRAMES, Math.floor((samples - from) / HOP)) - (last ? 0 : EDGE);
    for (let frame = first; frame < end; frame++) {
      this.#sounding.push(sounding.slice(frame * KEYS, (frame + 1) * KEYS));
      this.#struck.push(struck.slice(frame * KEYS, (frame + 1) * KEYS));
    }
  }

  /** The notes from low to high, in order: { midi, time, length, strength }, times being in seconds. */
  notes(low, high) {
    const notes = [];
    for (let midi = Math.max(low, LOWEST); midi <= Math.min(high, LOWEST + KEYS - 1); midi++) {
      const key = midi - LOWEST;
      const struck = (frame) => this.#struck[frame]?.[key] ?? 0;
      const starts = [];
      for (let frame = 0; frame < this.frames; frame++) {
        const value = struck(frame);
        if (value < STRUCK || value < struck(frame - 1) || value <= struck(frame + 1)) continue;
        if (starts.length && frame - starts.at(-1) < SHORTEST) {
          if (value > struck(starts.at(-1))) starts[starts.length - 1] = frame;
        } else starts.push(frame);
      }
      starts.forEach((start, i) => {
        const limit = starts[i + 1] ?? this.frames;
        let end = start;
        for (let frame = start; frame < limit && frame - end <= GAP; frame++) if (this.#sounding[frame][key] >= SOUNDING) end = frame;
        if (end - start + 1 < SHORTEST && start + SHORTEST < this.frames) return;
        notes.push({ midi, time: Math.max(0, start - LATE) * FRAME, length: (end - start + 1) * FRAME, strength: struck(start), steady: mean(start, key, this.#sounding) });
      });
    }
    return notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  }
}

const mean = (start, key, sounding) => {
  const rows = sounding.slice(start, start + STEADY);
  return rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
};

/** How loud a frequency is in part of a recording. */
function loudness(sound, time, length, frequency) {
  const count = Math.round(length * RATE);
  const from = Math.round(time * RATE);
  const turn = (2 * Math.PI * frequency) / RATE;
  let [a, b] = [0, 0];
  for (let i = Math.max(0, -from), end = Math.min(count, sound.length - from); i < end; i++) {
    const value = sound[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / count));
    a += value * Math.cos(turn * i);
    b += value * Math.sin(turn * i);
  }
  return (4 * Math.hypot(a, b)) / count;
}

/** The partials of a note, as { at, height }: which one, and its height as a fractional MIDI number. */
const partialsOf = (midi) => PARTIALS.map((n) => ({ n, height: midi + 12 * Math.log2(n) }));
const shares = (height, midi) => partialsOf(midi).some((partial) => Math.abs(partial.height - height) < 0.6);

/**
 * What can be told about whether each note was really played, as { note, facts }. Facts are
 * numbers, mostly between -1 and 1. The model also hears overtones as notes of their own.
 * checked keeps what was measured before, as a recording goes on.
 */
export function examined(notes, sound, checked = new Map()) {
  const heard = notes.map((note) => {
    const key = `${note.midi} ${note.time}`;
    if (checked.has(key)) return { ...note, ...checked.get(key) };
    const parts = partialsOf(note.midi).map(({ n, height }) => {
      const level = (time) => loudness(sound, time, WINDOW, midiToFrequency(height));
      return { n, height, after: level(note.time + 0.02), before: level(note.time - WINDOW - 0.01) };
    });
    const found = { parts, level: total(parts, 'after') };
    if ((note.time + WINDOW + 0.02) * RATE < sound.length) checked.set(key, found);
    return { ...note, ...found };
  }).filter(({ level }) => level > QUIET)
    // Heard twice at nearly the same time, it was struck once
    .filter((note, _, all) => !all.some((other) => other !== note && other.midi === note.midi && Math.abs(other.time - note.time) < TWICE
      && (other.strength > note.strength || (other.strength === note.strength && other.time < note.time))));
  return heard.map((note) => {
    const { midi, time, strength, steady, length, parts, level } = note;
    const others = heard.filter((other) => other.midi !== midi && other.time < time + STRUM / 2 && other.time + Math.max(other.length, STRUM / 2) > time);
    const now = others.filter((other) => Math.abs(other.time - time) < STRUM / 2);
    const loudest = Math.max(...heard.filter((other) => Math.abs(other.time - time) < MEMORY).map((other) => other.level));
    const own = (some) => parts.filter(({ height }) => !some.some((other) => shares(height, other.midi)));
    const [apart, fresh] = [own(others), own(others.filter((other) => other.midi > midi))];
    const under = others.filter((other) => OVERTONES.includes(midi - other.midi)).sort((a, b) => b.strength - a.strength)[0];
    const over = others.filter((other) => OVERTONES.includes(other.midi - midi)).sort((a, b) => b.strength - a.strength)[0];
    return { note, facts: [
      strength * 2 - 1, steady * 2 - 1, Math.min(1, length * 2), log(level, loudest), log(parts[0].after, level), log(level, total(parts, 'before')),
      total(apart, 'after') / level, log(total(fresh, 'after'), level), log(total(fresh, 'after'), total(fresh, 'before')), log(total(apart, 'after'), loudest),
      under?.strength ?? 0, under ? log(level, under.level) : 0, over?.strength ?? 0, over ? log(level, over.level) : 0,
      now.length / 6, (midi - 60) / 24, now.some((other) => other.midi < midi) ? 1 : 0, Math.max(0, ...now.map((other) => other.strength)) - strength,
    ] };
  });
}

/** The notes that were really played, as far as can be told. */
export const confirmed = (notes, sound, checked) => examined(notes, sound, checked)
  .filter(({ facts }) => judge(facts) > 0.5).map(({ note }) => note);

const total = (parts, key) => parts.reduce((sum, part) => sum + part[key], 0);
/** How many times one is the other, from -1 for 100 times less to 1 for 100 times more. */
const log = (a, b) => Math.max(-1, Math.min(1, Math.log10((a + 1e-6) / (b + 1e-6)) / 2));

/** Puts notes struck together into one: [{ time, midis }]. No more than strings at once. */
export function strums(notes, strings) {
  const all = [];
  for (const note of notes) {
    const now = all.at(-1);
    if (now && note.time - now.last <= (now.notes.length > 2 ? ROLLED : TOGETHER) && note.time - now.time <= STRUM) {
      now.last = note.time;
      const same = now.notes.findIndex(({ midi }) => midi === note.midi);
      if (same < 0) now.notes.push(note);
      else if (note.strength > now.notes[same].strength) now.notes[same] = note;
    } else all.push({ time: note.time, last: note.time, notes: [note] });
  }
  return all.map(({ time, notes: together }) => ({
    time, midis: together.sort((a, b) => b.strength - a.strength).slice(0, strings).map(({ midi }) => midi).sort((a, b) => a - b),
  }));
}
