// Records an input device, and passes the sound on as it comes in.

import { openInput } from './devices.js';
import { hearStream } from './input-level.js';

export class Recorder {
  #run = 0; // Goes up on every start and stop, so stale async work can tell
  #context = null;
  #stream = null;

  /**
   * onSound gets blocks of a tenth of a second of samples, rate of them a second, and
   * onLost is called if the device disappears. Resolves to { device, input }, input being an
   * AnalyserNode for a level meter, or to null if stopped before it was ready.
   */
  async start(saved, rate, { onSound, onLost }) {
    this.stop();
    const run = this.#run;
    const { device, stream } = await openInput(saved);
    const context = new AudioContext({ sampleRate: rate });
    const end = () => {
      stream.getTracks().forEach((t) => t.stop());
      context.close();
    };
    try {
      await context.audioWorklet.addModule(new URL('capture-worklet.js', import.meta.url));
    } catch (error) {
      end();
      throw error;
    }
    if (run !== this.#run) {
      end();
      return null;
    }
    this.#stream = stream;
    this.#context = context;
    stream.getAudioTracks()[0].addEventListener('ended', () => { if (run === this.#run) onLost(); });
    const source = hearStream(context, stream);
    const input = new AnalyserNode(context, { fftSize: 2048 });
    const capture = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    capture.port.onmessage = ({ data }) => { if (run === this.#run) onSound(data); };
    source.connect(input);
    source.connect(capture);
    return { device, input };
  }

  stop() {
    this.#run++;
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#context?.close();
    this.#stream = this.#context = null;
  }
}
