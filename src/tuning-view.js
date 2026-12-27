// The tuning editor: shows and plays every tuning, and makes new ones from them or from nothing.

import { ask } from './ask.js';
import { Fretboard } from './fretboard.js';
import { INSTRUMENTS, OWN_NAME, STRING_KINDS, findInstrument, groupTunings, materialOf, ownId, setUp, strung, writeNotes } from './instruments.js';
import { noteName, noteOctave } from './notes.js';
import { say } from './notice.js';
import { cleanName } from './own.js';
import { makeMaterialChoice } from './material-choice.js';
import { makeStepper } from './stepper.js';
import { fillList, fillPicks, setUpIcons, setUpName } from './toolbar.js';

const $ = (id) => document.getElementById(id);

const LOWEST = 21; // A0
const [DOWN, UP] = [12, 14]; // How far a string can be tuned from the usual, in semitones
const RING = 4.4; // Seconds that an open string sounds
const NEXT = 0.55; // Seconds from one string to the next
// Gauges to choose from, in thousandths of an inch, by the kind of string
const GAUGES = {
  steel: {
    plain: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26],
    wound: [17, 18, 20, 22, 24, 26, 27, 28, 30, 32, 34, 36, 38, 42, 45, 46, 49, 50, 52, 53, 54, 56, 59, 62, 65, 70, 80, 85, 90, 100, 105, 110, 120, 130, 135],
  },
  nylon: { plain: [20, 22, 24, 26, 27, 28, 29, 30, 32, 33, 34, 36, 38, 40, 41, 42, 44], wound: [24, 26, 28, 29, 30, 32, 34, 35, 36, 38, 40, 42, 43, 44, 45, 46, 48] },
};

const lowestOf = (usual) => Math.max(LOWEST, usual - DOWN);

/** 'Eb2 Ab2' becomes 'E♭ A♭'. */
const spell = (notes) => notes.replace(/\d/g, '').replaceAll('#', '♯').replaceAll('b', '♭');

export class TuningView {
  #player;
  #store;
  #board = new Fretboard($('tuning-board'), { onPlay: ({ string, fret }) => this.#pluck(string, fret) });
  #ringing = new Map(); // Strings plucked on the fretboard, each with a timer for when it is over
  #instrument = null; // Its id
  #tuning = null; // The one being shown, or null for a new one
  #midis = []; // By string from string 1
  #strings = [];
  #moved = 0; // Half steps that it has been transposed by
  #showMoved;
  #showMaterial;
  #changed = false;
  #name = ''; // As it was before anything was typed
  #run = 0;
  #last = null; // The place plucked last, while it sounds

