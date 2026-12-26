// Where a chord is made or changed: strings and frets to click, a finger for each, and a name.

import { ROOTS, nameNotes } from './chords.js';
import { noteName } from './notes.js';
import { makeStepper } from './stepper.js';
import { findFingers } from './voicings.js';

const $ = (id) => document.getElementById(id);
const ROWS = 5; // Frets shown at once

export class ChordMaker {
  #store;
  #instrument = null; // With a capo already counted in
  #frets = []; // By string from string 1: null for one that is not played
  #chosen = new Map(); // Fingers chosen by hand, by string
  #first = 1; // The fret at the top
  #showFirst;

  /** store has leftHanded(), play(midis) and done({ name, frets, fingers, tonic }), which gets the chord. */
  constructor(store) {
    this.#store = store;
    this.#showFirst = makeStepper('maker-first', (fret) => {
      this.#first = fret;
      this.#draw();
    });
    $('maker-root').append(new Option('', ''), ...ROOTS.map(({ names }, tonic) => new Option(names.join(' / '), tonic)));
    $('maker-root').addEventListener('change', () => this.#draw());
    $('maker-play').addEventListener('click', () => store.play(this.#midis));
    $('maker-cancel').addEventListener('click', () => $('chord-maker').close());
    $('chord-maker').querySelector('form').addEventListener('submit', () => {
      const name = $('maker-name').value.trim() || $('maker-name').placeholder;
      store.done({ name, frets: [...this.#frets], fingers: this.#fingers, tonic: this.#tonic });
    });
  }

  /** Opens it for an instrument: on a shape, { frets, fingers }, or on nothing yet. tonic is null to be found. */
  open(title, instrument, { shape = null, name = '', tonic = null } = {}) {
    this.#instrument = instrument;
    this.#frets = shape ? [...shape.frets] : instrument.strings.map(() => null);
    this.#chosen.clear();
    const usual = this.#fingers;
    shape?.fingers.forEach((finger, string) => { if (finger && finger !== usual[string]) this.#chosen.set(string, finger); });
    const pressed = this.#frets.filter((fret) => fret > 0);
    $('maker-first').max = instrument.frets - ROWS + 1;
    this.#first = Math.max(...pressed, 0) <= ROWS ? 1 : Math.min(Math.min(...pressed), instrument.frets - ROWS + 1);
    $('maker-title').textContent = title;
    $('maker-name').value = name;
    $('maker-root').value = tonic ?? '';
    $('chord-maker').showModal();
    this.#draw();
  }

  get #midis() {
    return this.#frets.map((fret, string) => (fret === null ? null : this.#instrument.strings[string].midi + fret));
  }

  get #fingers() {
    const usual = findFingers(this.#frets)?.fingers;
    return this.#frets.map((fret, string) => (fret ? this.#chosen.get(string) ?? usual?.[string] ?? null : fret));
  }

  get #found() {
    const midis = this.#midis.filter((midi) => midi !== null);
    return midis.length ? nameNotes(midis) : null;
  }

  /** The root chosen, or else that of the chord it makes, or its lowest note. */
  get #tonic() {
    if ($('maker-root').value !== '') return Number($('maker-root').value);
    const midis = this.#midis.filter((midi) => midi !== null);
    return this.#found?.tonic ?? (midis.length ? Math.min(...midis) % 12 : null);
  }

  #set(string, fret) {
    this.#frets[string] = fret;
    this.#chosen.delete(string);
    this.#draw();
  }

  #draw() {
    const count = this.#frets.length;
    const [midis, fingers, tonic, found] = [this.#midis, this.#fingers, this.#tonic, this.#found];
    this.#showFirst(this.#first);
    const order = Array.from({ length: count }, (_, i) => (this.#store.leftHanded() ? i : count - 1 - i));
    const nameOf = (midi) => found?.notes.get((midi - found.tonic + 120) % 12) ?? noteName(midi, this.#instrument.flats);
    const isRoot = (midi) => midi % 12 === tonic;
    const focused = document.activeElement?.dataset.cell;
    const button = (cell, className, text, label, act) => {
      const element = Object.assign(document.createElement('button'), { type: 'button', className, textContent: text });
      element.dataset.cell = cell;
      element.setAttribute('aria-label', label);
      element.addEventListener('click', act);
      return element;
    };
    const cells = [document.createElement('span')];
    for (const string of order) {
      const fret = this.#frets[string];
      const root = fret === 0 && isRoot(midis[string]) ? ' root' : '';
      cells.push(button(`top${string}`, `maker-top${root}`, fret === null ? '✕' : fret === 0 ? '○' : '', `String ${string + 1}, ${fret === null ? 'not played' : fret === 0 ? 'open' : 'pressed'}`, () => (
        this.#set(string, fret === 0 ? null : 0))));
    }
    for (let fret = this.#first; fret < this.#first + ROWS; fret++) {
      cells.push(Object.assign(document.createElement('span'), { textContent: fret }));
      for (const string of order) {
        const on = this.#frets[string] === fret;
        const cell = button(`${string}-${fret}`, `maker-cell${fret === 1 ? ' nut' : ''}`, '', `String ${string + 1}, fret ${fret}`, () => this.#set(string, on ? 0 : fret));
        cell.setAttribute('aria-pressed', String(on));
        if (on) cell.append(Object.assign(document.createElement('b'), { textContent: fingers[string] ?? '', className: isRoot(midis[string]) ? 'root' : '' }));
        cells.push(cell);
      }
    }
    cells.push(Object.assign(document.createElement('span'), { textContent: 'Finger' }));
    for (const string of order) {
      const finger = fingers[string];
      const cell = button(`finger${string}`, 'maker-finger', this.#frets[string] ? finger ?? '–' : '', `Finger on string ${string + 1}`, () => {
        this.#chosen.set(string, ((finger ?? 0) % 4) + 1);
        this.#draw();
      });
      cell.disabled = !this.#frets[string];
      cells.push(cell);
    }
    cells.push(Object.assign(document.createElement('span'), { textContent: 'Note' }));
    for (const string of order) {
      cells.push(Object.assign(document.createElement('span'), {
        textContent: midis[string] === null ? '' : nameOf(midis[string]), className: midis[string] !== null && isRoot(midis[string]) ? 'root' : '',
      }));
    }
    $('maker-board').style.setProperty('--strings', count);
    $('maker-board').replaceChildren(...cells);
    if (focused) $('maker-board').querySelector(`[data-cell="${focused}"]`)?.focus();

    const nothing = midis.every((midi) => midi === null);
    // Chords are called by their shape, whatever the capo makes of them
    const { capo } = this.#instrument;
    $('maker-name').placeholder = (nothing ? null : nameNotes(midis.filter((midi) => midi !== null).map((midi) => midi - capo)))?.name ?? 'My Chord';
    $('maker-root').options[0].text = nothing || $('maker-root').value !== '' ? 'Automatic' : `Automatic: ${noteName(tonic, this.#instrument.flats)}`;
    $('maker-play').disabled = nothing;
    $('maker-save').disabled = nothing;
  }
}
