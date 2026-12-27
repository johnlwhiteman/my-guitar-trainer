// The scale editor: shows and plays every scale all over the neck and in each position, and makes new ones from them or
// from nothing.

import { ask } from './ask.js';
import { Fretboard } from './fretboard.js';
import { INSTRUMENTS } from './instruments.js';
import { noteName } from './notes.js';
import { say } from './notice.js';
import { SCALE_NAME, cleanName } from './own.js';
import { drawScaleShape } from './scale-shape.js';
import { ScaleSound } from './scale-sound.js';
import { OWN_SCALES, SCALE_GENRES, degreeNames, findScale, groupScales, namesOf, ownScale, placesFor, positionsOf } from './scales.js';
import { makeStepper } from './stepper.js';
import { fillList, fillPicks, setUpIcons, setUpName } from './toolbar.js';

const $ = (id) => document.getElementById(id);

const ROOTS = ['C', 'C♯ / D♭', 'D', 'D♯ / E♭', 'E', 'F', 'F♯ / G♭', 'G', 'G♯ / A♭', 'A', 'A♯ / B♭', 'B'];
const EVERYWHERE = 'all';

/** Fills in the choices that this and the practice of scales have in common, whose ids begin with id. */
export function fillScaleChoices(id) {
  $(`${id}-instrument`).append(...INSTRUMENTS.map((instrument) => new Option(instrument.name, instrument.id)));
  $(`${id}-root`).append(...ROOTS.map((name, root) => new Option(name, root)));
  $(`${id}-genre`).append(new Option('All', ''), new Option(OWN_SCALES, OWN_SCALES), ...SCALE_GENRES.map((genre) => new Option(genre)));
}

/** Lists the scales on the left. act(scale, event) is for a click, and isOn(scale) whether it is the one chosen. */
export function listScales(id, own, { isOn, act }) {
  const groups = groupScales(own, { typed: $(`${id}-search`).value, genre: $(`${id}-genre`).value });
  const none = $(`${id}-genre`).value === OWN_SCALES && !own.length ? 'You have not made any scales yet' : 'No scale like that';
  fillPicks($(`${id}-list`), groups.length ? groups.flatMap(([name, scales]) => [
    { tag: 'h3', text: name }, ...scales.map((scale) => ({ tag: 'button', text: scale.name, on: isOn(scale), act: (event) => act(scale, event) })),
  ]) : [{ tag: 'p', text: none }]);
}

/** Lists the positions that a scale has, and chooses one, or the whole neck if it is not there. Returns which it is. */
export function fillPositions(select, positions, wanted) {
  const option = ({ id, name }) => new Option(name, id);
  const group = (label, all) => {
    const box = Object.assign(document.createElement('optgroup'), { label });
    box.append(...all.map(option));
    return all.length ? [box] : [];
  };
  select.replaceChildren(new Option('Whole Fretboard', EVERYWHERE),
    ...group('Positions', positions.filter(({ threes }) => !threes)), ...group('Three Notes on Each String', positions.filter(({ threes }) => threes)));
  select.value = positions.some(({ id }) => id === wanted) ? wanted : EVERYWHERE;
  return select.value;
}

/**
 * Sets up the capo and the half steps to transpose by, whose ids begin with id. change(changes) makes them. Returns a
 * function that shows the capo, and starts counting again from 0 if the root is not where they left it.
 */
export function setUpPitch(id, store, change) {
  let [from, moved] = [null, 0];
  const showCapo = makeStepper(`${id}-capo`, (capo) => change({ capo }));
  const showMoved = makeStepper(`${id}-transpose`, (now) => {
    moved = now;
    change({ root: (from + now + 12) % 12 });
  });
  return () => {
    const { root, capo } = store.chosen();
    if (from === null || (from + moved + 12) % 12 !== root) [from, moved] = [root, 0];
    showCapo(capo);
    showMoved(moved);
  };
}

export class ScaleView {
  #store;
  #sound;
  #board = new Fretboard($('scale-board'), { onPlay: ({ string, fret }) => this.#pluck(string, fret) });
  #scale = null; // One of SCALES or of the user's own, or null for a new one
  #steps = []; // As they are now
  #showPitch;

