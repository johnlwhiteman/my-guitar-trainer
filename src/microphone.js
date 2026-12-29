import { detectPitch } from './pitch.js';
import { frequencyToMidi, midiToFrequency } from './notes.js';
import { lowestNote } from './instruments.js';
import { openInput } from './devices.js';
import { hearStream } from './input-level.js';
import { Steady } from './steady.js';

const SAMPLES = 4096;
const INTERVAL_MS = 50; // Time between readings
const HOLD_MS = 1500; // Keep showing the last note this long after it fades

/**
 * The lowest pitch to look for, and a sample rate that lets SAMPLES hold
 * enough cycles of it. Basses need a longer listen, so a lower rate.
 */
export function listeningFor(instrument) {
  const minHz = midiToFrequency(lowestNote(instrument) - 3); // Room for drop tunings
  return { minHz, sampleRate: minHz < 45 ? 24000 : 48000 };
}

/** Listens to an input device and reports the pitch it hears. */
export class Microphone {
  #run = 0; // Goes up on every start and stop, so stale async work can tell
  #context = null;
  #stream = null;
  #timer = null;
  #analyser = null;

  /** For level meters: the sound coming in, while started. */
  get input() {
    return this.#analyser;
  }

  /**
   * onReading gets { midi, frequency } (midi is fractional), or null when quiet.
   * onLost is called when the device disappears while in use.
   * Resolves to the device in use, or null if stopped before it was ready.
   */
  async start(saved, instrument, { onReading, onLost }) {
    this.stop();
    const run = this.#run;
    const { device, stream } = await openInput(saved);
    if (run !== this.#run) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }

    this.#stream = stream;
    stream.getAudioTracks()[0].addEventListener('ended', () => {
      if (run === this.#run) onLost();
    });

    const { minHz, sampleRate } = listeningFor(instrument);
    this.#context = new AudioContext({ sampleRate });
    const analyser = new AnalyserNode(this.#context, { fftSize: SAMPLES });
    hearStream(this.#context, stream).connect(analyser);
    this.#analyser = analyser;

    const samples = new Float32Array(SAMPLES);
    const steady = new Steady();
    let lastHeard = null;
    this.#timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const heard = detectPitch(samples, sampleRate, minHz);
      const now = performance.now();
      if (heard === null) {
        if (lastHeard !== null && now - lastHeard > HOLD_MS) {
          lastHeard = null;
          steady.reset();
          onReading(null);
        }
        return;
      }
      lastHeard = now;
      const midi = steady.push(frequencyToMidi(heard), now);
      if (midi !== null) onReading({ midi, frequency: midiToFrequency(midi) });
    }, INTERVAL_MS);
    return device;
  }

  stop() {
    this.#run++;
    clearInterval(this.#timer);
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#context?.close();
    this.#stream = this.#context = this.#timer = this.#analyser = null;
  }
}
