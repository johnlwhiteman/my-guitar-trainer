// Listens for spoken words. Everything runs on this computer; no sound is
// sent anywhere.

import { openInput } from './devices.js';
import { hearStream } from './input-level.js';
import { createVoskClient } from './vendor/vosk/vosk.js';

const RATE = 16000; // What the recogniser was trained on

let loading = null; // The recogniser, a promise. It is large, so it is loaded once

function loadModel() {
  const url = (file) => new URL(`vendor/vosk/${file}`, import.meta.url).href;
  loading ??= createVoskClient({
    workerUrl: url('vosk.worker.js'),
    wasmUrl: url('vosk.wasm'),
    modelUrl: url('model-en-us.tar.gz'),
    logLevel: -3,
  });
  loading.catch(() => { loading = null; }); // So the next try starts afresh
  return loading;
}

export class WordListener {
  #words = new Map();
  #run = 0; // Goes up on every start and stop, so stale async work can tell
  #stream = null;
  #context = null;
  #recognizer = null;
  #analyser = null;
  #paused = false;
  #given = 0; // Seconds of sound given to the recogniser so far
  #since = null; // When it last began listening: { given }

  /** Whether something is being said right now. */
  speaking = false;

  /** While true, whatever is said is ignored. */
  get paused() {
    return this.#paused;
  }

  set paused(paused) {
    if (paused === this.#paused) return;
    this.#paused = paused;
    this.speaking = false;
    if (this.#since) this.#recognizer?.retrieveFinalResult(); // Or it would join up what is said before and after
    this.#since = null;
  }

  /** For level meters: the sound coming in, while started. */
  get input() {
    return this.#analyser;
  }

  /**
   * words has everything to listen for, each a word or a few, with what it means. onWord gets what each means as it is said.
   * Resolves to the device in use once listening, or null if stopped before then.
   */
  async start(saved, words, onWord) {
    this.stop();
    this.#words = words;
    const run = this.#run;
    const { device, stream } = await openInput(saved);
    this.#stream = stream;
    if (run !== this.#run) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    const model = await loadModel();
    if (run !== this.#run) return null;

    const context = new AudioContext({ sampleRate: RATE });
    this.#context = context;
    await context.audioWorklet.addModule(new URL('capture-worklet.js', import.meta.url));
    if (run !== this.#run) return null;

    // [unk] stands for anything else that is said
    const recognizer = new model.KaldiRecognizer(RATE, JSON.stringify([...this.#words.keys(), '[unk]']));
    this.#recognizer = recognizer;
    recognizer.setWords(true); // To be told when each was said
    recognizer.on('result', ({ result: { result: words = [] } }) => {
      if (run !== this.#run || !this.#since) return;
      this.speaking = false;
      const heard = words.filter(({ start }) => start >= this.#since.given); // Not what was said before a pause
      const meant = readWords(heard.map(({ word }) => word), this.#words);
      if (meant !== undefined) onWord(meant);
    });
    recognizer.on('partialresult', ({ result }) => {
      if (run === this.#run && this.#since) this.speaking = result.partial !== '';
    });
    const capture = new AudioWorkletNode(context, 'capture', {
      numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit',
    });
    capture.port.onmessage = ({ data }) => {
      if (run !== this.#run || this.#paused) return;
      this.#since ??= { given: this.#given };
      this.#given += data.length / RATE;
      recognizer.acceptWaveformFloat(data, RATE);
    };
    const source = hearStream(context, stream);
    this.#analyser = new AnalyserNode(context, { fftSize: 2048 });
    source.connect(this.#analyser);
    source.connect(capture);
    return device;
  }

  stop() {
    this.#run++;
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#context?.close();
    this.#recognizer?.remove();
    this.#stream = this.#context = this.#recognizer = this.#analyser = this.#since = null;
    this.#given = 0;
    this.speaking = false;
  }
}

/** What the last of the words said means, taking as many of them together as go together. */
export function readWords(said, words) {
  for (let end = said.length; end > 0; end--) {
    for (let start = 0; start < end; start++) {
      const together = said.slice(start, end).join(' ');
      if (words.has(together)) return words.get(together);
    }
  }
  return undefined;
}
