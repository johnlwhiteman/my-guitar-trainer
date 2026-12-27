// What goes with the player: the lucky cat with a guitar, a paw that shows which fingers pluck, and a small fretboard that
// shows what is being played, between them or upright by itself.
// The cat: Its arm goes down with a stroke down, and up with a stroke up. Without any strums, it keeps the beat.

import { CatPaw } from './cat-paw.js';
import { Fretboard } from './fretboard.js';
import { LuckyCat } from './lucky-cat.js';
import { ringing } from './ringing.js';
import { beatsBefore } from './tab-player.js';

const FRETS = 12; // Shown, unless the song goes higher
const STROKE_MS = 130; // How long the arm takes for a stroke
const REST_MS = 450; // The longest that it takes to go back

export class SongStage {
  /** The fretboard, if it is by itself. The nut is at the top then, as in the pictures of chords. */
  neck = null;
  element = Object.assign(document.createElement('div'), { className: 'song-stage' });
  #neck = Object.assign(document.createElement('div'), { className: 'small-neck' });
  #seat = Object.assign(document.createElement('div'), { className: 'small-cat' });
  #hold = Object.assign(document.createElement('div'), { className: 'small-paw' });
  #board = new Fretboard(this.#neck);
  #cat = null;
  #paw = null;
  #hand = null; // Whether the cat is left-handed
  #strums = false; // Whether it strums, or else keeps the beat
  #strings = []; // As they are tuned, without the capo
  #notes = []; // What is heard now. See ringing()
  #down = 0; // How far down the arm is, from 0 to 1
  #frame = 0;

  constructor({ upright = false } = {}) {
    this.element.append(this.#seat, ...(upright ? [] : [this.#neck]), this.#hold);
    if (!upright) return;
    this.neck = Object.assign(document.createElement('div'), { className: 'upright' });
    this.#neck.classList.replace('small-neck', 'upright-neck');
    this.neck.append(this.#neck);
  }

  /** Gets ready for a song on an instrument from setUp(), look being { skin, reversed, leftHanded }. highest is the highest fret it needs. */
  set(ready, { skin, reversed, leftHanded }, highest, strums) {
    this.#strings = ready.strings;
    const way = this.neck ? { reversed: leftHanded } : { reversed, flipped: leftHanded }; // Upright, it is turned a quarter
    this.#board.show(ready, skin, { ...way, frets: Math.max(FRETS, highest) });
    this.#strums = strums;
    if (leftHanded !== this.#hand) {
      this.#hand = leftHanded;
      this.#seat.replaceChildren();
      this.#cat = new LuckyCat(this.#seat, { guitar: true, leftHanded });
      this.#seat.firstChild.setAttribute('viewBox', leftHanded ? '60 0 300 335' : '84 0 300 335');
      this.#cat.swing(0);
      this.#hold.replaceChildren();
      this.#paw = new CatPaw(this.#hold, { leftHanded });
    }
    this.show(null);
  }

  /** Shows a step, as { index, steps, bpm, fingers, start, unit }, or nothing for null: fingers are those that pluck, as ['p', 'm'], start is how far into a bar the steps begin, and unit how long a beat is, in quarter notes. */
  show(now) {
    if (!this.#strings.length) return; // Before the first song is there
    this.#notes = now ? ringing(this.#notes, now.steps, now.index) : [];
    const places = this.#notes.map(({ string, midi }) => ({ string, fret: midi - this.#strings[string].midi }));
    this.#board.mark(places);
    this.#board.sound(null, places.map(({ string }) => string));
    this.#paw.pluck(now?.fingers ?? [], now ? (now.steps[now.index].beats * 60000) / now.bpm : 0);
    if (!now) this.#move([[0, REST_MS]]);
    else if (!this.#strums) this.#beat(now);
    else if (now.steps[now.index].stroke) this.#strum(now);
  }

  /** Moves the arm with the beat until the step is over, down on each. */
  #beat({ index, steps, bpm, start, unit }) {
    cancelAnimationFrame(this.#frame);
    const from = start + beatsBefore(steps, index);
    const began = performance.now();
    const step = () => {
      const passed = Math.min(steps[index].beats, ((performance.now() - began) * bpm) / 60000);
      this.#down = (1 + Math.cos((2 * Math.PI * (from + passed)) / unit)) / 2;
      this.#cat.swing(this.#down);
      if (passed < steps[index].beats) this.#frame = requestAnimationFrame(step);
    };
    step();
  }

  #strum({ index, steps, bpm }) {
    const down = Number(steps[index].stroke === 'D');
    const next = steps.findIndex(({ stroke }, i) => i > index && stroke);
    const beats = steps.slice(index, next < 0 ? undefined : next).reduce((sum, step) => sum + step.beats, 0);
    const until = (beats * 60000) / bpm;
    const stroke = Math.min(STROKE_MS, until * 0.45);
    // To where the next stroke begins, in time for it, and then it waits
    const back = Number(next >= 0 && steps[next].stroke === 'U');
    this.#down = 1 - down;
    this.#move([[down, stroke], ...(back === down ? [] : [[back, next < 0 ? REST_MS : Math.min(REST_MS, until - stroke)]])]);
  }

  /** Moves the arm to each place in turn, as [how far down, milliseconds]. */
  #move([first, ...others]) {
    cancelAnimationFrame(this.#frame);
    if (!first) return;
    const [to, time] = first;
    const from = this.#down;
    const start = performance.now();
    const step = () => {
      const part = Math.max(0, Math.min(1, (performance.now() - start) / time));
      this.#down = from + ((to - from) * (1 - Math.cos(Math.PI * part))) / 2;
      this.#cat.swing(this.#down);
      if (part < 1) this.#frame = requestAnimationFrame(step);
      else this.#move(others);
    };
    step();
  }
}
