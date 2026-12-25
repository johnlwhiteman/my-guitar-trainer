// Runs the onset detector on the audio thread, where timing is exact.

import { OnsetDetector } from './onset.js';

registerProcessor('onsets', class extends AudioWorkletProcessor {
  #detector = new OnsetDetector();

  process([input]) {
    if (input[0] && this.#detector.push(input[0], currentTime, sampleRate)) this.port.postMessage(currentTime);
    return true;
  }
});
