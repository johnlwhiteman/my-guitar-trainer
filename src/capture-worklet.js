// Passes incoming sound on from the audio thread, in blocks of a tenth of a second.

registerProcessor('capture', class extends AudioWorkletProcessor {
  #block = new Float32Array(sampleRate / 10);
  #filled = 0;

  process([input]) {
    for (const sample of input[0] ?? []) {
      this.#block[this.#filled++] = sample;
      if (this.#filled === this.#block.length) {
        this.port.postMessage(this.#block);
        this.#filled = 0;
      }
    }
    return true;
  }
});
