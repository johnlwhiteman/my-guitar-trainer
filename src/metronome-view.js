// The metronome screen: its look, its settings, and tapping a tempo.

import { inputProblem } from './devices.js';
import { DEFAULT_FACE, FACES } from './faces.js';
import { LevelMeter } from './level-meter.js';
import { ACCENTS, MAX_BPM, METERS, MIN_BPM, Metronome, PARTS, defaultAccents, findMeter } from './metronome.js';
import { makeStepper } from './stepper.js';
import { TapListener } from './tap-listener.js';
import { TapTempo } from './tap-tempo.js';

const $ = (id) => document.getElementById(id);

const FLASH_MS = 90; // How long the pad lights up for a tap

const clampBpm = (bpm) => Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)));

export class MetronomeView {
  #metronome;
  #store;
  #settings; // { bpm, meter, accents, parts, face, volume, muted }. accents is kept for each meter
  #face = null;
  #showBpm;
  #frame = 0;
  #beatShown = null;
  #tapping = false;
  #taps = new TapTempo();
  #listener = new TapListener();
  #tapMeter = new LevelMeter($('tap-level'));
  #flashTimer = null;

  /** store has load() and save(settings) for this screen, and input(), the chosen device. */
  constructor(player, store) {
    this.#store = store;
    this.#metronome = new Metronome(player.context, player.output);
    this.#settings = MetronomeView.#clean(store.load());

    $('face-choice').append(...FACES.map(({ id, name }) => new Option(name, id)));
    $('face-choice').addEventListener('change', () => this.#change({ face: $('face-choice').value }));
    $('meter').append(...METERS.map(({ id }) => new Option(id, id)));
    $('parts').append(...PARTS.map(([value, name]) => new Option(name, value)));

    this.#showBpm = makeStepper('bpm', (bpm) => this.#change({ bpm }));
    $('meter').addEventListener('change', () => this.#change({ meter: $('meter').value }));
    $('parts').addEventListener('change', () => this.#change({ parts: Number($('parts').value) }));
    $('metronome-start').addEventListener('click', () => this.#startOrStop());
    $('metronome-mute').addEventListener('click', () => this.#change({ muted: !this.#settings.muted }));
    // Reaching for the volume means wanting to hear it
    $('volume').addEventListener('input', () => this.#change({ volume: Number($('volume').value), muted: false }));
    $('metronome-tap').addEventListener('click', () => this.#setTapping(!this.#tapping));
    $('tap-pad').addEventListener('pointerdown', (event) => {
      if (event.button === 0) this.#tap(event.timeStamp / 1000);
    });
    $('tap-pad').addEventListener('click', (event) => {
      if (event.detail === 0) this.#tap(event.timeStamp / 1000); // The Enter key
    });
    this.#apply();
  }

  /** Fills in anything missing or no longer known. */
  static #clean(saved) {
    const { bpm, meter, accents, parts, face, volume } = saved ?? {};
    return {
      bpm: Number.isFinite(bpm) ? clampBpm(bpm) : 100,
      meter: findMeter(meter).id,
      accents: Object.fromEntries(METERS
        .filter(({ id, beats }) => accents?.[id]?.length === beats && accents[id].every((a) => ACCENTS.includes(a)))
        .map(({ id }) => [id, accents[id]])),
      parts: PARTS.some(([value]) => value === parts) ? parts : 1,
      face: FACES.some((f) => f.id === face) ? face : DEFAULT_FACE,
      volume: volume >= 0 && volume <= 100 ? volume : 80, // Percent
      muted: false, // Never remembered: a silent metronome would look broken
    };
  }

  open() {
    this.#draw();
  }

  close() {
    this.#metronome.stop();
    this.#setTapping(false);
    this.#draw();
  }

  /** The space bar taps while tapping, and otherwise starts and stops. */
  pressSpace(event) {
    if (this.#tapping) this.#tap(event.timeStamp / 1000);
    else this.#startOrStop();
  }

  /** Call when a different input device may have to be used. */
  inputChanged() {
    if (this.#tapping) this.#listen();
  }

  #change(changes) {
    this.#settings = { ...this.#settings, ...changes };
    this.#store.save(this.#settings);
    this.#apply();
  }

  get #accents() {
    const { meter, accents } = this.#settings;
    return accents[meter] ?? defaultAccents(findMeter(meter));
  }

  /** Brings the metronome and the screen in line with the settings. */
  #apply() {
    const { bpm, meter, parts, face, volume, muted } = this.#settings;
    const { Face } = FACES.find((f) => f.id === face);
    Object.assign(this.#metronome, { bpm, parts, accents: this.#accents, volume: muted ? 0 : volume / 100 });
    this.#metronome.setSound(Face.sound).catch(() => {}); // Then it is only silent

    if (!(this.#face instanceof Face)) {
      $('face').replaceChildren();
      this.#face = new Face($('face'));
    }
    this.#showBpm(bpm);
    $('face-choice').value = face;
    $('meter').value = meter;
    $('parts').value = parts;
    $('volume').value = volume;
    $('volume').setAttribute('aria-valuetext', `${volume}%`);
    $('metronome-mute').setAttribute('aria-pressed', String(muted));
    this.#showBeats();
    this.#draw();
  }

  #showBeats() {
    const accents = this.#accents;
    if ($('beats').children.length !== accents.length) {
      $('beats').replaceChildren(...accents.map((_, i) => {
        const button = Object.assign(document.createElement('button'), { type: 'button', className: 'beat', textContent: i + 1 });
        button.addEventListener('click', () => this.#nextAccent(i));
        return button;
      }));
      this.#beatShown = null;
    }
    [...$('beats').children].forEach((button, i) => {
      button.dataset.accent = accents[i];
      button.setAttribute('aria-label', `Beat ${i + 1}, ${accents[i]}`);
      button.title = accents[i][0].toUpperCase() + accents[i].slice(1);
    });
  }

  #nextAccent(beat) {
    const accents = [...this.#accents];
    accents[beat] = ACCENTS[(ACCENTS.indexOf(accents[beat]) + 1) % ACCENTS.length];
    this.#change({ accents: { ...this.#settings.accents, [this.#settings.meter]: accents } });
  }

  #startOrStop() {
    if (this.#metronome.running) this.#metronome.stop();
    else {
      this.#setTapping(false);
      this.#metronome.start();
    }
    this.#draw();
  }

  /** Draws this moment, and keeps going for as long as there is movement. */
  #draw = () => {
    cancelAnimationFrame(this.#frame);
    const { running } = this.#metronome;
    const moment = running ? this.#metronome.now() : null;
    const accents = this.#accents;
    this.#face.show(moment && {
      ...moment,
      parts: this.#settings.parts,
      accent: accents[moment.beat],
      nextBeat: (moment.beat + 1) % accents.length,
      nextAccent: accents[(moment.beat + 1) % accents.length],
    }, this.#settings.bpm);
    const beat = moment?.beat ?? null;
    if (beat !== this.#beatShown) {
      this.#beatShown = beat;
      [...$('beats').children].forEach((button, i) => button.classList.toggle('now', i === beat));
    }
    const [name, picture] = running ? ['Stop', 'M5 5H19V19H5Z'] : ['Start', 'M6 4L20 12L6 20Z'];
    if ($('metronome-start').textContent !== name) {
      $('metronome-start').querySelector('span').textContent = name;
      $('metronome-start').querySelector('path').setAttribute('d', picture);
    }
    if (running) this.#frame = requestAnimationFrame(this.#draw);
  };

  // ---------- Tapping ----------

  #setTapping(on) {
    if (on === this.#tapping) return;
    this.#tapping = on;
    $('metronome-tap').setAttribute('aria-pressed', String(on));
    $('metronome-tap').textContent = on ? 'Done' : 'Tap';
    $('face').hidden = on;
    $('tap-stage').hidden = !on;
    if (on) {
      this.#metronome.stop(); // Or the microphone would hear it and tap along
      this.#draw();
      this.#taps.reset();
      this.#showGuess(null);
      this.#listen();
    } else {
      this.#listener.stop();
      this.#tapMeter.stop();
    }
  }

  async #listen() {
    this.#tapMeter.stop();
    $('tap-mic').textContent = '';
    try {
      const analyser = await this.#listener.start(this.#store.input(), (time) => this.#tap(time));
      if (!analyser) return;
      this.#tapMeter.start(analyser);
      $('tap-mic').textContent = 'The microphone is listening';
    } catch (error) {
      if (this.#tapping) $('tap-mic').textContent = inputProblem(error);
    }
  }

  #tap(time) {
    const guess = this.#taps.add(time);
    this.#showGuess(guess);
    if (guess !== null) this.#change({ bpm: clampBpm(guess) });
    $('tap-pad').classList.add('tapped');
    clearTimeout(this.#flashTimer);
    this.#flashTimer = setTimeout(() => $('tap-pad').classList.remove('tapped'), FLASH_MS);
  }

  #showGuess(guess) {
    $('tap-guess').textContent = guess === null ? '–' : clampBpm(guess);
    if (guess !== null) $('tap-hint').textContent = 'BPM. Keep going to sharpen the guess';
    else if (this.#taps.count > 0) $('tap-hint').textContent = 'Keep going';
    else $('tap-hint').textContent = 'Click here, press the space bar, or clap or play to the beat';
  }
}
