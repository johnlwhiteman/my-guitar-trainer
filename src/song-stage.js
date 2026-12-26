// What is beside the player of the songs: a small fretboard that shows what is being played, and the lucky cat, which
// strums along when chords are heard. Its arm goes down with a stroke down, and up with a stroke up.

import { Fretboard } from './fretboard.js';
import { LuckyCat } from './lucky-cat.js';
import { ringing } from './ringing.js';

const FRETS = 12; // Shown, unless the song goes higher
const STROKE_MS = 130; // How long the arm takes for a stroke
const REST_MS = 450; // The longest that it takes to go back

export class SongStage {
  element = Object.assign(document.createElement('div'), { className: 'song-stage' });
  #neck = Object.assign(document.createElement('div'), { className: 'small-neck' });
  #seat = Object.assign(document.createElement('div'), { className: 'small-cat' });
  #board = new Fretboard(this.#neck);
  #cat = new LuckyCat(this.#seat);
  #strings = []; // As they are tuned, without the capo
  #notes = []; // What is heard now. See ringing()
  #down = 0; // How far down the arm is, from 0 to 1
  #frame = 0;

  constructor() {
    this.#seat.querySelector('svg').setAttribute('viewBox', '125 0 240 335');
    this.element.append(this.#neck, this.#seat);
    this.#cat.swing(0);
  }

  /** Gets ready for a song on an instrument from setUp(), look being { skin, reversed, leftHanded }. highest is the highest fret it needs. */
  set(ready, { skin, reversed, leftHanded }, highest, strums) {
    this.#strings = ready.strings;
    this.#board.show(ready, skin, { reversed, flipped: leftHanded, frets: Math.max(FRETS, highest) });
    this.#seat.hidden = !strums;
    this.show(null);
  }

  /** Shows a step, as { index, steps, bpm }, or nothing for null. */
  show(now) {
    if (!this.#strings.length) return; // Before the first song is there
    this.#notes = now ? ringing(this.#notes, now.steps, now.index) : [];
    const places = this.#notes.map(({ string, midi }) => ({ string, fret: midi - this.#strings[string].midi }));
    this.#board.mark(places);
    this.#board.sound(null, places.map(({ string }) => string));
    if (!now) this.#move([[0, REST_MS]]);
    else if (now.steps[now.index].stroke) this.#strum(now);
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
