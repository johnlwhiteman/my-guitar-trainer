// The strum editor: a library of patterns, by genre and time signature, and the user's own, each written out with arrows or
// with the signs for strokes, to be changed by clicking and typing, and played on a chord.

import { ask } from './ask.js';
import { say } from './notice.js';
import { cleanName } from './own.js';
import { makeStepper } from './stepper.js';
import {
  EMPTY, MARKS, MOST_BARS, OWN_STRUMS, PARTS, STROKES, STRUMS, STRUM_GENRES, STRUM_NAME, barCount, groupStrums, inBar, ownStrum, readSlot, reshaped, slotLength, slotsText, strumSteps, usualStroke, withMark, withStroke,
} from './strum-patterns.js';
import { NOTATIONS, drawStrums, markPlayed } from './strum-picture.js';
import { StrumVoice } from './strum-voice.js';
import { SIGNATURES } from './tab.js';
import { EDITS } from './tabs-view.js';
import { buttonGroup, fillList, fillPicks, picture, setUpIcons, setUpMenu, setUpName } from './toolbar.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

const FIRST = STRUMS.find(({ name }) => name === 'Campfire Strum');
const NEW = { name: '', genre: '', signature: '4/4', parts: 2, bpm: 100, slots: Array(8).fill(EMPTY) };
const OTHER = 'other'; // Among the chords
// How the buttons look: letters like those for the signs of a tab, or pictures. That of a rest is the one for a quarter note
const LOOKS = { D: { signs: '⊓' }, U: { signs: 'V' }, B: { arrows: 'B', signs: 'B' }, x: 'x', p: 'P.M.', '>': '>', '(': '( )', s: '•' };
const PICTURES = {
  D: 'M12 4V20M6.5 14.5L12 20L17.5 14.5', U: 'M12 20V4M6.5 9.5L12 4L17.5 9.5',
  R: 'M9.5 3.5L14.5 9.5C12 11.5 12 13 15 16.5C11.5 15 9 16 12 20.5',
};
const FASTER = 5; // Beats a minute, for each press
const KEYS = { d: 'D', u: 'U', b: 'B', r: 'R', x: 'x', p: 'p', '>': '>', '(': '(', s: 's' };
const pathOf = (does) => EDITS.flat().find((edit) => edit.does === does).path;

export class StrumView {
  #store;
  #transport;
  #pattern = NEW;
  #from = null; // The one that it was made from, or null for a new one
  #at = { from: 0, to: 0 }; // What is chosen, first to last. from is where it began
  #done = []; // Patterns to go back to, and forward to
  #undone = [];
  #press = null; // Where the pointer went down, and whether that was chosen before: { slot, again }
  #showBars;
  #voice;
  #loopedBefore = true; // As it was before anything was highlighted

