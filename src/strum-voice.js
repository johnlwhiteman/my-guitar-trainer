// Says a strumming pattern while it is played: down, up, and so on, and between those "and", if that is wanted.

import { say } from './notice.js';
import { saysBetween, wordsFor } from './strum-patterns.js';
import { Speaker } from './voice.js';
import { VOICES } from './voices/index.js';

const $ = (id) => document.getElementById(id);

const ENOUGH = 0.42; // Seconds until the next word, for one that is not hurried
// An "and" is drawn out for as long as there is time, right up to the next word, which cuts it off
const DRAWN = [['slow and', 0.5], ['and', 0.27], ['quick and', 0]]; // From so many seconds on
const UNDER = 0.65; // How loud the strums are under it, 1 being as usual
const EARLY = 0.02; // Seconds that a word begins before its stroke, as its vowel is what is heard on the beat
const WORDS = { strokes: 'Down Up', and: 'Down And Up' };

export class StrumVoice {
  #id;
  #store;
  #changed;
  #speaker;
  #spoken = null; // The voice, once it is there: { buffer, clips }

  /**
   * The button id-speaks turns it on and off, and the lists id-voice and id-words are to choose from. store has chosen(), with { speaks, voice, and }, and
   * choose(changes). changed() is called after any of them is.
   */
  constructor(player, id, store, changed) {
    this.#id = id;
    this.#store = store;
    this.#changed = changed;
    this.#speaker = new Speaker(player);
    $(`${id}-voice`).append(...VOICES.map(({ id: voice, name }) => new Option(name, voice)));
    $(`${id}-words`).append(...Object.entries(WORDS).map(([words, name]) => new Option(name, words)));
    // Whoever chooses one wants to hear it
    $(`${id}-voice`).addEventListener('change', ({ target }) => this.#choose({ voice: target.value, speaks: true }));
    $(`${id}-words`).addEventListener('change', ({ target }) => this.#choose({ and: target.value === 'and', speaks: true }));
    $(`${id}-speaks`).addEventListener('click', () => this.#toggle());
  }

  /** What there is for the menu, as for setUpMenu(). */
  get menu() {
    const chosen = () => this.#store.chosen();
    return [{
      title: 'Voice',
      items: [
        { id: `${this.#id}-voice-on`, name: 'On', on: () => chosen().speaks, act: () => this.#toggle() },
        ...Object.entries(WORDS).map(([words, name]) => ({ id: `${this.#id}-words-${words}`, name, on: () => chosen().and === (words === 'and'), act: () => this.#choose({ and: words === 'and', speaks: true }) })),
      ],
    }, {
      items: VOICES.map(({ id: voice, name }) => ({ id: `${this.#id}-voice-${voice}`, name, on: () => this.#voice.id === voice, act: () => this.#choose({ voice, speaks: true }) })),
    }];
  }

  get #voice() {
    return VOICES.find(({ id }) => id === this.#store.chosen().voice) ?? VOICES[0];
  }

  #toggle() {
    this.#choose({ speaks: !this.#store.chosen().speaks });
  }

  async #choose(changes) {
    this.#store.choose(changes);
    await this.load();
    this.#changed();
  }

  /** Shows what is chosen, and loads the voice, if it is on. */
  async load() {
    const { speaks, and } = this.#store.chosen();
    const voice = this.#voice;
    $(`${this.#id}-voice`).value = voice.id;
    $(`${this.#id}-words`).value = and ? 'and' : 'strokes';
    const button = $(`${this.#id}-speaks`);
    button.setAttribute('aria-pressed', String(speaks));
    button.title = speaks ? 'Turn the Voice Off' : 'Turn the Voice On';
    this.#spoken = null;
    if (!speaks) return;
    try {
      const buffer = await this.#speaker.prepare(voice.strums);
      if (this.#store.chosen().speaks && this.#voice === voice) this.#spoken = { buffer, clips: voice.strums.clips };
    } catch (error) {
      say(`The voice could not be loaded: ${error.message}`);
    }
  }

  /** The steps of a pattern with what is said at each. bpm is the fastest that they are played. */
  withWords(pattern, steps, bpm) {
    if (!this.#spoken) return steps;
    const { buffer, clips } = this.#spoken;
    const { and } = this.#store.chosen();
    const words = wordsFor(pattern, steps, and);
    const halves = and && saysBetween(pattern);
    const all = steps.flatMap((full, i) => {
      const step = { ...full, word: words[i], notes: full.notes.map((note) => ({ ...note, level: note.level * UNDER })) };
      return halves ? [{ ...step, beats: step.beats / 2 }, { column: step.column, beats: step.beats / 2, notes: [], word: 'and' }] : [step];
    });
    return all.map(({ word, ...step }, i) => {
      if (!word) return step;
      const next = all.findIndex((other, k) => k > i && other.word);
      const seconds = (((next < 0 ? all.length : next) - i) * step.beats * 60) / bpm;
      const [from, length] = clips[word === 'and' ? DRAWN.find(([, least]) => seconds >= least)[0] : seconds < ENOUGH ? `quick ${word}` : word];
      return { ...step, notes: [...step.notes, { string: 'voice', length: 0, delay: 0, clip: { buffer, from, length, early: EARLY } }] };
    });
  }
}
