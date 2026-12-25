// The chord editor: finds chords by name, and shows and plays every way to play them.

import { ROOTS, findChords } from './chords.js';
import { svg } from './svg.js';
import { findVoicings } from './voicings.js';

const $ = (id) => document.getElementById(id);

const SPREAD = 2.4; // How slowly a chord is strummed, against a strum in a tab
const RING = 3.2; // Seconds a chord sounds
const NEXT = 1.8; // Seconds from one way to the next

export class ChordView {
  #player;
  #store;
  #chord = null;
  #ways = [];
  #run = 0; // Goes up on every start and stop, so that what was playing can tell
  #playingAll = false;

  /** store has instrument(), as from setUp(); sound(); leftHanded(); and describe(instrument). */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
    $('chord-search').addEventListener('input', () => this.#search());
    $('chord-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && this.#ways.length) this.#play(0);
    });
    $('chord-roots').append(...ROOTS.map(({ names: [name] }) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
      button.addEventListener('click', () => {
        $('chord-search').value = name;
        this.#search();
      });
      return button;
    }));
    $('chord-play-all').addEventListener('click', () => {
      if (this.#playingAll) this.#stop();
      else this.#playAll();
    });
    this.#showPlaying();
  }

  open() {
    this.#stop();
    $('chord-instrument').textContent = this.#store.describe(this.#store.instrument());
    this.#player.prepare(this.#store.sound()).catch(() => {}); // Reported if it still fails when played
    this.#search();
    $('chord-search').focus();
    $('chord-search').select();
  }

  close() {
    this.#stop();
  }

  #search() {
    const typed = $('chord-search').value;
    const found = findChords(typed);
    $('chord-list').replaceChildren(...found.map((chord) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.dataset.chord = chord.name;
      button.append(
        Object.assign(document.createElement('b'), { textContent: chord.name }),
        Object.assign(document.createElement('small'), { textContent: chord.full }),
      );
      button.addEventListener('click', () => this.#show(chord));
      return button;
    }));
    $('chord-list').scrollTop = 0;
    // The one shown stays, if nothing was typed and it is there
    this.#show((typed.trim() ? null : found.find(({ name }) => name === this.#chord?.name)) ?? found[0] ?? null);
  }

  #show(chord) {
    this.#stop();
    this.#chord = chord;
    for (const button of $('chord-list').children) button.setAttribute('aria-pressed', String(button.dataset.chord === chord?.name));
    for (const [i, button] of [...$('chord-roots').children].entries()) button.setAttribute('aria-pressed', String(i === chord?.tonic && $('chord-search').value.trim() !== ''));
    $('chord-name').textContent = chord?.name ?? '';
    $('chord-full').textContent = chord ? `${chord.full}: ${[...chord.notes.values()].join(' ')}` : '';
    const instrument = this.#store.instrument();
    this.#ways = chord ? findVoicings(chord, instrument) : [];
    $('chord-ways').scrollTop = 0;
    $('chord-ways').replaceChildren(...this.#ways.map((way, i) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', title: 'Play' });
      const frets = [...way.frets].reverse().map((fret) => fret ?? 'x').join(' ');
      button.setAttribute('aria-label', `${chord.name}, ${frets}`);
      button.append(drawShape(chord, way, this.#store.leftHanded()));
      button.addEventListener('click', () => this.#play(i));
      return button;
    }));
    if (!this.#ways.length) {
      $('chord-ways').append(Object.assign(document.createElement('p'), {
        className: 'chord-none', textContent: chord ? 'There is no way to play that chord with this tuning' : 'No chord has that name',
      }));
    }
    $('chord-play-all').disabled = this.#ways.length === 0;
  }

  /** Plays one way, once. */
  async #play(i) {
    this.#stop();
    const run = this.#run;
    if (await this.#prepare(run)) await this.#strum(i, run);
  }

  /** Plays them all, one after the other, up the fretboard. */
  async #playAll() {
    this.#stop();
    const run = this.#run;
    this.#playingAll = true;
    this.#showPlaying();
    if (!await this.#prepare(run)) return;
    for (let i = 0; i < this.#ways.length && run === this.#run; i++) await this.#strum(i, run);
    if (run === this.#run) {
      this.#playingAll = false;
      this.#showPlaying();
    }
  }

  async #prepare(run) {
    try {
      await this.#player.prepare(this.#store.sound());
      return run === this.#run;
    } catch (error) {
      this.#stop();
      $('chord-full').textContent = `The recording could not be played: ${error.message}`;
      return false;
    }
  }

  /** Strums from the lowest string, and resolves when it is time for the next. */
  #strum(i, run) {
    const at = this.#player.context.currentTime + 0.03;
    const { midis } = this.#ways[i];
    const strings = midis.flatMap((midi, string) => (midi === null ? [] : [string])).reverse();
    // Strings not in this one stop, as the hand that moves lets go of them
    this.#player.stop();
    strings.forEach((string, order) => {
      this.#player.strike({ string, midi: midis[string], delay: order * SPREAD, level: 0.8 }, RING, this.#store.sound(), at);
    });
    const buttons = [...$('chord-ways').children];
    for (const button of buttons) button.classList.toggle('now', button === buttons[i]);
    if (this.#playingAll) buttons[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return new Promise((resolve) => {
      setTimeout(() => {
        if (run === this.#run) buttons[i].classList.remove('now');
        resolve();
      }, NEXT * 1000);
    });
  }

  #stop() {
    this.#run++;
    this.#player.stop();
    this.#playingAll = false;
    for (const button of $('chord-ways').children) button.classList.remove('now');
    this.#showPlaying();
  }

  #showPlaying() {
    $('chord-play-all').textContent = this.#playingAll ? 'Stop' : 'Play All';
  }
}

