// Goes through the strings one after another, giving each the same time.

export class StringCycle {
  #events;
  #strings = 0;
  #string = 0;
  #timer = null;
  #began = 0; // When the current string's time began or went on, as a performance.now()
  #spent = 0; // Milliseconds of it that had already passed by then
  #state = 'stopped'; // Or 'running' or 'paused'
  #seconds = 5;

  loop = true; // Whether to start over after the last string

  /** events has onString(string), for each one to play; onEnd(); and onChange(), for any change of state. */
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
    this.#strings = strings;
    this.#state = 'running';
    this.#play(strings - 1);
    this.#events.onChange();
  }

  /** Stays on the current string until resumed. */
  pause() {
    clearTimeout(this.#timer);
    this.#spent += performance.now() - this.#began;
    this.#state = 'paused';
    this.#events.onChange();
  }

  resume() {
    this.#state = 'running';
    this.#began = performance.now();
    this.#wait();
    this.#events.onChange();
  }

  stop() {
    if (this.#state === 'stopped') return;
    clearTimeout(this.#timer);
    this.#state = 'stopped';
    this.#events.onChange();
  }

  #play(string) {
    this.#string = string;
    this.#spent = 0;
    this.#began = performance.now();
    this.#wait();
    this.#events.onString(string);
  }

  #wait() {
    clearTimeout(this.#timer);
    const spent = this.#spent + performance.now() - this.#began;
    this.#timer = setTimeout(() => this.#next(), Math.max(0, this.#seconds * 1000 - spent));
  }

  #next() {
    if (this.#string > 0) this.#play(this.#string - 1);
    else if (this.loop) this.#play(this.#strings - 1);
    else {
      this.stop();
      this.#events.onEnd();
    }
  }
}
