// Plays a chord by itself: strummed, then one note at a time, up and back down, and strummed again. Also makes the button for that.

import { svg } from './svg.js';

const RING = 4.2; // Seconds a chord sounds
const PAUSE = 1.3; // From a chord to its arpeggio
const NEXT = 0.3; // From each note of that to the next
const LAST = 0.25; // More than that to the last strum
const AHEAD = 0.08; // How long before a note is due it is handed over

export class ChordSound {
  #player;
  #sound;
  #onProblem;
  #onStrings = () => {}; // For what is played now
  #run = 0; // Goes up with everything that is played, so that what was playing can tell

  /** sound() is what to play with, and onProblem(message) is told if it cannot be. */
  constructor(player, sound, onProblem) {
    this.#player = player;
    this.#sound = sound;
    this.#onProblem = onProblem;
  }

  stop() {
    this.#run++;
    this.#onStrings([]);
    this.#player.stop();
  }

  /** Nothing more is played, but what sounds goes on. */
  forget() {
    this.#run++;
    this.#onStrings([]);
  }

  /** Strums a chord, its notes given by string. arpeggio also plays them one at a time after that, and strums it again. onStrings is told which strings are heard. */
  async play(midis, arpeggio = true, onStrings = () => {}) {
    const run = ++this.#run;
    this.#onStrings([]);
    this.#onStrings = onStrings;
    this.#player.stop();
    try {
      const sound = this.#sound();
      await this.#player.prepare(sound);
      if (run !== this.#run) return;
      // From the string nearest the ceiling
      const notes = midis.flatMap((midi, string) => (midi === null ? [] : [{ string, midi }])).reverse();
      const { context } = this.#player;
      let next = context.currentTime + 0.03;
      this.#player.strum(notes, sound, next, RING);
      const all = notes.map(({ string }) => string);
      onStrings(all);
      next += PAUSE;
      const due = () => new Promise((resolve) => { setTimeout(resolve, Math.max(0, next - AHEAD - context.currentTime) * 1000); });
      if (!arpeggio) {
        await due();
        if (run === this.#run) onStrings([]);
        return;
      }
      for (const note of [...notes, ...notes.toReversed().slice(1)]) {
        await due();
        if (run !== this.#run) return;
        this.#player.pluck(note, sound, next, RING, notes.indexOf(note) / Math.max(1, notes.length - 1));
        onStrings([note.string]);
        next += NEXT;
      }
      next += LAST;
      await due();
      if (run !== this.#run) return;
      this.#player.strum(notes, sound, next, RING);
      onStrings(all);
      next += PAUSE;
      await due();
      if (run === this.#run) onStrings([]);
    } catch (error) {
      onStrings([]);
      this.#onProblem(`The recording could not be played: ${error.message}`);
    }
  }
}

/** A button on a picture of a chord that plays it, seen while that is pointed at. */
export function playButton(name, play) {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'chord-play', title: `Play ${name}` });
  button.setAttribute('aria-label', button.title);
  button.append(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M7 4L20 12L7 20Z' })));
  button.addEventListener('pointerdown', (event) => event.stopPropagation());
  button.addEventListener('click', (event) => {
    event.stopPropagation(); // The picture does something else
    play();
  });
  return button;
}
