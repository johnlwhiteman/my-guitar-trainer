// The ear training screen. Practice plays notes without showing them, to be named
// aloud or by pressing them, and speaks everything needed to follow it with eyes
// closed. When it is not running, the screen shows the note it hears.

import { inputProblem } from './devices.js';
import { LevelMeter } from './level-meter.js';
import { bothNames } from './note-words.js';
import { showStats } from './practice-stats-view.js';
import { findSound } from './sounds.js';
import { NoteListener } from './speech.js';
import { Speaker, findVoice } from './voice.js';
import { VOICES } from './voices/index.js';

const $ = (id) => document.getElementById(id);

const MIDDLE_C = 60; // Notes are played in the octave above it
const NOTE_MS = 1500; // How long a note sounds, and is not listened over
const WAIT_MS = 3000; // For an answer, once the note is over
const BEHIND_MS = 800; // How far behind the recogniser may be, so that an answer just begun is noticed
const SPEAKING_MS = 2000; // To finish an answer already begun
const GAP_MS = 250; // Between one thing heard and the next
const PAUSE_MS = 900; // Before going on to the next note
const TRIES = 3;

const STOPPED = Symbol('stopped');

export class EarTrainingView {
  #player;
  #speaker;
  #sound = findSound('piano');
  #listener = new NoteListener();
  #meter = new LevelMeter($('ear-level'));
  #buttons;
  #run = 0; // Goes up on every start and stop, so that a practice can tell it is over
  #running = false;
  #timers = [];
  #respond = null; // Takes the answer, while one is awaited

