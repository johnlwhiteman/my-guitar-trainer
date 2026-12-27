// Goes through the strings one after another, giving each the same time, in which it is plucked a few times.

const PLUCKS = 3; // Of each string

export class StringCycle {
  #events;
  #strings = 0;
  #string = 0;
  #timer = null;
  #holding = null; // The timer while it stays
  #began = 0; // When the current string's time began or went on, as a performance.now()
  #spent = 0; // Milliseconds of it that had already passed by then
  #state = 'stopped'; // Or 'running' or 'paused'
  #seconds = 7;
  #plucked = 0; // How often the current string has been

  loop = true; // Whether to start over after the last string

  /** events has onString(string, first), for each time that one is to be plucked, first being whether it is a new one; onEnd(); and onChange(), for any change of state. */
  constructor(events) {
    this.#events = events;
  }

  get state() {
    return this.#state;
  }

  get seconds() {
    return this.#seconds;
  }

  /** Counts for the current string too. */
  set seconds(seconds) {
    this.#seconds = seconds;
    if (this.#state === 'running') this.#wait();
  }

  /** From the thickest string, which is the last, to string 1. */
  start(strings) {
    clearInterval(this.#holding);
    this.#strings = strings;
    this.#state = 'running';
    this.#play(strings - 1);
    this.#events.onChange();
  }

  /** Stays on the current string, which goes on being plucked, until resumed. */
  pause() {
    clearTimeout(this.#timer);
    this.#holding = setInterval(() => this.#events.onString(this.#string, false), (this.#seconds * 1000) / PLUCKS);
    this.#spent += performance.now() - this.#began;
    this.#state = 'paused';
    this.#events.onChange();
  }

  resume() {
    clearInterval(this.#holding);
    this.#state = 'running';
    this.#began = performance.now();
    this.#wait();
    this.#events.onChange();
  }

  stop() {
    if (this.#state === 'stopped') return;
    clearTimeout(this.#timer);
    clearInterval(this.#holding);
    this.#state = 'stopped';
    this.#events.onChange();
  }

  #play(string) {
    this.#string = string;
    this.#plucked = 1;
    this.#spent = 0;
    this.#began = performance.now();
    this.#wait();
    this.#events.onString(string, true);
  }

  #wait() {
    clearTimeout(this.#timer);
    const spent = this.#spent + performance.now() - this.#began;
    // The next pluck is due, or the next string
    const due = (this.#seconds * 1000 * this.#plucked) / PLUCKS;
    this.#timer = setTimeout(() => this.#next(), Math.max(0, due - spent));
  }

  #next() {
    if (this.#plucked < PLUCKS) {
      this.#plucked++;
      this.#events.onString(this.#string, false);
      this.#wait();
      return;
    }
    if (this.#string > 0) this.#play(this.#string - 1);
    else if (this.loop) this.#play(this.#strings - 1);
    else {
      this.stop();
      this.#events.onEnd();
    }
  }
}
