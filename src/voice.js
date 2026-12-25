// Speaks the recorded phrases of ear training, through the app's own output.

import { VOICES } from './voices/index.js';

export const findVoice = (id) => VOICES.find((voice) => voice.id === id) ?? VOICES[0];

export class Speaker {
  #context;
  #output;
  #loading = new Map(); // Voice files asked for, each a promise of an audio buffer
  #source = null; // What is being said
  #run = 0; // Goes up on every say and stop, so a slow load can tell it is late

  constructor({ context, output }) {
    this.#context = context;
    this.#output = output;
  }

  /** Loads a voice ahead of time, so that it speaks at once. */
  prepare({ file }) {
    if (!this.#loading.has(file)) {
      const loading = fetch(new URL(`voices/${file}`, import.meta.url))
        .then((response) => response.arrayBuffer())
        .then((data) => this.#context.decodeAudioData(data));
      loading.catch(() => this.#loading.delete(file)); // So the next try starts afresh
      this.#loading.set(file, loading);
    }
    return this.#loading.get(file);
  }

  /** Says one of the voice's phrases. Resolves when it is over, or cut short. */
  async say(voice, phrase) {
    this.stop();
    const run = this.#run;
    const buffer = await this.prepare(voice);
    if (run !== this.#run) return;
    const source = new AudioBufferSourceNode(this.#context, { buffer });
    this.#source = source;
    source.connect(this.#output);
    await new Promise((resolve) => {
      source.addEventListener('ended', resolve);
      source.start(0, ...voice.clips[phrase]);
    });
  }

  stop() {
    this.#run++;
    this.#source?.stop();
    this.#source = null;
  }
}