  /**
   * store has own, an Own; board(), which is the instrument in use here, from setUp(); chosen(), which is { scale, root,
   * position, label, capo }, and choose(changes) for that and for { instrument, tuning }; tuningOptions(ready); sound(); and
   * look(), as { skin, reversed, leftHanded }.
   */
  constructor(player, store) {
    this.#store = store;
    this.#sound = new ScaleSound(player, { sound: () => store.sound(), onPlace: (place) => this.#board.sound(place && this.#named(place)), onProblem: say });
    fillScaleChoices('scale');
    const change = (changes) => {
      this.#sound.stop();
      store.choose(changes);
      this.#draw();
    };
    const choose = (id, changes) => $(id).addEventListener('change', () => change(changes($(id).value)));
    this.#showPitch = setUpPitch('scale', store, change);
    choose('scale-instrument', (instrument) => ({ instrument }));
    choose('scale-tuning', (tuning) => ({ tuning }));
    choose('scale-root', (root) => ({ root: Number(root) }));
    choose('scale-position', (position) => ({ position }));
    choose('scale-label', (label) => ({ label }));
    $('scale-genre').addEventListener('change', () => this.#list());
    $('scale-search').addEventListener('input', () => this.#list());
    $('scale-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') $('scale-list').querySelector('button')?.click();
      else if (event.key === 'Escape' && $('scale-search').value) {
        $('scale-search').value = '';
        this.#list();
      } else return;
      event.preventDefault();
    });
    setUpIcons('scale', 'Scale', {
      list: 'scale-saved', onOpen: () => this.#listSaved(), todo: { new: () => this.#startNew(), save: () => this.#save(), remove: () => this.#remove() },
    });
    setUpName('scale-name', {
      typed: () => this.#showButtons(),
      take: () => this.#takeName(),
      restore: () => this.#showName(),
      enter: () => { if (!this.#scale?.own && !$('scale-save').disabled) this.#save(); },
    });
  }

  open() {
    if (!this.#changed) this.#scale = findScale(this.#store.chosen().scale, this.#own) ?? findScale('major-and-minor-major');
    if (!this.#changed || !this.#steps.length) this.#steps = [...this.#scale.steps];
    this.#showName();
    this.#draw();
    $('scale-search').focus();
  }

  close() {
    this.#sound.stop();
  }

  /** Plays the scale where it is shown. */
  pressSpace() {
    this.#sound.play(this.#shown.run);
  }

  get #own() {
    return this.#store.own.scales.map(ownScale);
  }

  get #typedName() {
    return cleanName($('scale-name').value, SCALE_NAME);
  }

  /** Whether there are other notes than when it was opened. */
  get #changed() {
    return this.#steps.length > 0 && String(this.#steps) !== String(this.#scale?.steps ?? [0]);
  }

  get #shown() {
    const { root, position } = this.#store.chosen();
    return placesFor(this.#store.board(), this.#steps, root, position);
  }

  /** What to write on each note, by its step. */
  get #labels() {
    const { root, label } = this.#store.chosen();
    return label === 'degrees' ? new Map(degreeNames(this.#steps).map((name, i) => [this.#steps[i], name])) : namesOf(this.#steps, root);
  }

  /** A place for the fretboard, where frets are counted from the nut. */
  #named({ string, fret, step }) {
    return { string, fret: fret + this.#store.board().capo, root: step === 0, name: this.#labels.get(step) };
  }

  /** Plays the fretboard where it is clicked, whether or not the scale is there. */
  #pluck(string, fret) {
    const { strings, capo } = this.#store.board();
    const midi = strings[string].midi + fret;
    this.#sound.pluck({ string, fret: fret - capo, midi, step: (midi - this.#store.chosen().root + 120) % 12 });
  }

  // ---------- Scales ----------

  async #take(scale) {
    this.#sound.stop();
    this.#scale = scale;
    this.#steps = [...(scale?.steps ?? [0])];
    if (scale) this.#store.choose({ scale: scale.id });
    this.#showName();
    this.#draw();
  }

