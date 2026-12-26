// The ear training screen. It plays something, and asks what it was. The answer can be said, or
// given with a button, a key or, on some tracks, by typing it. See ear-tracks.js for what is asked.

import { inputProblem } from './devices.js';
import { TRACKS } from './ear-tracks.js';
import { after } from './higher-lower.js';
import { LevelMeter } from './level-meter.js';
import { findSound } from './sounds.js';
import { WordListener } from './speech.js';
import { picture } from './toolbar.js';
import { Speaker, findVoice } from './voice.js';
import { VOICES } from './voices/index.js';

const $ = (id) => document.getElementById(id);

const NOTE_MS = 1100; // How long a note sounds
const GAP_MS = 200; // Between one thing heard and the next
const PAUSE_MS = 700; // Before going on to other notes
const CHORD_MS = 2200; // How long a chord does

const STOPPED = Symbol('stopped');

export class EarTrainingView {
  #player;
  #store;
  #speaker;
  #sound = findSound('piano');
  #track = TRACKS['ear-notes'];
  #buttons = new Map(); // By answer
  #listener = new WordListener();
  #meter = new LevelMeter($('ear-level'));
  #run = 0; // Goes up on every start and stop, so that a round can tell it is over
  #running = false;
  #timers = [];
  #hearing = 0; // Goes up when what is playing has been answered, so that it can tell
  #respond = null; // Takes the answer, or null to hear it again, while one is awaited
  #score = { level: 1, right: 0, wrong: 0 };
  #count = { right: 0, all: 0 };

  /** store has level() and setLevel(level), to keep it, and openTrack(id), to go to another. */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
    this.#speaker = new Speaker(player);
    $('ear-track').append(...Object.entries(TRACKS).map(([id, { title }]) => new Option(title, id)));
    $('ear-track').addEventListener('change', () => store.openTrack($('ear-track').value));
    $('ear-voice').append(...VOICES.map(({ id, name }) => new Option(name, id)));
    $('ear-voice').addEventListener('change', () => this.#speaker.prepare(this.#voice).catch(() => {}));
    $('ear-again').addEventListener('click', () => this.#respond?.(null));
    $('ear-start').addEventListener('click', () => (this.#running ? this.#stop() : this.#practise()));
    $('ear-typed').addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || !this.#respond || !$('ear-typed').value.trim()) return;
      const answer = this.#track.typed($('ear-typed').value);
      if (answer === null) this.#say(`There is no ${$('ear-typed').value.trim()} here. What type of chord is it?`);
      else this.#respond(answer);
      $('ear-typed').value = '';
    });
    window.addEventListener('keydown', (event) => {
      if (!this.#respond || event.repeat || event.ctrlKey || event.target.matches('select, input') || document.querySelector('dialog[open]')) return;
      const answer = this.#track.keys[event.key];
      if (!answer) return;
      event.preventDefault();
      this.#respond(answer);
    });
    this.#stop();
  }

  get #voice() {
    return findVoice($('ear-voice').value);
  }

  /** Opens a track, by its id. saved is the input device to use. */
  open(id, saved) {
    this.#track = TRACKS[id];
    const { answers, typed } = this.#track;
    $('ear-track').value = id;
    $('ear-typed').hidden = !typed;
    $('ear-typed').value = '';
    this.#buttons = new Map(answers.map(({ id: answer, name, title: key, picture: path }) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', title: key ?? '' });
      button.append(...(path ? [picture(path)] : []), name);
      button.addEventListener('click', () => this.#respond?.(answer));
      return [answer, button];
    }));
    $('ear-answers').classList.toggle('words', Boolean(typed));
    $('ear-answers').replaceChildren(...this.#buttons.values());
    this.#count = { right: 0, all: 0 };
    this.#stop();
    this.#setScore({ level: this.#store.level(), right: 0, wrong: 0 });
    // If either fails, it is reported when it is needed
    this.#player.prepare(this.#sound).catch(() => {});
    this.#speaker.prepare(this.#voice).catch(() => {});
    this.listen(saved);
  }

  close() {
    this.#stop();
    this.#listener.stop();
    this.#meter.stop();
  }

  /** Starts listening, or changes to another input device. Practice carries on. */
  async listen(saved) {
    this.#meter.stop();
    $('ear-device').textContent = 'Getting ready…';
    try {
      const device = await this.#listener.start(saved, this.#track.words, (answer) => this.#respond?.(answer));
      if (!device) return; // Another start or a stop has taken over
      this.#listener.paused = !this.#respond;
      $('ear-device').textContent = device.label;
      this.#meter.start(this.#listener.input);
    } catch (error) {
      $('ear-device').textContent = error instanceof DOMException
        ? inputProblem(error)
        : 'The speech recognizer could not be started.';
    }
  }