  constructor(player) {
    this.#player = player;
    this.#speaker = new Speaker(player);
    const notes = Array.from({ length: 12 }, (_, note) => note);
    $('ear-reference').append(new Option('None', ''), ...notes.map((note) => new Option(bothNames(note), note)));
    $('ear-voice').append(...VOICES.map(({ id, name }) => new Option(name, id)));
    $('ear-voice').addEventListener('change', () => this.#speaker.prepare(this.#voice).catch(() => {}));
    this.#buttons = notes.map((note) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: bothNames(note) });
      button.addEventListener('click', () => this.#respond?.(note, performance.now()));
      return button;
    });
    $('ear-notes').append(...this.#buttons);
    $('ear-start').addEventListener('click', () => (this.#running ? this.#stop() : this.#practise()));
    this.#stop();
  }

  get #voice() {
    return findVoice($('ear-voice').value);
  }

  /** saved is the input device to use. */
  open(saved) {
    this.#stop();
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

  /** Starts listening, or changes to another input device. A practice carries on. */
  async listen(saved) {
    this.#meter.stop();
    $('ear-device').textContent = 'Getting ready…';
    $('ear-start').disabled = !this.#running;
    try {
      const device = await this.#listener.start(saved, (note, at) => this.#heard(note, at));
      if (!device) return; // Another start or a stop has taken over
      $('ear-device').textContent = device.label;
      this.#meter.start(this.#listener.input);
    } catch (error) {
      $('ear-device').textContent = error instanceof DOMException
        ? inputProblem(error)
        : 'The speech recogniser could not be started.';
    }
    $('ear-start').disabled = false; // Notes can be pressed even if they cannot be heard
  }

  #heard(note, at) {
    if (this.#running) this.#respond?.(note, at);
    else this.#show(note);
  }

  // ---------- Practice ----------

  async #practise() {
    const run = ++this.#run;
    this.#running = true;
    this.#listener.paused = true; // Except while an answer is awaited
    $('ear-start').textContent = 'Stop';
    $('ear-stats').replaceChildren();
    try {
      await this.#introduce();
      const rounds = [];
      for (let note = null; ;) {
        note = anotherNote(note);
        rounds.push(await this.#round(note));
        showStats($('ear-stats'), rounds);
        await this.#pause(PAUSE_MS);
        await this.#say('next');
        await this.#pause(GAP_MS);
      }
    } catch (error) {
      if (run !== this.#run) return; // Stopped, and perhaps started again
      this.#stop();
      if (error !== STOPPED) $('ear-message').textContent = `Practice could not go on: ${error.message}`;
    }
  }

  #stop() {
    this.#run++;
    this.#running = false;
    this.#respond = null;
    this.#clearTimers();
    this.#player.stop();
    this.#speaker.stop();
    this.#listener.paused = false;
    $('ear-start').textContent = 'Start';
    this.#enableNotes(false);
    this.#show(null, 'Say a note, or press Start');
  }

  async #introduce() {
    const reference = $('ear-reference').value;
    if (reference !== '') {
      const note = Number(reference);
      this.#show(note, 'Reference note');
      for (let time = 0; time < 2; time++) {
        await this.#say(`reference ${note}`);
        await this.#pause(GAP_MS);
        await this.#play(note);
        await this.#pause(GAP_MS);
      }
    }
    this.#show(null, "Let's begin");
    await this.#say('begin');
    await this.#pause(GAP_MS);
  }

  /** One note, from playing it to giving it away. */
  async #round(note) {
    const answers = [];
    let right = false;
    while (!right && answers.length < TRIES) {
      this.#show(null, `Which note is it? Try ${answers.length + 1} of ${TRIES}`);
      $('ear-heard').textContent = '?';
      const answer = await this.#ask(note);
      answers.push(answer);
      right = answer?.note === note;
      if (right) {
        this.#show(note, 'Correct');
        await this.#say('correct');
      } else if (answer) {
        this.#show(null, `Incorrect. You answered ${bothNames(answer.note)}`);
        await this.#say('incorrect');
      }
      await this.#pause(GAP_MS);
    }
    this.#show(note, right ? 'Correct' : `It was ${bothNames(note)}`);
    await this.#say(String(note));
    await this.#pause(GAP_MS);
    await this.#play(note);
    return { note, answers };
  }

  /** Plays a note and waits for an answer: { note, seconds }, or null if there is none. */
  async #ask(note) {
    await this.#strike(note);
    const began = performance.now();
    this.#enableNotes(true);
    const answer = await this.#step(new Promise((resolve) => {
      this.#respond = (named, at) => resolve({ note: named, seconds: Math.max(0, at - began) / 1000 });
      this.#later(NOTE_MS, () => {
        this.#player.stop();
        this.#listener.paused = false;
      });
      this.#later(NOTE_MS + WAIT_MS + BEHIND_MS, () => {
        if (this.#listener.speaking) this.#later(SPEAKING_MS, () => resolve(null));
        else resolve(null);
      });
    }));
    this.#respond = null;
    this.#clearTimers();
    this.#listener.paused = true;
    this.#player.stop();
    this.#enableNotes(false);
    return answer;
  }

  /** Plays a note, and waits until it is over. */
  async #play(note) {
    await this.#strike(note);
    await this.#pause(NOTE_MS);
    this.#player.stop();
  }

  #strike(note) {
    return this.#step(this.#player.playOnce('ear', MIDDLE_C + note, this.#sound));
  }

  #say(phrase) {
    return this.#step(this.#speaker.say(this.#voice, phrase));
  }

  #pause(delay) {
    return this.#step(new Promise((resolve) => { this.#later(delay, resolve); }));
  }

  /** Waits for one step of a practice, and ends it if it was stopped meanwhile. */
  async #step(promise) {
    const run = this.#run;
    const result = await promise;
    if (run !== this.#run) throw STOPPED;
    return result;
  }

  #later(delay, action) {
    this.#timers.push(setTimeout(action, delay));
  }

  #clearTimers() {
    this.#timers.forEach(clearTimeout);
    this.#timers = [];
  }

  // ---------- Display ----------

  #show(note, message) {
    $('ear-heard').textContent = note === null ? '–' : bothNames(note);
    if (message) $('ear-message').textContent = message;
    this.#buttons.forEach((button, i) => button.classList.toggle('current', i === note));
  }

  #enableNotes(on) {
    for (const button of this.#buttons) button.disabled = !on;
  }
}

/** Any note but the last one, which would be too easy. */
function anotherNote(last) {
  if (last === null) return Math.floor(Math.random() * 12);
  return (last + 1 + Math.floor(Math.random() * 11)) % 12;
}
