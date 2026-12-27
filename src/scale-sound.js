// Plays a scale by itself, up and back down.

const RING = 1.6; // Seconds a note sounds, unless its string is needed before
const NEXT = 0.27; // From each note to the next
const AHEAD = 0.08; // How long before a note is due it is handed over

export class ScaleSound {
  #player;
  #store;
  #run = 0; // Goes up with everything that is played, so that what was playing can tell

  /** store has sound(), onPlace(place), for each { string, fret, midi } as it is heard and null at the end, and onProblem(message). */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
  }

  stop() {
    this.#run++;
    this.#player.stop();
    this.#store.onPlace(null);
  }

  /** Plays places from the lowest to the highest, and back. */
  async play(places) {
    this.stop();
    const run = this.#run;
    if (!places.length) return;
    try {
      const sound = this.#store.sound();
      await this.#player.prepare(sound);
      if (run !== this.#run) return;
      const { context } = this.#player;
      const strings = Math.max(1, ...places.map(({ string }) => string));
      let next = context.currentTime + 0.05;
      for (const place of [...places, ...places.toReversed().slice(1)]) {
        await new Promise((resolve) => { setTimeout(resolve, Math.max(0, next - AHEAD - context.currentTime) * 1000); });
        if (run !== this.#run) return;
        this.#player.pluck(place, sound, next, RING, 1 - place.string / strings);
        this.#store.onPlace(place);
        next += NEXT;
      }
      await new Promise((resolve) => { setTimeout(resolve, RING * 500); });
      if (run === this.#run) this.#store.onPlace(null);
    } catch (error) {
      this.#store.onProblem(`The recording could not be played: ${error.message}`);
    }
  }

  /** Plucks one place, as when it is clicked. */
  async pluck(place) {
    this.stop();
    const run = this.#run;
    try {
      const sound = this.#store.sound();
      await this.#player.prepare(sound);
      if (run !== this.#run) return;
      this.#player.pluck(place, sound, this.#player.context.currentTime, RING * 2, 0.5);
      this.#store.onPlace(place);
      await new Promise((resolve) => { setTimeout(resolve, RING * 1000); });
      if (run === this.#run) this.#store.onPlace(null);
    } catch (error) {
      this.#store.onProblem(`The recording could not be played: ${error.message}`);
    }
  }
}
