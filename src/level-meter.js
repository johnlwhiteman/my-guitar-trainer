// A row of LEDs showing how loud a sound is.

const LEDS = 12;
const DB_PER_LED = 5; // So the row covers -60 dB to full volume
const FALL_DB = 1.2; // How far the row may drop per frame, for a smooth fall

export class LevelMeter {
  #leds;
  #analyser = null;
  #samples = null;
  #shown = -Infinity;
  #frame = 0;

  constructor(container) {
    container.classList.add('leds');
    container.setAttribute('aria-hidden', 'true');
    this.#leds = Array.from({ length: LEDS }, () => container.appendChild(document.createElement('span')));
  }

  /** Follows the sound reaching an AnalyserNode. */
  start(analyser) {
    this.stop();
    this.#analyser = analyser;
    this.#samples = new Float32Array(analyser.fftSize);
    this.#update();
  }

  stop() {
    cancelAnimationFrame(this.#frame);
    this.#analyser = null;
    this.#draw(-Infinity);
  }

  #update = () => {
    this.#analyser.getFloatTimeDomainData(this.#samples);
    let peak = 0;
    for (const s of this.#samples) peak = Math.max(peak, Math.abs(s));
    this.#draw(Math.max(20 * Math.log10(peak), this.#shown - FALL_DB));
    this.#frame = requestAnimationFrame(this.#update);
  };

  #draw(decibels) {
    this.#shown = decibels;
    this.#leds.forEach((led, i) => led.classList.toggle('lit', decibels > (i - LEDS) * DB_PER_LED));
  }
}