const ROWS = 4; // Frets shown
const [LEFT, TOP, ACROSS, DOWN] = [28, 30, 20, 27]; // Room before the strings and over them, and the size of a fret

/** One way to play a chord, as it looks from the front, with the nut at the top. */
function drawShape(chord, { frets, fingers, barres, first, midis }, leftHanded) {
  const count = frets.length;
  const from = Math.max(...frets) <= ROWS ? 1 : first; // The fret at the top
  const width = LEFT + ACROSS * (count - 1) + 20;
  const foot = TOP + ROWS * DOWN;
  // String 1 is on the right, or on the left for the left hand
  const x = (string) => LEFT + ACROSS * (leftHanded ? string : count - 1 - string);
  const y = (fret) => TOP + (fret - from + 0.5) * DOWN;
  const [left, right] = [LEFT, LEFT + ACROSS * (count - 1)];
  const parts = [];
  const add = (tag, attributes, ...children) => parts.push(svg(tag, attributes, ...children));

  for (let row = 0; row <= ROWS; row++) add('path', { class: row === 0 && from === 1 ? 'nut' : 'line', d: `M${left} ${TOP + row * DOWN}H${right}` });
  for (let string = 0; string < count; string++) add('path', { class: 'line', d: `M${x(string)} ${TOP}V${foot}` });
  if (from > 1) add('text', { class: 'place', x: left - 11, y: y(from) }, from);
  for (const { fret, from: high, to: low } of barres) {
    const [a, b] = [x(high), x(low)].sort((p, q) => p - q);
    add('rect', { class: 'barre', x: a - 8.5, y: y(fret) - 8.5, width: b - a + 17, height: 17, rx: 8.5 });
  }
  frets.forEach((fret, string) => {
    const at = x(string);
    if (fret === null) {
      add('path', { class: 'line', d: `M${at - 4.5} ${TOP - 18}l9 9m0 -9l-9 9`, 'stroke-width': 1.6 });
      return;
    }
    const step = (((midis[string] - chord.tonic) % 12) + 12) % 12;
    const root = step === 0 ? ' root' : '';
    if (fret === 0) add('circle', { class: `open${root}`, cx: at, cy: TOP - 13.5, r: 5 });
    else {
      add('circle', { class: `dot${root}`, cx: at, cy: y(fret), r: 9 });
      add('text', { class: 'finger-number', x: at, y: y(fret) + 0.5 }, fingers[string]);
    }
    add('text', { x: at, y: foot + 13 }, chord.notes.get(step));
  });
  return svg('svg', { class: 'shape', viewBox: `0 0 ${width} ${foot + 24}`, 'aria-hidden': 'true' }, ...parts);
}