  #list() {
    listScales('scale', this.#own, {
      isOn: ({ id }) => id === this.#scale?.id,
      act: async (scale, { detail }) => {
        if (detail > 1) return; // It plays from the first click of two
        if (scale.id !== this.#scale?.id) {
          if (!await this.#mayLeave()) return;
          this.#take(scale);
        }
        this.pressSpace();
      },
    });
  }

  #listSaved() {
    fillList('scale-saved', this.#own.map((scale) => ({
      name: scale.name, about: degreeNames(scale.steps).join(' '), disabled: scale.id === this.#scale?.id, open: async () => { if (await this.#mayLeave()) this.#take(scale); },
    })));
  }

  async #startNew() {
    if (!await this.#mayLeave()) return;
    this.#take(null);
    $('scale-name').focus();
  }

  #toggle(step) {
    this.#sound.stop();
    this.#steps = this.#steps.includes(step) ? this.#steps.filter((other) => other !== step) : [...this.#steps, step].sort((a, b) => a - b);
    this.#draw();
  }

  /** Whether a scale that was changed can be left, asking if it was. */
  async #mayLeave() {
    if (!this.#changed) return true;
    const { answer } = await ask(`Save Scale${this.#typedName ? ` ${this.#typedName}` : ''}?`, { answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']] });
    return answer === 'save' ? this.#save() : answer === 'no';
  }

  /** Saves what is shown. What comes from the library becomes one of the user's own, by a name that is asked for. Returns whether it was. */
  async #save() {
    let name = this.#typedName;
    if (!this.#scale?.own) {
      const given = await ask('Create a Custom Scale?', { answers: [['create', 'Create'], ['', 'Cancel']], name: this.#scale && name === this.#scale.name ? cleanName(`My ${name}`, SCALE_NAME) : name });
      if (given.answer !== 'create') return false;
      name = cleanName(given.name, SCALE_NAME);
    }
    return this.#keep(name, this.#steps);
  }

  async #keep(name, steps) {
    const { own } = this.#store;
    const old = this.#scale?.own ? this.#scale.name : name;
    if (!name || (name.toLowerCase() !== (this.#scale?.own ? old.toLowerCase() : null) && own.hasScale(name) && !await this.#mayReplace(name))) return false;
    await own.saveScale({ name, steps: [...steps] }, old);
    this.#take(ownScale({ name, steps }));
    return true;
  }

  async #mayReplace(name) {
    const { answer } = await ask(`Replace Scale ${name}?`, { answers: [['replace', 'Replace'], ['', 'Cancel']] });
    return answer === 'replace';
  }

  /** Renames one of the user's own to what was typed. For others, that is only what it will be saved as. */
  async #takeName() {
    const name = this.#typedName;
    if (!this.#scale?.own || name === this.#scale.name) return;
    const steps = this.#steps; // Which may still be to be saved
    if (!await this.#keep(name, this.#scale.steps)) this.#showName();
    else if (String(steps) !== String(this.#steps)) {
      this.#steps = steps;
      this.#draw();
    }
  }

  async #remove() {
    const { name } = this.#scale;
    const { answer } = await ask(`Delete Scale ${name}?`, { answers: [['delete', 'Delete'], ['', 'Cancel']] });
    if (answer !== 'delete') return;
    await this.#store.own.removeScale(name);
    this.#take(findScale('major-and-minor-major'));
  }

  // ---------- Display ----------

  #showName() {
    $('scale-name').value = this.#scale?.name ?? '';
    this.#showButtons();
  }

  #showButtons() {
    $('scale-open').disabled = !this.#own.some(({ id }) => id !== this.#scale?.id);
    $('scale-save').disabled = this.#steps.length < 2 || !this.#typedName || (!this.#changed && this.#typedName === this.#scale?.name);
    $('scale-remove').disabled = !this.#scale?.own;
  }

  #draw() {
    const ready = this.#store.board();
    const { root, position, label } = this.#store.chosen();
    $('scale-instrument').value = ready.id;
    $('scale-tuning').replaceChildren(...this.#store.tuningOptions(ready));
    $('scale-tuning').value = ready.tuning;
    $('scale-root').value = root;
    $('scale-label').value = label;
    const positions = positionsOf(ready, this.#steps, root);
    const chosen = fillPositions($('scale-position'), positions, position);
    this.#drawNotes(root);
    const { skin, reversed, leftHanded } = this.#store.look();
    this.#board.show(ready, skin, { reversed, flipped: leftHanded });
    this.#board.mark(this.#shown.places.map((place) => this.#named(place)));
    this.#board.sound(null);
    this.#showPitch();
    const draw = ({ id, name, places }) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'way-pick' });
      button.setAttribute('aria-pressed', String(id === chosen));
      button.append(Object.assign(document.createElement('b'), { textContent: name }), drawScaleShape(places, ready.strings.length, { leftHanded, capo: ready.capo }));
      button.addEventListener('click', ({ detail }) => {
        if (detail > 1) return;
        this.#store.choose({ position: id });
        this.#draw();
        this.pressSpace();
      });
      const box = Object.assign(document.createElement('div'), { className: 'way' });
      box.append(button);
      return box;
    };
    $('scale-positions').replaceChildren(...[['Positions', false], ['Three Notes on Each String', true]].flatMap(([title, isThrees]) => {
      const some = positions.filter(({ threes }) => threes === isThrees);
      if (!some.length) return [];
      const group = Object.assign(document.createElement('div'), { className: 'ways' });
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', title);
      group.append(...some.map(draw));
      return [Object.assign(document.createElement('h3'), { textContent: title }), group];
    }));
    this.#list();
    this.#showButtons();
  }

  /** The twelve notes from the root, to put in the scale or take out of it. */
  #drawNotes(root) {
    const focused = document.activeElement?.dataset?.step;
    const names = namesOf(this.#steps, root);
    const every = Array.from({ length: 12 }, (_, step) => step);
    $('scale-notes').replaceChildren(...every.map((step) => {
      const isIn = this.#steps.includes(step);
      const { label } = this.#store.chosen();
      const steps = isIn ? this.#steps : [...this.#steps, step].sort((a, b) => a - b);
      const text = label === 'degrees' ? degreeNames(steps)[steps.indexOf(step)] // As it would be if it were in it
        : isIn ? names.get(step) : noteName(root + step, names.get(0).endsWith('♭') || names.get(0) === 'F');
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: text, disabled: step === 0, title: step ? (isIn ? 'Take It Out of the Scale' : 'Add It to the Scale') : 'The Root' });
      button.dataset.step = step;
      button.setAttribute('aria-pressed', String(isIn));
      button.addEventListener('click', () => this.#toggle(step));
      return button;
    }));
    if (focused) $('scale-notes').querySelector(`[data-step="${focused}"]`)?.focus();
  }
}
