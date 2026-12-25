// Guesses a tempo from taps, forgiving a few that are missed, doubled or late.

const MOST_TAPS = 12; // Older ones are forgotten, so the guess can follow a change
const RESET_SECONDS = 2.5; // A pause this long starts a new count
const TOO_CLOSE = 0.12; // Seconds. The same tap noticed twice, as by mouse and microphone

export class TapTempo {
  #times = [];

  get count() {
    return this.#times.length;
  }

  reset() {
    this.#times = [];
  }

  /** Takes the time of a tap in seconds. Returns the tempo in BPM, or null for now. */
  add(time) {
    const last = this.#times.at(-1);
    if (last !== undefined) {
      if (time - last < TOO_CLOSE) return this.guess();
      if (time - last > RESET_SECONDS) this.reset();
    }
    this.#times.push(time);
    if (this.#times.length > MOST_TAPS) this.#times.shift();
    return this.guess();
  }

  guess() {
    const times = this.#times;
    if (times.length < 3) return null;
    const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
    const typical = gaps[Math.floor(gaps.length / 2)];

    // Number each tap by the beat it falls on. A missed tap leaves a number out;
    // an extra one lands on a number already taken, and is dropped
    const beats = [[0, times[0]]];
    for (const time of times.slice(1)) {
      const [number, at] = beats.at(-1);
      const passed = Math.round((time - at) / typical);
      if (passed > 0) beats.push([number + passed, time]);
    }
    if (beats.length < 3) return null;

    // The best straight line through them gives the length of a beat
    const mean = (i) => beats.reduce((sum, b) => sum + b[i], 0) / beats.length;
    const [n, t] = [mean(0), mean(1)];
    const slope =
      beats.reduce((sum, b) => sum + (b[0] - n) * (b[1] - t), 0) /
      beats.reduce((sum, b) => sum + (b[0] - n) ** 2, 0);
    return 60 / slope;
  }
}