  /**
   * store has own, an Own; current(), the instrument in use from setUp(); ready(id), any instrument like that, in
   * Standard; setMaterial(id, material), what kind an instrument is; sound(ready); look(), as { skin, reversed,
   * leftHanded }; and changed(renamed), for when the tunings are, renamed being { instrument, from, to } if it is
   * only the name of one.
   */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
    $('tuning-instrument').append(...INSTRUMENTS.map(({ id, name }) => new Option(name, id)));
    $('tuning-instrument').addEventListener('change', async () => {
      const id = $('tuning-instrument').value;
      if (await this.#mayLeave()) this.#goTo(id);
      else $('tuning-instrument').value = this.#instrument;
    });
    setUpIcons('tuning', 'Tuning', {
      list: 'tuning-saved',
      onOpen: () => this.#listSaved(),
      todo: { new: () => this.#startNew(), save: () => this.#save(), remove: () => this.#remove() },
    });
    setUpName('tuning-name', {
      typed: () => this.#showButtons(),
      take: () => this.#takeName(),
      restore: () => {
        $('tuning-name').value = this.#name;
        this.#showButtons();
      },
      enter: () => { if (!$('tuning-save').disabled && !this.#isOwn) this.#save(); },
    });
    this.#showMoved = makeStepper('tuning-transpose', (moved) => {
      this.#midis = this.#midis.map((midi) => midi + moved - this.#moved);
      this.#moved = moved;
      this.#edited();
    });
    this.#showMaterial = makeMaterialChoice('tuning-type', 'tuning-material', (material) => {
      this.close();
      const { strings: before } = materialOf(findInstrument(this.#instrument), store.ready(this.#instrument).material);
      store.setMaterial(this.#instrument, material);
      if (!this.#changed) this.#take(this.#tuning);
      // Gauges that were chosen are for the other kind
      if (this.#strings.some(Boolean) && materialOf(findInstrument(this.#instrument), material).strings !== before) {
        this.#strings = this.#strings.map(() => null);
        this.#edited();
      } else this.#draw();
    });
    $('tuning-search').addEventListener('input', () => this.#list());
    $('tuning-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') $('tuning-list').querySelector('button')?.click();
      else if (event.key === 'Escape' && $('tuning-search').value) {
        $('tuning-search').value = '';
        this.#list();
      } else return;
      event.preventDefault();
    });
    $('tuning-play-all').addEventListener('click', () => this.#playAll());
  }

  open() {
    if (this.#changed) this.#draw(); // Still to be saved
    else {
      const { id, tuning } = this.#store.current();
      if (this.#instrument === id) this.#take(this.#tuning && this.#find(this.#tuning.id) ? this.#find(this.#tuning.id) : this.#find(tuning));
      else this.#goTo(id, tuning);
    }
  }

  close() {
    this.#run++;
    for (const timer of this.#ringing.values()) clearTimeout(timer);
    this.#ringing.clear();
    this.#player.stop();
  }

  get #tunings() {
    return findInstrument(this.#instrument).tunings;
  }

  #find(id) {
    return this.#tunings.find((tuning) => tuning.id === id) ?? null;
  }

  #goTo(instrument, tuning) {
    this.#instrument = instrument;
    this.#take(this.#find(tuning) ?? this.#tunings[0]);
  }

  /** Takes up a tuning to show, or a new one, which starts from Standard. */
  #take(tuning) {
    this.close();
    this.#tuning = tuning;
    const { strings } = setUp(findInstrument(this.#instrument), (tuning ?? this.#tunings[0]).id);
    this.#midis = strings.map(({ midi }) => midi);
    const { strings: kind } = materialOf(findInstrument(this.#instrument), this.#store.ready(this.#instrument).material);
    // Those that come with one of the app's tunings are steel
    const others = tuning?.group === 'own' || kind === 'steel' ? tuning?.strings : null;
    this.#strings = strings.map((_, i) => others?.[i] ?? null);
    this.#moved = 0;
    this.#changed = false;
    this.#name = tuning?.name ?? '';
    $('tuning-name').value = this.#name;
    this.#draw();
  }

  /** Whether what has been changed can be left, asking if there is anything. */
  async #mayLeave() {
    if (!this.#changed) return true;
    const { answer, name } = await ask(`Save Tuning${this.#typedName ? ` ${this.#typedName}` : ''}?`, {
      answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']], name: this.#typedName ? null : '',
    });
    if (answer !== 'save') return answer === 'no';
    if (name) $('tuning-name').value = name;
    return this.#save();
  }

  async #startNew() {
    if (!await this.#mayLeave()) return;
    this.#take(null);
    $('tuning-name').focus();
  }

  get #isOwn() {
    return this.#tuning?.group === 'own';
  }

  get #typedName() {
    return cleanName($('tuning-name').value, OWN_NAME);
  }

  /** The user's own tunings for the instrument. */
  get #saved() {
    return this.#tunings.filter(({ group }) => group === 'own');
  }

  #listSaved() {
    fillList('tuning-saved', this.#saved.map((tuning) => ({
      name: tuning.name, about: spell(tuning.notes), disabled: tuning === this.#tuning,
      open: async () => { if (await this.#mayLeave()) this.#take(tuning); },
    })));
  }

  /** An instrument strung and tuned as it is shown now. */
  get #ready() {
    return strung(this.#store.ready(this.#instrument), this.#midis, this.#strings);
  }

  #draw() {
    $('tuning-instrument').value = this.#instrument;
    this.#list();
    const { flats, material } = this.#ready;
    this.#showMaterial(findInstrument(this.#instrument), material);
    const usual = setUp(findInstrument(this.#instrument), 'standard').strings;
    const { act } = document.activeElement?.dataset ?? {};
    // The thickest first, as tunings are written
    $('tuning-strings').replaceChildren(...this.#midis.map((midi, i) => this.#drawString(midi, i, usual[i].midi, flats)).reverse());
    if (act) $('tuning-strings').querySelector(`[data-act="${act}"]`)?.focus();
    Object.assign($('tuning-transpose'), {
      min: this.#moved - Math.min(...this.#midis.map((midi, i) => midi - lowestOf(usual[i].midi))),
      max: this.#moved + Math.min(...this.#midis.map((midi, i) => usual[i].midi + UP - midi)),
    });
    this.#showMoved(this.#moved);
    const { skin, reversed, leftHanded } = this.#store.look();
    this.#board.show(this.#ready, skin, { reversed, flipped: leftHanded });
    this.#board.sound(null);
    this.#showButtons();
  }

  /** Lists the tunings with something in their names or notes, or all of them. */
  #list() {
    const words = $('tuning-search').value.trim().toLowerCase();
    const plain = (text) => text.toLowerCase().replaceAll('♯', '#').replaceAll('♭', 'b');
    const fits = (group, { name, notes }) => [name, group, `${name}: ${spell(notes)}`, spell(notes).replaceAll(' ', '')].some((text) => plain(text).includes(plain(words)));
    const groups = groupTunings(findInstrument(this.#instrument), this.#tuning?.id)
      .map(({ name, tunings }) => ({ name, tunings: tunings.filter((tuning) => fits(name, tuning)) })).filter(({ tunings }) => tunings.length);
    fillPicks($('tuning-list'), groups.length ? groups.flatMap(({ name, tunings }) => [
      { tag: 'h3', text: name },
      ...tunings.map((tuning) => ({
        tag: 'button', text: `${tuning.name}: ${spell(tuning.notes)}`, on: tuning === this.#tuning,
        act: async ({ detail }) => {
          if (detail > 1) { // The first click of the two has chosen it
            if (tuning === this.#tuning) this.#playAll();
          } else if (tuning !== this.#tuning && await this.#mayLeave()) this.#take(tuning);
        },
      })),
    ]) : [{ tag: 'p', text: 'No tuning like that' }]);
  }

  /** Highlights a string and its note, on its own and on the fretboard, or none for null. */
  #light(string) {
    this.#board.light(string);
    [...$('tuning-strings').children].reverse().forEach((row, i) => row.classList.toggle('lit', i === string));
  }

  #drawString(midi, i, usual, flats) {
    const row = Object.assign(document.createElement('div'), { className: 'tuning-string' });
    for (const type of ['pointerenter', 'focusin']) row.addEventListener(type, () => this.#light(i));
    for (const type of ['pointerleave', 'focusout']) row.addEventListener(type, () => this.#light(null));
    const [low, high] = [lowestOf(usual), usual + UP];
    const button = (text, label, act) => {
      const element = Object.assign(document.createElement('button'), { type: 'button', textContent: text, title: label });
      element.setAttribute('aria-label', `String ${i + 1}: ${label}`);
      element.dataset.act = `${i} ${label}`;
      element.addEventListener('click', act);
      return element;
    };
    const tune = (to) => {
      this.#midis[i] = to;
      this.#edited();
      this.#play(i);
    };
    const down = button('−', 'Lower', () => tune(this.#midis[i] - 1));
    const up = button('+', 'Higher', () => tune(this.#midis[i] + 1));
    down.disabled = midi <= low;
    up.disabled = midi >= high;
    const gauge = document.createElement('select');
    gauge.setAttribute('aria-label', `String ${i + 1}: Gauge`);
    const { strings: kind, gauges } = materialOf(findInstrument(this.#instrument), this.#ready.material);
    const idOf = ({ inches, wound }) => `${Math.round(inches * 1000)}${wound ? 'w' : 'p'}`;
    const [normal, now] = [idOf(gauges[i]), idOf(this.#strings[i] ?? gauges[i])];
    const group = (name, sizes, letter) => {
      const box = Object.assign(document.createElement('optgroup'), { label: `${STRING_KINDS[kind]}, ${name}` });
      // With those in use, which may be from another kind of string
      const others = [normal, now].filter((id) => id.endsWith(letter)).map((id) => parseInt(id, 10));
      box.append(...[...new Set([...sizes, ...others])].sort((a, b) => a - b).map((size) => new Option(`.${String(size).padStart(3, '0')} ${name}`, `${size}${letter}`)));
      return box;
    };
    gauge.append(group('Plain', GAUGES[kind].plain, 'p'), group('Wound', GAUGES[kind].wound, 'w'));
    gauge.value = now;
    gauge.addEventListener('change', () => {
      this.#strings[i] = gauge.value === normal ? null : { inches: parseInt(gauge.value, 10) / 1000, wound: gauge.value.endsWith('w') };
      this.#edited();
    });
    // The note itself plays it
    const play = button(noteName(midi, flats), 'Play', () => this.#play(i));
    play.className = 'tuning-note';
    play.append(Object.assign(document.createElement('sub'), { textContent: noteOctave(midi) }));
    row.append(Object.assign(document.createElement('span'), { textContent: i + 1 }), down, play, up, gauge);
    return row;
  }

  #edited() {
    // Back to what it was, unless it has been given another name
    if (this.#moved === 0 && this.#tuning && this.#typedName === this.#name && !this.#strings.some(Boolean) && !this.#tuning.strings
      && writeNotes([...this.#midis].reverse()) === writeNotes(setUp(findInstrument(this.#instrument), this.#tuning.id).strings.map(({ midi }) => midi).reverse())) {
      this.#take(this.#tuning);
      return;
    }
    if (!this.#changed && this.#tuning && !this.#isOwn && this.#typedName === this.#name) this.#name = $('tuning-name').value = this.#nameFor(this.#tuning.name);
    this.#changed = true;
    this.#draw();
  }

  /** A name for one made from another, that is still free. */
  #nameFor(name) {
    const taken = (other) => this.#tunings.some((tuning) => tuning.name.toLowerCase() === other.toLowerCase());
    for (let n = 1; ; n++) {
      const own = `My ${name}${n > 1 ? ` ${n}` : ''}`;
      if (!taken(own)) return own;
    }
  }

  #showButtons() {
    const taken = this.#taken;
    $('tuning-message').textContent = taken && (this.#changed || taken !== this.#tuning) ? `${taken.name} is one of the app’s own tunings, so yours needs another name` : '';
    $('tuning-open').disabled = !this.#saved.some((tuning) => tuning !== this.#tuning);
    $('tuning-save').disabled = !this.#typedName || Boolean(taken) || !(this.#changed || this.#typedName !== this.#tuning?.name);
    $('tuning-remove').disabled = !this.#isOwn;
  }

  /** The tuning of the app that has the name typed, if any. */
  get #taken() {
    const name = this.#typedName.toLowerCase();
    return this.#tunings.find((tuning) => tuning.group !== 'own' && tuning.name.toLowerCase() === name);
  }

  /** Renames one of the user's own to what was typed. For others, that is only what it will be saved as. */
  async #takeName() {
    const name = this.#typedName;
    if (!this.#isOwn || name === this.#tuning.name) return;
    const { name: from } = this.#tuning;
    const kept = { instrument: this.#instrument, name, notes: this.#tuning.notes, strings: this.#tuning.strings };
    if (!name || this.#taken || (name.toLowerCase() !== from.toLowerCase() && this.#store.own.hasTuning(kept) && !await this.#mayReplace(name))) {
      $('tuning-name').value = from;
      this.#showButtons();
      return;
    }
    await this.#store.own.renameTuning({ instrument: this.#instrument, name: from }, kept);
    this.#store.changed({ instrument: this.#instrument, from: ownId(from), to: ownId(name) });
    this.#tuning = this.#find(ownId(name));
    this.#name = name;
    this.#draw(); // With whatever else is still to be saved
  }

  async #mayReplace(name) {
    const { answer } = await ask(`Replace Tuning ${name}?`, { answers: [['replace', 'Replace'], ['cancel', 'Cancel']] });
    return answer === 'replace';
  }

  /** Returns whether it was saved. */
  async #save() {
    const name = this.#typedName;
    if (!name || this.#taken) return false;
    if (this.#isOwn && name !== this.#tuning.name) await this.#takeName();
    if (this.#typedName !== name) return false; // It was not to replace another
    const tuning = { instrument: this.#instrument, name, notes: writeNotes([...this.#midis].reverse()), strings: this.#strings.some(Boolean) ? [...this.#strings] : undefined };
    const isSame = this.#isOwn && this.#tuning.name.toLowerCase() === name.toLowerCase();
    if (!isSame && this.#store.own.hasTuning(tuning) && !await this.#mayReplace(name)) return false;
    await this.#store.own.saveTuning(tuning);
    this.#store.changed();
    this.#take(this.#find(ownId(name)));
    return true;
  }

  async #remove() {
    const { name } = this.#tuning;
    const { answer } = await ask(`Delete Tuning ${name}?`, { answers: [['delete', 'Delete'], ['cancel', 'Cancel']] });
    if (answer !== 'delete') return;
    await this.#store.own.removeTuning({ instrument: this.#instrument, name });
    this.#store.changed();
    this.#take(this.#tunings[0]);
  }

  /** Plucks a string at a fret, as it would sound there. The others go on ringing. */
  async #pluck(string, fret) {
    this.#run++; // Ends playing them all
    const run = this.#run;
    const show = (place) => this.#board.sound(place, [...this.#ringing.keys()]);
    clearTimeout(this.#ringing.get(string));
    const seconds = RING * (1 - Math.min(24, fret) / 50);
    this.#ringing.set(string, setTimeout(() => {
      this.#ringing.delete(string);
      if (this.#last?.string === string) this.#last = null;
      show(this.#last);
    }, seconds * 1000));
    this.#last = { string, fret };
    this.#light(string);
    show(this.#last);
    const sound = this.#store.sound(this.#ready);
    try {
      await this.#player.prepare(sound);
    } catch (error) {
      say(`The recording could not be played: ${error.message}`);
      return;
    }
    if (run !== this.#run && !this.#ringing.has(string)) return;
    const across = 1 - string / Math.max(1, this.#midis.length - 1);
    this.#player.pluck({ string, midi: this.#midis[string] + fret, fret }, sound, this.#player.context.currentTime, RING, across);
  }

  async #play(i) {
    this.close();
    this.#board.sound(null);
    await this.#player.playOnce(i, this.#midis[i], this.#store.sound(this.#ready));
  }

  /** Plays every string, from the thickest. */
  async #playAll() {
    this.close();
    this.#board.sound(null);
    const run = this.#run;
    const sound = this.#store.sound(this.#ready);
    await this.#player.prepare(sound);
    for (let i = this.#midis.length - 1; i >= 0 && run === this.#run; i--) {
      this.#player.playOnce(i, this.#midis[i], sound);
      this.#board.sound({ string: i, fret: 0 });
      this.#light(i);
      await new Promise((resolve) => { setTimeout(resolve, NEXT * 1000); });
    }
    if (run !== this.#run) return;
    this.#board.sound(null);
    this.#light(null);
  }
}