  /**
   * store has own, an Own; chosen(), which is { pattern, notation, count, chord, voice, speaks, and }, and choose(changes) for it; showInstruments(id), to fill the list with that id; chords(), the names of
   * those to hear it on, as { own, basic, usual }; find(text), the name of the chord that is meant, or null; midisOf(chord), what each string sounds; sound(); metronome and wait, for the player; and zoom().
   */
  constructor(player, store) {
    this.#store = store;
    this.#voice = new StrumVoice(player, 'strum', store, () => this.#transport.refresh());
    this.#transport = new Transport($('strum-transport'), 'strum', player, {
      steps: (backwards) => this.#voice.withWords(this.#pattern, strumSteps(this.#pattern, this.#part, store.midisOf(this.#chord), backwards), this.#transport.range?.to ?? this.#transport.bpm),
      start: (backwards) => (backwards ? 0 : ((this.#part?.from ?? 0) % inBar(this.#pattern)) * slotLength(this.#pattern)),
      metronome: store.metronome,
      wait: store.wait,
      sound: () => store.sound(),
      onStep: (slot) => this.#follow(slot),
      onBpm: (bpm) => {
        this.#pattern = { ...this.#pattern, bpm };
        this.#showButtons();
      },
      onRange: () => {},
      onProblem: say,
    }, { row: true });
    this.#transport.looping = true;

    const genres = (first) => [...first, ...STRUM_GENRES.map((name) => new Option(name))];
    $('strum-genre').append(...genres([new Option('All', ''), new Option(OWN_STRUMS)]));
    $('strum-time').append(new Option('All', ''), ...SIGNATURES.map((id) => new Option(id)));
    $('strum-style').append(...genres([new Option('None', '')]));
    $('strum-signature').append(...SIGNATURES.map((id) => new Option(id)));
    $('strum-parts').append(...PARTS.map((count) => new Option(count)));
    $('strum-notation').append(...Object.entries(NOTATIONS).map(([id, name]) => new Option(name, id)));
    for (const id of ['strum-genre', 'strum-time']) $(id).addEventListener('change', () => this.#list());
    $('strum-search').addEventListener('input', () => this.#list());
    $('strum-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        const first = $('strum-list').querySelector('button');
        if (first?.ariaPressed === 'false') first.click();
      } else if (event.key === 'Escape' && $('strum-search').value) {
        $('strum-search').value = '';
        this.#list();
      } else return;
      event.preventDefault();
    });
    $('strum-style').addEventListener('change', () => this.#change({ ...this.#pattern, genre: $('strum-style').value }));
    $('strum-signature').addEventListener('change', () => this.#change(reshaped(this.#pattern, { signature: $('strum-signature').value })));
    $('strum-parts').addEventListener('change', () => this.#change(reshaped(this.#pattern, { parts: Number($('strum-parts').value) })));
    this.#showBars = makeStepper('strum-bars', (bars) => this.#change(reshaped(this.#pattern, { bars })));
    $('strum-bars').max = MOST_BARS;
    $('strum-notation').addEventListener('change', () => this.#choose({ notation: $('strum-notation').value }));
    $('strum-instrument').addEventListener('change', () => {
      store.choose({ instrument: $('strum-instrument').value });
      this.#showChord();
      this.#transport.refresh();
    });
    $('strum-chord').addEventListener('change', () => this.#chooseChord($('strum-chord').value));

    const inTurn = (action) => async () => {
      try {
        await action();
      } catch (error) {
        say(`That could not be done: ${error.message}`);
      }
    };
    setUpIcons('strum', 'Strumming Pattern', {
      list: 'strum-saved', onOpen: () => this.#listSaved(), todo: { new: inTurn(() => this.#startNew()), save: inTurn(() => this.#save()), remove: inTurn(() => this.#remove()) },
    });
    setUpName('strum-name', {
      typed: () => this.#showButtons(),
      take: inTurn(() => this.#takeName()),
      restore: () => this.#showName(),
      enter: inTurn(async () => { if (!this.#from?.own && !$('strum-save').disabled) await this.#save(); }),
    });
    setUpMenu('strum-menu', $('view-strumming'), [{ id: 'strum-show-count', name: 'Beats', on: () => store.chosen().count, act: () => this.#choose({ count: !store.chosen().count }) }], [{
      title: 'Notation',
      items: Object.entries(NOTATIONS).map(([notation, name]) => ({ id: `strum-as-${notation}`, name, on: () => store.chosen().notation === notation, act: () => this.#choose({ notation }) })),
    }, ...this.#voice.menu]);
    this.#setUpEdits();

    const sheet = $('strum-bars-shown');
    sheet.addEventListener('pointerdown', (event) => this.#pointerDown(event));
    sheet.addEventListener('pointermove', (event) => this.#pointerMove(event));
    sheet.addEventListener('pointerup', () => this.#pointerUp());
    sheet.addEventListener('pointercancel', () => { this.#press = null; });
    window.addEventListener('keydown', (event) => { if (!$('view-strumming').hidden) this.#key(event); });
  }

  open() {
    if (!this.#changed) this.#take(this.#find(this.#store.chosen().pattern) ?? FIRST);
    this.#store.showInstruments('strum-instrument');
    this.#showChord();
    this.#voice.load();
    $('strum-sheet').focus();
  }

  close() {
    this.#transport.stop();
  }

  /** Plays or pauses. */
  pressSpace() {
    this.#transport.toggle();
  }

  // ---------- The chord ----------

  /** The one that it is heard on. */
  get #chord() {
    return this.#store.chosen().chord || this.#store.chords().usual;
  }

  /** Lists the chords, and shows the one that is chosen, which may be another than those. */
  #showChord() {
    const { own, basic, usual } = this.#store.chords();
    const { chord } = this.#store.chosen();
    const group = (label, names) => {
      const element = Object.assign(document.createElement('optgroup'), { label });
      element.append(...names.map((name) => new Option(name)));
      return names.length ? [element] : [];
    };
    const other = chord && ![...own, ...basic].includes(chord) ? [new Option(chord)] : [];
    $('strum-chord').replaceChildren(new Option(`Default: ${usual}`, ''), ...other, new Option('Other…', OTHER), ...group('My Custom Chords', own), ...group('Basic Chords', basic));
    $('strum-chord').value = chord;
  }

  /** Takes a chord, or asks for one that is not on the list. */
  async #chooseChord(value) {
    let chord = value;
    if (value === OTHER) {
      this.#showChord(); // Until there is another
      const { answer, name } = await ask('Chord', { answers: [['yes', 'OK'], ['', 'Cancel']], name: '' });
      if (answer !== 'yes') return;
      chord = this.#store.find(name);
      if (!chord) {
        say(`There is no chord ${name}`);
        return;
      }
    }
    this.#store.choose({ chord });
    this.#showChord();
    this.#transport.refresh();
  }

  // ---------- Patterns ----------

  get #own() {
    return this.#store.own.strums.flatMap((saved) => ownStrum(saved) ?? []);
  }

  #find(id) {
    return [...this.#own, ...STRUMS].find((pattern) => pattern.id === id);
  }

  get #typedName() {
    return cleanName($('strum-name').value, STRUM_NAME);
  }

  #written = ({ genre, signature, parts, slots }) => JSON.stringify([genre, signature, parts, slots]);

  /** Whether it is another than when it was opened. The speed alone does not count. */
  get #changed() {
    return this.#written(this.#pattern) !== this.#written(this.#from ?? NEW);
  }

  #take(pattern) {
    this.#transport.stop();
    this.#from = pattern;
    this.#pattern = pattern ?? NEW;
    if (pattern) this.#store.choose({ pattern: pattern.id });
    this.#done = [];
    this.#undone = [];
    this.#highlight({ from: 0, to: 0 });
    this.#transport.bpm = this.#pattern.bpm;
    this.#showName();
    this.#draw();
  }

  #list() {
    const own = this.#own;
    const groups = groupStrums(own, { typed: $('strum-search').value, genre: $('strum-genre').value, signature: $('strum-time').value });
    const none = $('strum-genre').value === OWN_STRUMS && !own.length ? 'You have not made any strumming patterns yet' : 'No strumming pattern like that';
    fillPicks($('strum-list'), groups.length ? groups.flatMap(([name, patterns]) => [
      { tag: 'h3', text: name },
      ...patterns.map((pattern) => ({
        tag: 'button', text: `${pattern.name}: ${pattern.signature}`, on: pattern.id === this.#from?.id,
        // Like the songs: chosen by one click, played by another, and stopped by the next
        act: async ({ detail }) => {
          if (pattern.id !== this.#from?.id) {
            if (await this.#mayLeave()) this.#take(pattern);
          } else if (!this.#transport.playing) this.#transport.toggle();
          else if (detail < 2) this.#transport.stop();
        },
      })),
    ]) : [{ tag: 'p', text: none }]);
  }

  #listSaved() {
    fillList('strum-saved', this.#own.map((pattern) => ({
      name: pattern.name, about: [pattern.signature, pattern.genre].filter(Boolean).join(', '), disabled: pattern.id === this.#from?.id, open: async () => { if (await this.#mayLeave()) this.#take(pattern); },
    })));
  }

  async #startNew() {
    if (!await this.#mayLeave()) return;
    this.#take(null);
    $('strum-name').focus();
  }

  /** Whether a pattern that was changed can be left, asking if it was. */
  async #mayLeave() {
    if (!this.#changed) return true;
    const { answer } = await ask(`Save Strumming Pattern${this.#typedName ? ` ${this.#typedName}` : ''}?`, { answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']] });
    return answer === 'save' ? this.#save() : answer === 'no';
  }

  /** Saves what is shown. What comes from the library becomes one of the user's own, by a name that is asked for. Returns whether it was. */
  async #save() {
    let name = this.#typedName;
    if (!this.#from?.own) {
      const given = await ask('Create a Custom Strumming Pattern?', { answers: [['create', 'Create'], ['', 'Cancel']], name: this.#from && name === this.#from.name ? cleanName(`My ${name}`, STRUM_NAME) : name });
      if (given.answer !== 'create') return false;
      name = cleanName(given.name, STRUM_NAME);
    }
    return this.#keep(name, this.#pattern);
  }

  async #keep(name, { genre, signature, parts, bpm, slots }) {
    const { own } = this.#store;
    const old = this.#from?.own ? this.#from.name : name;
    if (!name || (name.toLowerCase() !== (this.#from?.own ? old.toLowerCase() : null) && own.hasStrum(name) && !await this.#mayReplace(name))) return false;
    const saved = { name, genre, signature, parts, bpm, slots: slotsText({ slots }) };
    await own.saveStrum(saved, old);
    this.#take(ownStrum(saved));
    say('Saved');
    return true;
  }

  async #mayReplace(name) {
    const { answer } = await ask(`Replace Strumming Pattern ${name}?`, { answers: [['replace', 'Replace'], ['', 'Cancel']] });
    return answer === 'replace';
  }

  /** Renames one of the user's own to what was typed. For others, that is only what it will be saved as. */
  async #takeName() {
    const name = this.#typedName;
    if (!this.#from?.own || name === this.#from.name) return;
    const now = this.#changed ? this.#pattern : null; // Which is still to be saved
    if (!await this.#keep(name, this.#from)) this.#showName();
    else if (now) this.#change({ ...now, name });
  }

  async #remove() {
    const { name } = this.#from;
    const { answer } = await ask(`Delete Strumming Pattern ${name}?`, { answers: [['delete', 'Delete'], ['', 'Cancel']] });
    if (answer !== 'delete') return;
    await this.#store.own.removeStrum(name);
    this.#take(FIRST);
  }

  // ---------- Changing it ----------

  #setUpEdits() {
    const button = (id, title, content, act) => {
      const element = Object.assign(document.createElement('button'), { id: `strum-${id}`, title });
      element.setAttribute('aria-label', title.replace(/ \([^ ]*\)$/, ''));
      element.append(content);
      element.addEventListener('click', act);
      return element;
    };
    const strokes = Object.entries(STROKES).map(([id, name]) => {
      const element = button(`put-${id}`, `${name} (${id})`, '', () => this.#put(id));
      this.#drawings.push(() => element.replaceChildren(LOOKS[id]?.[this.#store.chosen().notation] ?? picture(PICTURES[id])));
      return element;
    });
    const marks = Object.entries(MARKS).map(([id, name]) => button(`mark-${Object.keys(MARKS).indexOf(id)}`, `${name} (${id.toUpperCase()})`, LOOKS[id], () => this.#put(id)));
    $('strum-edits').append(...[
      [button('undo', 'Undo (Ctrl+Z)', picture(pathOf('undo')), () => this.#goBack(this.#done, this.#undone)), button('redo', 'Redo (Ctrl+Y)', picture(pathOf('redo')), () => this.#goBack(this.#undone, this.#done))],
      strokes, marks,
    ].map(buttonGroup));
  }

  #drawings = []; // Which draw the buttons for strokes again, in the notation that is chosen

  get #chosenSlots() {
    const [first, last] = [Math.min(this.#at.from, this.#at.to), Math.max(this.#at.from, this.#at.to)];
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }

  /** What is highlighted, if it is more than one slot, as { from, to }. It is then played by itself. */
  get #part() {
    const slots = this.#chosenSlots;
    return slots.length > 1 ? { from: slots[0], to: slots.at(-1) } : null;
  }

  /** Puts a stroke or a mark where the cursor is, or nothing there for ''. The same stroke again takes it away. */
  #put(id) {
    const at = this.#chosenSlots;
    if (id in MARKS) this.#change(withMark(this.#pattern, at, id));
    else {
      const isThere = id && at.every((i) => readSlot(this.#pattern.slots[i]).stroke === id);
      this.#change(withStroke(this.#pattern, at, isThere ? '' : id));
    }
  }

  #change(pattern) {
    this.#done.push(this.#pattern);
    this.#undone = [];
    this.#show(pattern);
  }

  #goBack(from, to) {
    if (!from.length) return;
    to.push(this.#pattern);
    this.#show({ ...from.pop(), bpm: this.#pattern.bpm });
  }

  /** Shows it changed. If it is playing, it plays on. */
  #show(pattern) {
    const last = pattern.slots.length - 1;
    this.#pattern = pattern;
    this.#highlight({ from: Math.min(last, this.#at.from), to: Math.min(last, this.#at.to) });
    this.#draw();
    this.#transport.refresh();
  }

  /** Chooses slots. More than one are played over and over. */
  #highlight(at) {
    const before = this.#part;
    this.#at = at;
    if (this.#part && !before) this.#loopedBefore = this.#transport.looping;
    if (this.#part) this.#transport.looping = true;
    else if (before) this.#transport.looping = this.#loopedBefore;
  }

  #go(at) {
    if (this.#part || at.from !== at.to) this.#transport.stop();
    this.#highlight(at);
    this.#showChosen();
    this.#transport.measure();
  }

  #slotAt({ clientX, clientY }) {
    const slot = document.elementFromPoint(clientX, clientY)?.closest('#strum-bars-shown .strum-slot');
    return slot ? Number(slot.dataset.slot) : null;
  }

  #pointerDown(event) {
    if (event.button !== 0) return;
    const slot = this.#slotAt(event);
    if (slot === null) return;
    const again = !this.#part && this.#at.from === slot;
    this.#press = { slot, again };
    this.#go(event.shiftKey ? { from: this.#at.from, to: slot } : { from: slot, to: slot });
  }

  #pointerMove(event) {
    const slot = this.#press && this.#slotAt(event);
    if (typeof slot !== 'number' || slot === this.#at.to) return;
    this.#press.again = false;
    this.#go({ from: this.#at.from, to: slot });
  }

  /** A click on the slot that is chosen already goes through the usual stroke, the other one, and none. */
  #pointerUp() {
    const { slot, again } = this.#press ?? {};
    this.#press = null;
    if (!again) return;
    const { stroke } = readSlot(this.#pattern.slots[slot]);
    const usual = usualStroke(this.#pattern, slot);
    const next = { '': usual, [usual]: usual === 'D' ? 'U' : 'D' }[stroke] ?? '';
    this.#change(withStroke(this.#pattern, [slot], next));
  }

  #key(event) {
    const { key, ctrlKey, altKey, shiftKey } = event;
    if (altKey || event.target.matches('input, select') || document.querySelector('dialog[open], :popover-open')) return;
    const last = this.#pattern.slots.length - 1;
    const move = (by) => {
      const to = Math.max(0, Math.min(last, this.#at.to + by));
      this.#go(shiftKey ? { from: this.#at.from, to } : { from: to, to });
    };
    if (ctrlKey) {
      if (key === 'z') this.#goBack(this.#done, this.#undone);
      else if (key === 'y' || key === 'Z') this.#goBack(this.#undone, this.#done);
      else return;
    } else if (key === 'ArrowLeft') move(-1);
    else if (key === 'ArrowRight') move(1);
    else if (key === 'Delete' || key === 'Backspace') this.#put('');
    else if (key === 'l' || key === 'L') this.#transport.looping = !this.#transport.looping;
    else if (key === '-') this.#transport.faster(-FASTER);
    else if (key === '+' || key === '=') this.#transport.faster(FASTER);
    else if (key === 'Escape') {
      this.#transport.stop();
      this.#go({ from: this.#at.from, to: this.#at.from });
    } else if (KEYS[key.toLowerCase()]) this.#put(KEYS[key.toLowerCase()]);
    else return;
    event.preventDefault();
  }

  // ---------- Display ----------

  #choose(changes) {
    this.#store.choose(changes);
    this.#draw();
  }

  #showName() {
    $('strum-name').value = this.#from?.name ?? '';
    this.#showButtons();
  }

  #showButtons() {
    const isEmpty = this.#pattern.slots.every((slot) => slot === EMPTY);
    const isSame = !this.#changed && this.#typedName === (this.#from?.name ?? '') && (!this.#from?.own || this.#from.bpm === this.#pattern.bpm);
    $('strum-open').disabled = !this.#own.some(({ id }) => id !== this.#from?.id);
    $('strum-save').disabled = isEmpty || isSame;
    $('strum-remove').disabled = !this.#from?.own;
    $('strum-undo').disabled = !this.#done.length;
    $('strum-redo').disabled = !this.#undone.length;
  }

  #follow(slot) {
    markPlayed($('strum-bars-shown'), slot);
  }

  #showChosen() {
    const chosen = this.#chosenSlots;
    for (const slot of $('strum-bars-shown').querySelectorAll('.strum-slot')) slot.classList.toggle('chosen', chosen.includes(Number(slot.dataset.slot)));
    const all = chosen.map((i) => readSlot(this.#pattern.slots[i]));
    for (const id of Object.keys(STROKES)) $(`strum-put-${id}`).setAttribute('aria-pressed', String(all.every(({ stroke }) => stroke === id)));
    Object.keys(MARKS).forEach((id, i) => $(`strum-mark-${i}`).setAttribute('aria-pressed', String(all.every(({ marks }) => marks.includes(id)))));
  }

  #draw() {
    const pattern = this.#pattern;
    const { signature, parts, slots } = pattern;
    const { notation, count } = this.#store.chosen();
    $('strum-style').value = STRUM_GENRES.includes(pattern.genre) ? pattern.genre : '';
    $('strum-signature').value = signature;
    $('strum-parts').value = parts;
    $('strum-notation').value = notation;
    this.#showBars(barCount(pattern));
    for (const draw of this.#drawings) draw();
    const played = $('strum-bars-shown').querySelector('.strum-slot.played')?.dataset.slot;
    drawStrums($('strum-bars-shown'), pattern, { notation, counted: count });
    this.#transport.signature = signature;
    if (played !== undefined && this.#transport.playing) this.#follow(Math.min(Number(played), slots.length - 1));
    this.#showChosen();
    this.#showButtons();
    this.#list();
    this.#transport.measure();
  }
}
