import { openInput } from './devices.js';
import { hearStream } from './input-level.js';

/** Listens to an input device for claps, knocks and strums. */
export class TapListener {
  #run = 0; // Goes up on every start and stop, so stale async work can tell
  #context = null;
  #stream = null;

  /**
   * onTap gets the time of each one in seconds, on the clock of performance.now().
   * Resolves to an AnalyserNode for a level meter, or null if stopped meanwhile.
   */
  async start(saved, onTap) {
    this.stop();
    const run = this.#run;
    const { stream } = await openInput(saved);
    const context = new AudioContext();
    try {
      await context.audioWorklet.addModule(new URL('onset-worklet.js', import.meta.url));
    } finally {
      if (run !== this.#run) {
        stream.getTracks().forEach((t) => t.stop());
        context.close();
      } else {
        this.#stream = stream;
        this.#context = context;
      }
    }
    if (run !== this.#run) return null;

    const source = hearStream(context, stream);
    const analyser = new AnalyserNode(context, { fftSize: 2048 });
    const onsets = new AudioWorkletNode(context, 'onsets', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    onsets.port.onmessage = ({ data }) => {
      if (run === this.#run) onTap(performance.now() / 1000 - (context.currentTime - data));
    };
    source.connect(analyser);
    source.connect(onsets);
    return analyser;
  }

  stop() {
    this.#run++;
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#context?.close();
    this.#stream = this.#context = null;
  }
}