  // ---------- Practice ----------

  async #practise() {
    const run = ++this.#run;
    this.#running = true;
    this.#count = { right: 0, all: 0 };
    $('ear-start').textContent = 'Stop';
    this.#showScore();
    try {
      this.#say('Let’s begin');
      await this.#speak('begin');
      for (;;) {
        await this.#pause(PAUSE_MS);
        await this.#round();
      }
    } catch (error) {
      if (run !== this.#run) return; // Stopped, and perhaps started again
      this.#stop();
      if (error !== STOPPED) this.#say(`Practice could not go on: ${error.message}`);
    }
  }

  #stop() {
    this.#run++;
    this.#running = false;
    this.#respond = null;
    this.#timers.forEach(clearTimeout);
    this.#timers = [];
    this.#player.stop();
    this.#speaker.stop();
    this.#listener.paused = true;
    $('ear-start').textContent = 'Start';
    this.#enable(false);
    this.#mark(null);
    this.#say(this.#track.ask);
  }

  /** Something to hear, from playing it to the right answer. */
  async #round() {
    const question = this.#track.next(this.#score.level);
    this.#mark(null);
    let given = null;
    while (given === null) given = await this.#ask(question);
    const correct = given === question.answer;
    const nameOf = (answer) => this.#track.answers.find(({ id }) => id === answer).name;
    const was = question.about ?? nameOf(question.answer).toLowerCase();
    this.#count = { right: this.#count.right + (correct ? 1 : 0), all: this.#count.all + 1 };
    this.#mark(question.answer);
    this.#say(correct ? `Correct. It was ${was}` : `Incorrect. You answered ${question.about ? nameOf(given) : nameOf(given).toLowerCase()}, and it was ${was}`);
    if (this.#track.grows) this.#setScore(after(this.#score, correct));
    this.#showScore();
    await this.#speak(correct ? 'correct' : 'incorrect');
    if (correct) return;
    // Once more, now that the answer is known
    await this.#pause(GAP_MS);
    await this.#playAll(question);
  }

  /** Plays each sound of a question, calling heard(i) as each starts. */
  async #playAll({ sounds }, heard = () => {}) {
    const hearing = ++this.#hearing;
    for (const [i, notes] of sounds.entries()) {
      await this.#step(this.#player.prepare(this.#sound));
      if (hearing !== this.#hearing) return;
      notes.forEach((note, j) => { this.#player.playOnce(`ear${j}`, note, this.#sound).catch(() => {}); });
      heard(i);
      await this.#pause(notes.length > 1 ? CHORD_MS : NOTE_MS);
      if (hearing !== this.#hearing) return;
      this.#player.stop();
      await this.#pause(GAP_MS);
      if (hearing !== this.#hearing) return;
    }
  }

  /** Plays a question, and waits for an answer, or null to hear it again. It can be given before the end. */
  async #ask(question) {
    this.#say('Listen…');
    let answered;
    const answer = new Promise((resolve) => { answered = resolve; });
    const played = this.#playAll(question, (i) => {
      if (i !== question.from) return;
      this.#respond = answered;
      this.#listener.paused = false;
      this.#enable(true);
      this.#say(this.#track.ask);
      if (this.#track.typed) $('ear-typed').focus();
    });
    const given = await this.#step(Promise.race([answer, played.then(() => answer)]));
    this.#hearing++;
    this.#player.stop();
    this.#respond = null;
    this.#listener.paused = true;
    this.#enable(false);
    return given;
  }

  #speak(phrase) {
    return this.#step(this.#speaker.say(this.#voice, phrase));
  }

  #pause(delay) {
    return this.#step(new Promise((resolve) => { this.#timers.push(setTimeout(resolve, delay)); }));
  }

  /** Waits for one step of a practice, and ends it if it was stopped meanwhile. */
  async #step(promise) {
    const run = this.#run;
    const result = await promise;
    if (run !== this.#run) throw STOPPED;
    return result;
  }

  // ---------- Display ----------

  #say(message) {
    $('ear-message').textContent = message;
  }

  #enable(on) {
    for (const button of this.#buttons.values()) button.disabled = !on;
    $('ear-again').disabled = !on;
  }

  /** Shows which answer was right, or none for null. */
  #mark(right) {
    for (const [answer, button] of this.#buttons) button.classList.toggle('answer', answer === right);
  }

  #setScore(score) {
    if (score.level !== this.#score.level) this.#store.setLevel(score.level);
    this.#score = score;
    this.#showScore();
  }

  #showScore() {
    const { right, all } = this.#count;
    $('ear-score').textContent = all ? `${right} of ${all} correct` : '';
  }
}
