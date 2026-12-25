// Listens for spoken note names. Everything runs on this computer; no sound is
// sent anywhere.

import { openInput } from './devices.js';
import { NOTE_PHRASES, noteIn } from './note-words.js';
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

export class NoteListener {
  #run = 0; // Goes up on every start and stop, so stale async work can tell
  #stream = null;
  #context = null;
  #recognizer = null;
  #analyser = null;
  #paused = false;
  #given = 0; // Seconds of sound given to the recogniser so far
  #since = null; // When it last began listening: { given, at }, at being a performance.now()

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
   * onNote gets each note named, from 0 for C to 11 for B, and when it began to
   * be said, as a performance.now().
   * Resolves to the device in use once listening, or null if stopped before then.
   */
  async start(saved, onNote) {
    this.stop();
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
    const recognizer = new model.KaldiRecognizer(RATE, JSON.stringify([...NOTE_PHRASES.keys(), '[unk]']));
    this.#recognizer = recognizer;
    recognizer.setWords(true); // To be told when each was said
    recognizer.on('result', ({ result: { text, result: words } }) => {
      if (run !== this.#run || !this.#since) return;
      this.speaking = false;
      const note = noteIn(text);
      if (note === null) return;
      const { start } = words.findLast((word) => NOTE_PHRASES.has(word.word));
      if (start < this.#since.given) return; // Said before a pause
      onNote(note, this.#since.at + (start - this.#since.given) * 1000);
    });
    recognizer.on('partialresult', ({ result }) => {
      if (run === this.#run && this.#since) this.speaking = result.partial !== '';
    });
    const capture = new AudioWorkletNode(context, 'capture', {
      numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit',
    });
    capture.port.onmessage = ({ data }) => {
      if (run !== this.#run || this.#paused) return;
      const seconds = data.length / RATE;
      this.#since ??= { given: this.#given, at: performance.now() - seconds * 1000 };
      this.#given += seconds;
      recognizer.acceptWaveformFloat(data, RATE);
    };
    const source = context.createMediaStreamSource(stream);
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
