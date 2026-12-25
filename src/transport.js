// A transport, like the one on a tape machine: play either way, pause, stop and
// loop, and settings for going up in speed with every loop. It plays
// anything given as steps, so it can be used wherever something is played.

import { makeStepper } from './stepper.js';
import { Clicker, MAX_BPM, MIN_BPM } from './metronome.js';
import { MetronomePanel } from './metronome-panel.js';
import { TabPlayer } from './tab-player.js';

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const PLAY = icon('M6 4 L20 12 L6 20 Z');
const PLAY_BACKWARDS = icon('M18 4 L4 12 L18 20 Z');
const PAUSE = icon('M6 4 H10 V20 H6 Z M14 4 H18 V20 H14 Z');
const STOP = icon('M5 5 H19 V19 H5 Z');
const LOOP = `<svg viewBox="0 0 24 24" class="drawn" aria-hidden="true">
  <path d="M4 12 V10 A4 4 0 0 1 8 6 H19 M15.5 2.5 L19 6 L15.5 9.5 M20 12 V14 A4 4 0 0 1 16 18 H5 M8.5 14.5 L5 18 L8.5 21.5"/></svg>`;

const stepper = (id, label, min, max) => `
  <div class="stepper" role="group" aria-labelledby="${id}-label">
    <label for="${id}" id="${id}-label">${label}</label>
    <button type="button" id="${id}-down" aria-label="${label}: less">−</button>
    <input type="number" id="${id}" min="${min}" max="${max}" step="1" value="${min}">
    <button type="button" id="${id}-up" aria-label="${label}: more">+</button>
  </div>`;

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export class Transport {
  #source;
  #player;
  #parts = {};
  #metronome;
  #state = 'stopped'; // Or 'playing' or 'paused'
  #backwards = false;
  #loop = false;
  #rising = false;
  #rise = { from: 100, by: 5, percent: false, to: 160 };
  #fromChosen = false; // Until it is, it follows the speed
  #at = { index: 0, column: null, bpm: 0 }; // The step heard last, and the speed it was at
  #steps = []; // Of this time through
  #bpm = 100;
  #showBpm;
  #showRise = {};

  /**
   * id goes before the ids of its parts, so that a page can have several. source
   * has steps(backwards), as from tab-steps.js; start(backwards), how far into a bar
   * they begin; sound(); metronome, to load() and save(settings) of it; and
   * to be told of things, onStep(column), with null once stopped;
   * onBpm(bpm), when it is changed here; onRange(), when range
   * is; and onProblem(message).
   */
  constructor(container, id, player, source) {
    this.#source = source;
    const clicker = new Clicker(player.context, player.output);
    this.#player = new TabPlayer(player, clicker, {
      onStep: (column, index, steps) => {
        this.#at = { ...this.#at, index, column };
        this.#steps = steps;
        this.#showPosition();
        source.onStep(column);
      },
      onPass: (bpm) => {
        this.#at.bpm = bpm;
        this.#showPosition();
      },
      onBeat: (beat) => this.#metronome.showBeat(beat),
      onEnd: () => this.#stopped(),
    });

    container.classList.add('transport');
    container.innerHTML = `
      <div class="screen">
        <span data-part="time"></span><span data-part="speed"></span>
        <div class="track"><div data-part="progress"></div></div>
      </div>
      <div class="keys">
        <button type="button" data-part="stop" title="Stop" aria-label="Stop">${STOP}</button>
        <button type="button" data-part="backwards"></button>
        <button type="button" data-part="play"></button>
        <button type="button" data-part="loop" title="Loop" aria-label="Loop" aria-pressed="false">${LOOP}</button>
        ${stepper(`${id}-bpm`, 'BPM', MIN_BPM, MAX_BPM)}
      </div>
      <div class="rise">
        <button type="button" data-part="rise" aria-pressed="false">Incrementer</button>
        <fieldset data-part="riseSettings" disabled>
          ${stepper(`${id}-rise-from`, 'From', MIN_BPM, MAX_BPM)}
          ${stepper(`${id}-rise-by`, 'By', 1, 100)}
          <select data-part="unit" aria-label="Unit"><option value="bpm">BPM</option><option value="percent">%</option></select>
          ${stepper(`${id}-rise-to`, 'To', MIN_BPM, MAX_BPM)}
        </fieldset>
      </div>
      <div class="rise with-face" id="${id}-metronome"></div>`;
    this.#metronome = new MetronomePanel(document.getElementById(`${id}-metronome`), clicker, source.metronome, () => this.#player.now());
    for (const part of container.querySelectorAll(`:not([id="${id}-metronome"] *)[data-part]`)) this.#parts[part.dataset.part] = part;

    this.#parts.play.addEventListener('click', () => this.#press(false));
    this.#parts.backwards.addEventListener('click', () => this.#press(true));
    this.#parts.stop.addEventListener('click', () => this.stop());
    this.#parts.loop.addEventListener('click', () => this.#setLoop(!this.#loop));
    this.#parts.rise.addEventListener('click', () => this.#setRising(!this.#rising));
    this.#showBpm = makeStepper(`${id}-bpm`, (bpm) => {
      this.bpm = bpm;
      source.onBpm(bpm);
    });
    this.#showRise = Object.fromEntries(['from', 'by', 'to'].map((part) => [part, makeStepper(`${id}-rise-${part}`, (value) => {
      if (part === 'from') this.#fromChosen = true;
      this.#setRise(part, value);
    })]));
    for (const part of ['from', 'by', 'to']) this.#setRise(part, this.#rise[part]);
    this.#parts.unit.addEventListener('change', () => { this.#rise.percent = this.#parts.unit.value === 'percent'; });
    this.#show();
  }

  get playing() {
    return this.#state === 'playing';
  }

  /** The speeds it goes through, as { from, to }, if it goes up, or null. */
  get range() {
    return this.#rising && this.#rise.to > this.#rise.from ? { from: this.#rise.from, to: this.#rise.to } : null;
  }

  /** The speed chosen. Can change while playing. */
  set bpm(bpm) {
    this.#showBpm(bpm);
    if (bpm === this.#bpm) return;
    this.#bpm = bpm; // First, as what follows may lead back here
    if (!this.#fromChosen) this.#setRise('from', bpm);
    if (this.#state !== 'stopped') this.#at.bpm = bpm;
    this.#player.setSpeed(bpm);
    this.#showPosition();
  }

  /** The signature that the metronome counts by. */
  set signature(signature) {
    this.#metronome.signature = signature;
  }

  /** Plays, or pauses, in the direction used last. */
  toggle() {
    this.#press(this.#backwards);
  }

  stop() {
    this.#player.stop();
    this.#stopped();
  }

  #press(backwards) {
    if (this.playing && backwards === this.#backwards) this.#pause();
    else this.#play(backwards);
  }

  #play(backwards) {
    const steps = this.#source.steps(backwards);
    if (!this.#metronome.pattern && steps.every(({ notes }) => notes.length === 0)) {
      this.stop();
      this.#source.onProblem('There are no notes to play');
      return;
    }
    let from = null;
    if (this.#state !== 'stopped') {
      const { index, column, bpm } = this.#at;
      // The same place, even if the way there has changed
      const same = steps[index]?.column === column ? index : steps.findIndex((step) => step.column === column);
      from = { index: Math.max(0, same), bpm };
    }
    this.#backwards = backwards;
    this.#state = 'playing';
    this.#show();
    this.#player.start(() => ({
      steps: this.#source.steps(this.#backwards),
      start: this.#source.start(this.#backwards),
      metronome: this.#metronome.pattern,
      sound: this.#source.sound(),
      bpm: this.#bpm,
      loop: this.#loop,
      rise: this.#rising ? this.#rise : null,
    }), from).catch((error) => {
      this.stop();
      this.#source.onProblem(`The recording could not be played: ${error.message}`);
    });
  }

  #pause() {
    this.#player.stop();
    this.#metronome.showBeat(null);
    this.#state = 'paused';
    this.#show();
  }

  #stopped() {
    this.#state = 'stopped';
    this.#metronome.showBeat(null);
    this.#at = { index: 0, column: null, bpm: 0 };
    this.#steps = [];
    this.#show();
    this.#source.onStep(null);
  }

  #setLoop(on) {
    this.#loop = on;
    if (!on && this.#rising) this.#setRising(false); // It would never get any faster
    this.#show();
  }

  #setRise(part, value) {
    this.#rise[part] = value;
    this.#showRise[part](value);
    this.#showPosition();
    if (this.#rising) this.#source.onRange();
  }

  #setRising(on) {
    this.#rising = on;
    if (on) this.#loop = true; // It gets faster with every loop
    this.#show();
    this.#source.onRange();
  }

  // ---------- Display ----------

  #show() {
    const { play, backwards, loop, rise, riseSettings } = this.#parts;
    const key = (button, pressed, way, still) => {
      button.innerHTML = pressed ? PAUSE : still;
      button.title = pressed ? 'Pause' : way;
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(pressed));
    };
    key(play, this.playing && !this.#backwards, 'Play', PLAY);
    key(backwards, this.playing && this.#backwards, 'Play Backwards', PLAY_BACKWARDS);
    loop.setAttribute('aria-pressed', String(this.#loop));
    rise.setAttribute('aria-pressed', String(this.#rising));
    riseSettings.disabled = !this.#rising;
    this.#metronome.running = this.playing;
    this.#showPosition();
  }

  #showPosition() {
    const bpm = this.#at.bpm || (this.#rising ? this.#rise.from : this.#bpm);
    const beatsIn = (steps) => steps.reduce((sum, { beats }) => sum + beats, 0);
    const total = beatsIn(this.#steps);
    const done = beatsIn(this.#steps.slice(0, this.#at.index));
    this.#parts.time.textContent = `${clock((done * 60) / bpm)} / ${clock(Math.ceil((total * 60) / bpm))}`;
    this.#parts.speed.textContent = `${bpm} BPM`;
    this.#metronome.bpm = bpm;
    this.#parts.progress.style.width = `${total ? (beatsIn(this.#steps.slice(0, this.#at.index + 1)) / total) * 100 : 0}%`;
  }
}
