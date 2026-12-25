// Steadies the raw pitch readings so the needle moves calmly.

const WINDOW = 7; // Readings the median is taken from. Removes stray ones
const MIN_READINGS = 3; // Wait for this many, which skips the noisy pick attack
const EASE_MS = 300; // How gradually the result follows. Higher is calmer
const NEW_NOTE = 0.6; // Semitones. A bigger change is a new note: jump to it
const GAP_MS = 200; // A pause this long means the string was plucked again

export class Steady {
  #recent = [];
  #value = null;
  #last = 0;

  /** Takes a reading (fractional MIDI note) and returns the steadied one, or null. */
  push(midi, now) {
    const elapsed = now - this.#last;
    this.#last = now;
    if (elapsed > GAP_MS) this.#recent = [];
    this.#recent.push(midi);
    if (this.#recent.length > WINDOW) this.#recent.shift();
    if (this.#recent.length < MIN_READINGS) return this.#value;

    const sorted = [...this.#recent].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    if (this.#value === null || Math.abs(median - this.#value) > NEW_NOTE) {
      this.#value = median;
    } else {
      this.#value += (median - this.#value) * (1 - Math.exp(-Math.min(elapsed, GAP_MS) / EASE_MS));
    }
    return this.#value;
  }

  reset() {
    this.#recent = [];
    this.#value = null;
  }
}
