// Notices the start of each clap, knock or strum in a stream of sound.

const QUIET = 0.006; // Level below which everything is background
const RISE = 2.2; // How far above the recent level a new sound must jump
const FAST = 0.004; // Seconds the present level is judged over
const SLOW = 0.12; // Seconds the recent level is judged over
const REST = 0.16; // Shortest time between two starts

export class OnsetDetector {
  #fast = 0;
  #slow = 0;
  #before = 0;
  #armed = true;
  #lastStart = -Infinity;

  /** Takes a short block of samples and the time it began. True if a sound starts in it. */
  push(samples, time, sampleRate) {
    // The change between samples favours the sharp edge of a tap over hum and rumble
    let energy = 0;
    for (const s of samples) {
      const change = s - this.#before;
      this.#before = s;
      energy += change * change + 0.02 * s * s;
    }
    const level = Math.sqrt(energy / samples.length);
    const seconds = samples.length / sampleRate;
    this.#fast += (level - this.#fast) * Math.min(1, seconds / FAST);

    const jumped = this.#fast > QUIET && this.#fast > this.#slow * RISE;
    this.#slow += (this.#fast - this.#slow) * Math.min(1, seconds / SLOW);
    if (!jumped) {
      this.#armed = true;
      return false;
    }
    if (!this.#armed || time - this.#lastStart < REST) return false;
    this.#armed = false;
    this.#lastStart = time;
    return true;
  }
}
