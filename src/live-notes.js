// Listens to an instrument, and tells which notes and chords are played, as they are.

import { RATE } from './note-model.js';
import { Recorder } from './recorder.js';

const LONGEST = 300; // Seconds to go on with one recording...
const LONG = 30; // ...and those after which a pause is taken to begin another, as there is less to go through again
const PAUSE = 3; // Seconds
const APART = 0.15; // Seconds. The time of a note may change by less than that

export class LiveNotes {
  #recorder = new Recorder();
  #worker = null;
  #events;
  #range = null;
  #id = 0; // Of the recording that is listened to now
  #samples = 0; // Of it so far
  #from = 0; // Seconds into it from which on notes count
  #last = 0; // When the last was heard
  #paused = false;
  #active = false;

  /**
   * events has onNotes(strums), for all that was played since the last cut(), as { time, midis }, which may change as more
   * is heard; onCut(), when what was heard so far will not change any more; onLost(), if the device disappears; and
   * onProblem(message).
   */
  constructor(events) {
    this.#events = events;
  }

  /** Starts to listen for an instrument from setUp() on an input device. Resolves to what Recorder.start() does. */
  async start(saved, { strings, capo, frets }) {
    this.stop();
    if (!this.#worker) {
      this.#worker = new Worker(new URL('note-worker.js', import.meta.url), { type: 'module' });
      this.#worker.onmessage = ({ data }) => this.#heard(data);
      this.#worker.onerror = () => this.#fail('The listener could not be started');
    }
    const midis = strings.map(({ midi }) => midi);
    this.#range = { low: Math.min(...midis) + capo, high: Math.max(...midis) + frets, strings: strings.length };
    this.#paused = false;
    this.#active = true;
    this.#begin();
    return this.#recorder.start(saved, RATE, { onSound: (block) => this.#listen(block), onLost: () => this.#events.onLost() });
  }

  stop() {
    this.#recorder.stop();
    this.#active = false;
    this.#id++;
  }

  /** What follows the last note that was told is something new. */
  cut() {
    if (this.#last) this.#from = this.#last + APART;
  }

  /** Does not listen for a while, such as to what the app plays itself. */
  set paused(paused) {
    if (paused === this.#paused) return;
    this.#paused = paused;
    if (!paused && this.#active) this.#begin();
  }

  #begin() {
    this.#events.onCut();
    this.#id++;
    this.#samples = this.#from = this.#last = 0;
    this.#worker.postMessage({ start: { ...this.#range, id: this.#id } });
  }

  #listen(block) {
    if (this.#paused) return;
    const now = this.#samples / RATE;
    if (now > LONGEST || (now > LONG && now - this.#last > PAUSE)) this.#begin();
    this.#samples += block.length;
    this.#worker.postMessage({ sound: block });
  }

  #heard({ id, strums, problem }) {
    if (problem) this.#fail(`The listener could not be started: ${problem}`);
    if (problem || id !== this.#id || this.#paused) return;
    this.#last = strums.at(-1)?.time ?? 0;
    const played = strums.filter(({ time }) => time >= this.#from);
    if (played.length) this.#events.onNotes(played);
  }

  #fail(message) {
    this.stop();
    this.#worker?.terminate();
    this.#worker = null;
    this.#events.onProblem(message);
  }
}
