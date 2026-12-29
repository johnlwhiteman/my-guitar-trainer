// A transport, like the one on a tape machine: play either way, pause, stop and
// loop, and settings for going up in speed with every loop. It plays
// anything given as steps, so it can be used wherever something is played.

import { makeStepper } from './stepper.js';
import { Clicker, MAX_BPM, MIN_BPM } from './metronome.js';
import { MetronomePanel } from './metronome-panel.js';
import { TabPlayer, beatsBefore, stepAt } from './tab-player.js';

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const PLAY = icon('M6 4 L20 12 L6 20 Z');
const PLAY_BACKWARDS = icon('M18 4 L4 12 L18 20 Z');
const PAUSE = icon('M6 4 H10 V20 H6 Z M14 4 H18 V20 H14 Z');
const STOP = icon('M5 5 H19 V19 H5 Z');
const LOOP = `<svg viewBox="0 0 24 24" class="drawn" aria-hidden="true">
  <path d="M4 12 V10 A4 4 0 0 1 8 6 H19 M15.5 2.5 L19 6 L15.5 9.5 M20 12 V14 A4 4 0 0 1 16 18 H5 M8.5 14.5 L5 18 L8.5 21.5"/></svg>`;

const CLOSE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg>`;

const GEAR = `<svg viewBox="0 0 24 24" class="drawn gear" aria-hidden="true"><circle cx="12" cy="12" r="2.8"/><circle cx="12" cy="12" r="6.6"/><path class="teeth" d="M12 5.4V3M12 21V18.6M5.4 12H3M21 12H18.6M7.3 7.3L5.6 5.6M18.4 18.4L16.7 16.7M7.3 16.7L5.6 18.4M18.4 5.6L16.7 7.3"/></svg>`;

const METRONOME = `<svg viewBox="0 0 24 24" class="drawn" aria-hidden="true"><path d="M9 3.5H15L19 20.5H5ZM6.3 15.5H17.7M12 15.5L17.5 5.5"/></svg>`;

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
  #wait = { count: 0, unit: 'beats' }; // Before it starts
  #showWait;
  #rise = { from: 100, by: 5, percent: false, to: 160 };
  #fromChosen = false; // Until it is, it follows the speed
  #at = { index: 0, column: null, bpm: 0 }; // The step heard last, and the speed it was at
  #steps = []; // Of this time through
  #length = 0; // In beats, for while it is not playing
  #bpm = 100;
  #showBpm;
  #showRise = {};

  /**
   * id goes before the ids of its parts, so that a page can have several. source
   * has steps(backwards), as from tab-steps.js; start(backwards), how far into a bar
   * they begin; sound(); metronome, to load() and save(settings) of it; wait, the same for
   * the pause before starting, { count, unit }; and
   * to be told of things, onStep(column, { index, steps, bpm }), with null once stopped;
   * onBpm(bpm), when it is changed here; onRange(), when range
   * is; and onProblem(message). row puts it all in one row, with its settings in a box that drops down.
   */
  constructor(container, id, player, source, { row = false } = {}) {
    this.#source = source;
    const clicker = new Clicker(player.context, player.output);
    this.#player = new TabPlayer(player, clicker, {
      onStep: (column, index, steps) => {
        this.#at = { ...this.#at, index, column };
        this.#steps = steps;
        this.#showPosition();
        source.onStep(column, { index, steps, bpm: this.#at.bpm || this.bpm });
      },
      onPass: (bpm) => {
        this.#at.bpm = bpm;
        this.#showPosition();
        this.#showPace(bpm);
      },
      onBeat: (beat) => this.#metronome.showBeat(beat),
      onWait: (left) => { this.#parts.time.textContent = `Starting in ${left}`; },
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
        <button type="button" data-part="tick" title="Metronome" aria-label="Metronome" aria-pressed="false">${METRONOME}</button>
        <div class="speed">
          ${stepper(`${id}-bpm`, 'BPM', MIN_BPM, MAX_BPM)}
          <div class="slide"><input type="range" data-part="slider" min="${MIN_BPM}" max="${MAX_BPM}" step="1" aria-label="BPM"></div>
        </div>
      </div>
      <div class="rise wait">
        ${stepper(`${id}-wait`, 'Pause before Starting', 0, 60)}
        <select data-part="waitUnit" aria-label="Unit"><option value="beats">Beats</option><option value="seconds">Seconds</option></select>
      </div>
      <div class="rise">
        <label class="tick"><input type="checkbox" data-part="rise"> Trainer</label>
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
    this.#parts.tick.addEventListener('click', () => this.#metronome.toggle());
    this.#metronome.watch((on) => this.#parts.tick.setAttribute('aria-pressed', String(on)));
    this.#parts.rise.addEventListener('change', () => this.#setRising(this.#parts.rise.checked));
    const change = (bpm) => {
      if (bpm === this.#bpm && this.#at.bpm) this.#player.setSpeed(bpm); // Back from where it had gone up to
      this.bpm = bpm;
      source.onBpm(bpm);
    };
    const { slider } = this.#parts;
    slider.addEventListener('input', () => change(Number(slider.value)));
    // It is under the number while either has the focus
    const speed = slider.closest('.speed');
    speed.addEventListener('focusin', ({ target }) => { if (target.matches('input')) speed.classList.add('open'); });
    speed.addEventListener('focusout', ({ relatedTarget }) => { if (!speed.contains(relatedTarget)) speed.classList.remove('open'); });
    speed.addEventListener('keydown', ({ key, target }) => { if (key === 'Enter' || key === 'Escape') target.blur(); });
    const showNumber = makeStepper(`${id}-bpm`, change);
    this.#showBpm = (bpm) => {
      showNumber(bpm);
      slider.value = bpm;
    };
    this.#showWait = makeStepper(`${id}-wait`, (count) => this.#setWait({ count }));
    this.#parts.waitUnit.addEventListener('change', () => this.#setWait({ unit: this.#parts.waitUnit.value }));
    this.#showRise = Object.fromEntries(['from', 'by', 'to'].map((part) => [part, makeStepper(`${id}-rise-${part}`, (value) => {
      if (part === 'from') this.#fromChosen = true;
      this.#setRise(part, value);
    })]));
    for (const part of ['from', 'by', 'to']) this.#setRise(part, this.#rise[part]);
    this.#parts.unit.addEventListener('change', () => { this.#rise.percent = this.#parts.unit.value === 'percent'; });
    if (row) this.#putInRow(container, id);
    this.#show();
  }

  get playing() {
    return this.#state === 'playing';
  }

  /** Turns looping on or off, as its button does. */
  set looping(on) {
    this.#setLoop(on);
  }

  /** Changes the speed by some beats a minute, as far as it goes. */
  faster(by) {
    this.bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, this.#bpm + by));
  }

  get looping() {
    return this.#loop;
  }

  /** The speeds it goes through, as { from, to }, if it goes up, or null. */
  get range() {
    return this.#rising && this.#rise.to > this.#rise.from ? { from: this.#rise.from, to: this.#rise.to } : null;
  }

  /** The same to be shown: while it is going up, only the speed that it is at now. */
  get pace() {
    const { range } = this;
    return range && this.#state !== 'stopped' && this.#at.bpm ? { from: this.#at.bpm, to: this.#at.bpm } : range;
  }

  get bpm() {
    return this.#bpm;
  }

  /** The speed chosen. Can change while playing. */
  set bpm(bpm) {
    if (bpm === this.#bpm) {
      this.#showBpm(this.#at.bpm || bpm); // It may have gone up since
      return;
    }
    this.#showBpm(bpm);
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

  /** To be called when what there is to play has changed, to show how long it takes. */
  measure() {
    this.#length = this.#source.steps(false).reduce((sum, { beats }) => sum + beats, 0);
    this.#showPosition();
  }

  /** To be called when the steps have changed. It goes on from the same moment, whether it is playing or paused. */
  refresh() {
    if (this.playing) this.#player.refresh();
    else if (this.#state === 'paused' && this.#at.column !== null) {
      const steps = this.#source.steps(this.#backwards);
      const index = stepAt(steps, beatsBefore(this.#steps, this.#at.index));
      this.#steps = steps;
      this.#at = { ...this.#at, index, column: steps[index].column };
      this.#showPosition();
      this.#source.onStep(this.#at.column, { index, steps, bpm: this.bpm });
    }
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
    if (this.#state !== 'stopped' && this.#at.column !== null) { // It may have been paused before it began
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
    }), from, this.#wait.count ? { count: this.#wait.count, seconds: this.#wait.unit === 'beats' ? 60 / (from?.bpm || (this.#rising ? this.#rise.from : this.#bpm)) : 1 } : null).catch((error) => {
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
    this.#showPace(this.#bpm);
    this.#source.onStep(null);
  }

  /** Shows the speed that it has gone up to, or again the one that was chosen, once it has stopped. */
  #showPace(bpm) {
    this.#showBpm(bpm);
    if (this.#rising) this.#source.onRange();
  }

  #setWait(changes) {
    this.#wait = { ...this.#wait, ...changes };
    this.#source.wait.save(this.#wait);
    this.#show();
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

  #putInRow(container, id) {
    container.classList.add('in-row');
    const options = Object.assign(document.createElement('div'), { id: `${id}-options`, className: 'drop player-options', popover: 'auto' });
    const close = Object.assign(document.createElement('button'), { type: 'button', className: 'close-options', title: 'Close', innerHTML: CLOSE });
    close.setAttribute('aria-label', close.title);
    close.addEventListener('click', () => options.hidePopover());
    const top = Object.assign(document.createElement('div'), { className: 'options-top' });
    top.append(Object.assign(document.createElement('h3'), { textContent: 'Player Settings' }), close);
    options.addEventListener('beforetoggle', ({ newState }) => { if (newState === 'open') this.#show(); });
    options.append(top, ...container.querySelectorAll(':scope > .rise'));
    const gear = Object.assign(document.createElement('button'), { type: 'button', title: 'Player Settings', innerHTML: GEAR });
    gear.setAttribute('aria-label', gear.title);
    gear.setAttribute('popovertarget', options.id);
    const keys = container.querySelector('.keys');
    keys.querySelector('.speed').before(gear);
    // How far it is, with a bar between that and the end
    const screen = container.querySelector('.screen');
    this.#parts.total = document.createElement('span');
    this.#parts.speed.before(container.querySelector('.track'), this.#parts.total);
    keys.append(screen);
    container.append(options);
  }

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
    rise.checked = this.#rising;
    rise.closest('.transport').classList.toggle('rising', this.#rising); // It then goes at other speeds than the one chosen
    riseSettings.disabled = !this.#rising;
    this.#metronome.follow();
    this.#wait = this.#source.wait.load(); // There may be another player, with the same
    this.#showWait(this.#wait.count);
    this.#parts.waitUnit.value = this.#wait.unit;
    this.#metronome.running = this.playing;
    this.#showPosition();
  }

  #showPosition() {
    const bpm = this.#at.bpm || (this.#rising ? this.#rise.from : this.#bpm);
    const beatsIn = (steps) => steps.reduce((sum, { beats }) => sum + beats, 0);
    const total = this.#steps.length ? beatsIn(this.#steps) : this.#length;
    const done = beatsIn(this.#steps.slice(0, this.#at.index));
    const [now, end] = [clock((done * 60) / bpm), clock(Math.ceil((total * 60) / bpm))];
    if (this.#parts.total) this.#parts.total.textContent = end;
    this.#parts.time.textContent = this.#parts.total ? now : `${now} / ${end}`;
    this.#parts.speed.textContent = `${bpm} BPM`;
    this.#metronome.bpm = bpm;
    this.#parts.progress.style.width = `${this.#steps.length && total ? (beatsIn(this.#steps.slice(0, this.#at.index + 1)) / total) * 100 : 0}%`;
  }
}
