// The chord editor: lists chords by name, root or kind on the left, shows every way to play the one chosen, and
// keeps the user's own.

import { ask } from './ask.js';
import { ChordMaker } from './chord-maker.js';
import { drawShape } from './chord-shape.js';
import { neckOf, ownChord, raisedWay } from './chord-ways.js';
import { CATEGORIES, ROOTS, chordsIn, findChords, nameNotes, raised } from './chords.js';
import { INSTRUMENTS, learnTuning } from './instruments.js';
import { say } from './notice.js';
import { CHORD_NAME, cleanName } from './own.js';
import { makeStepper } from './stepper.js';
import { fillList, picture, setUpIcons, setUpName } from './toolbar.js';
import { findVoicings } from './voicings.js';

const $ = (id) => document.getElementById(id);

const RING = 4.2; // Seconds a chord sounds
const PAUSE = 1.3; // From a chord to its arpeggio
const NEXT = 0.3; // From each note of that to the next
const AHEAD = 0.08; // How long before a note is due it is handed over
const OWN = 'own'; // The category of the user's own
const PENCIL = 'M4 20L5 15.5L16 4.5L19.5 8L8.5 19L4 20M13.5 7L17 10.5';

export class ChordView {
  #player;
  #store;
  #maker;
  #root = 0; // Chosen to browse, or null for all
  #chord = null;
  #ways = [];
  #known = { key: '', ways: new Map() }; // The ways to play chords that were found before, with one tuning
  #fits = undefined; // Which ways to show, if what is looked for is about how it is played
  #sounding = null; // The chord that it is with the capo
  #at = 0; // The way chosen
  #showCapo;
  #moved = 0; // Half steps that it has been transposed by
  #showMoved;
  #buttons = new Map(); // In the list, by the chord of each
  #editing = null; // What the maker was opened on: { chord, way }, or null for a new chord
  #run = 0; // Goes up with everything that is played, so that what was playing can tell

  /**
   * store has board(), what it is set to: { instrument, tuning, capo, ready }, ready being
   * from setUp(); choose({ instrument, tuning, capo }) to change any of them; own, an Own;
   * sound(); look(), which is { leftHanded }; and tuningOptions(ready).
   */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
    this.#maker = new ChordMaker({
      leftHanded: () => store.look().leftHanded,
      play: (midis) => this.#play(midis),
      done: (made) => this.#takeMade(made),
    });

    $('chord-search').addEventListener('input', () => {
      this.#root = null;
      this.#list();
    });
    $('chord-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.pressSpace();
    });
    $('chord-root').append(new Option('All', ''), ...ROOTS.map(({ names: [name] }, tonic) => new Option(name, tonic)));
    $('chord-root').addEventListener('change', () => {
      this.#root = $('chord-root').value === '' ? null : Number($('chord-root').value);
      $('chord-search').value = '';
      if ($('chord-category').value === OWN) $('chord-category').value = 'all';
      this.#list();
    });
    this.#showMoved = makeStepper('chord-transpose', (moved) => this.#transpose(moved));
    $('chord-category').append(new Option('My Custom Chords', OWN), ...CATEGORIES.map(({ id, name }) => new Option(name, id)));
    $('chord-category').value = 'all';
    $('chord-category').addEventListener('change', () => {
      if ($('chord-category').value === OWN) {
        this.#root = null;
        $('chord-search').value = '';
      } else if (this.#root === null && !$('chord-search').value.trim()) this.#root = this.#chord?.tonic ?? 0;
      this.#list();
    });
    $('chord-instrument').append(...INSTRUMENTS.map(({ id, name }) => new Option(name, id)));
    $('chord-instrument').addEventListener('change', () => this.#choose({ instrument: $('chord-instrument').value }));
    $('chord-tuning').addEventListener('change', () => this.#choose({ tuning: $('chord-tuning').value }));
    this.#showCapo = makeStepper('chord-capo', (capo) => this.#choose({ capo }));
    setUpIcons('chord', 'Chord', {
      list: 'chord-saved',
      onOpen: () => this.#listSaved(),
      todo: { new: () => this.#startNew(), save: () => this.#save(), remove: () => this.#remove() },
    });
    setUpName('chord-name', {
      typed: () => this.#showBook(),
      take: () => this.#takeName(),
      restore: () => {
        this.#showName();
        this.#showBook();
      },
      enter: () => { if (this.#chord && !this.#chord.saved && !$('chord-save').disabled) this.#save(); },
    });
  }

  open() {
    this.refresh();
    $('chord-search').focus();
    $('chord-search').select();
  }

  close() {
    this.#run++;
    this.#player.stop();
  }

  /** Draws it all again, with the same way chosen or the one at a place. */
  refresh(at = this.#at) {
    this.#showBoard();
    this.#list();
    if (at < this.#ways.length) this.#pick(at);
  }

  /** Plays the way chosen. */
  pressSpace() {
    if (this.#way) this.#play(this.#way.midis, true);
  }

  async #choose(changes) {
    if (!await this.#mayLeave()) {
      this.#showBoard();
      return;
    }
    const at = 'capo' in changes ? this.#at : 0; // The shapes are the same with any capo
    this.#store.choose(changes);
    this.refresh(at);
  }

  #showBoard() {
    const { ready } = this.#store.board();
    $('chord-instrument').value = ready.id;
    $('chord-tuning').replaceChildren(...this.#store.tuningOptions(ready));
    $('chord-tuning').value = ready.tuning;
    $('chord-capo').max = ready.frets;
    this.#showCapo(ready.capo);
    this.#player.prepare(this.#store.sound()).catch(() => {}); // Reported if it still fails when played
  }

  /** The user's own chords with something in their names. */
  #ownList(typed) {
    return this.#store.own.chords(this.#store.board().ready.id)
      .filter(({ name }) => plain(name).includes(plain(typed)))
      .map((saved) => ({ saved, name: saved.name, full: `${saved.tuning.name} Tuning` }));
  }

  /** Every way to play a chord from the library, of those that the category is about, or only those that fit. */
  #waysOf(chord, fits = this.#fits) {
    const { ready } = this.#store.board();
    const frets = ready.frets - ready.capo;
    const key = `${ready.id} ${ready.strings.map(({ midi }) => midi)} ${frets}`;
    if (this.#known.key !== key) this.#known = { key, ways: new Map() };
    const { ways } = this.#known;
    if (!ways.has(chord.id)) ways.set(chord.id, findVoicings(chord, { strings: ready.strings, frets }));
    return fits ? ways.get(chord.id).filter(fits) : ways.get(chord.id);
  }

  #inCategory(id, root) {
    const { fits } = CATEGORIES.find((category) => category.id === id);
    this.#fits = fits;
    const chords = chordsIn(id, root);
    return fits ? chords.filter((chord) => this.#waysOf(chord, fits).length) : chords;
  }

  #found() {
    const typed = $('chord-search').value.trim();
    const category = $('chord-category').value;
    this.#fits = undefined;
    const own = this.#ownList(typed);
    if (category === OWN) return own;
    if (!typed) return this.#inCategory(category, this.#root);
    const { kinds, fits } = CATEGORIES.find(({ id }) => id === category);
    const found = findChords(typed);
    if (!found.length && !own.length) {
      // Perhaps what was typed is a kind to look for, such as triads
      const meant = typed.length > 2 && CATEGORIES.find(({ name }) => name.toLowerCase().split(' ').some((word) => word.startsWith(typed.toLowerCase())));
      if (meant) return this.#inCategory(meant.id, this.#root ?? 0);
      if ('my custom chords'.split(' ').some((word) => word.startsWith(typed.toLowerCase()))) return this.#ownList('');
    }
    this.#fits = fits;
    if (fits) return found.filter((chord) => this.#waysOf(chord, fits).length);
    if (category === 'slash') return found[0]?.bass != null ? found : chordsIn('slash', found[0]?.tonic ?? null).filter(({ name }) => plain(name).startsWith(plain(typed)));
    return [...(category === 'all' ? own : []), ...found.filter(({ kind }) => !kinds || kinds.includes(kind))];
  }

  /** Lists what goes with the choices, and shows the first, or wanted if it is there. */
  #list(wanted = this.#chord) {
    const typed = $('chord-search').value.trim();
    const category = $('chord-category').value;
    const groups = grouped(this.#found(), { typed, category, root: this.#root });
    const found = groups.flatMap(([, chords]) => chords);
    this.#buttons.clear();
    $('chord-list').replaceChildren(...groups.flatMap(([name, chords]) => [
      ...(name ? [Object.assign(document.createElement('h3'), { textContent: name })] : []), ...chords.map((chord) => this.#makeButton(chord)),
    ]));
    $('chord-root').value = this.#root ?? '';
    if (this.#chord?.draft) { // It stays until it is saved or left
      this.#show(this.#chord);
      return;
    }
    const at = typed ? 0 : Math.max(0, found.findIndex((chord) => wanted && chord.name === wanted.name && Boolean(chord.saved) === Boolean(wanted.saved)));
    this.#show(found[at] ?? null);
    if (at) [...this.#buttons.values()][at].scrollIntoView({ block: 'nearest' });
    else $('chord-list').scrollTop = 0;
  }

  #makeButton(chord) {
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    button.append(
      Object.assign(document.createElement('span'), { textContent: chord.name }),
      // The root is in its name already
      Object.assign(document.createElement('span'), { textContent: chord.saved ? chord.full : chord.full.slice(chord.root.length + 1) }));
    button.addEventListener('click', async ({ detail }) => {
      if (detail > 1 || !await this.#mayLeave()) return; // It plays from the first click of two
      this.#show(chord);
      this.pressSpace();
    });
    this.#buttons.set(chord, button);
    return button;
  }

  #show(chord) {
    if (chord?.draft) chord = this.#draftOf(chord.draft);
    else if (chord?.saved) {
      // It belongs to a tuning, so that is gone to
      const { ready } = this.#store.board();
      const { name, notes } = chord.saved.tuning;
      const tuning = learnTuning(INSTRUMENTS.find(({ id }) => id === ready.id), name, notes);
      if (tuning && tuning.id !== ready.tuning) {
        this.#store.choose({ tuning: tuning.id });
        this.#showBoard();
      }
      chord = ownChord(chord.saved, this.#store.board().ready);
    }
    if (chord?.draft || chord?.name !== this.#chord?.name || Boolean(chord?.saved) !== Boolean(this.#chord?.saved)) this.#moved = 0;
    const typed = this.#chord?.draft && chord?.draft ? $('chord-name').value : null; // It may have been given another name
    this.#chord = chord;
    for (const [{ name, saved }, button] of this.#buttons) button.setAttribute('aria-pressed', String(name === chord?.name && Boolean(saved) === Boolean(chord.saved)));
    const { ready } = this.#store.board();
    this.#sounding = chord && !chord.way ? raised(chord, ready.capo) : chord;
    this.#showName();
    if (typed !== null) $('chord-name').value = typed;
    this.#at = 0;
    this.#ways = !chord ? [] : chord.way ? [chord.way] : this.#waysOf(chord).map((way) => raisedWay(way, ready.capo));
    $('chord-ways').scrollTop = 0;
    $('chord-ways').replaceChildren(...this.#ways.map((way, i) => this.#drawWay(chord, way, i)));
    if (!this.#ways.length) $('chord-ways').append(Object.assign(document.createElement('p'), { className: 'chord-none', textContent: this.#whyNone(chord) }));
    this.#pick(0);
    this.#showTransposer();
    this.#showBook();
  }

  #showTransposer() {
    this.#showMoved(this.#moved);
    const canMove = this.#chord && !this.#chord.draft && this.#inLibrary;
    if (!canMove) for (const id of ['', '-down', '-up']) $(`chord-transpose${id}`).disabled = true;
    else $('chord-transpose').disabled = false;
  }

  /** The chord shown as one in the library, or null for one of the user's own that has no other name. */
  get #inLibrary() {
    if (!this.#chord?.saved) return this.#chord;
    const { capo } = this.#store.board().ready;
    return nameNotes(this.#way.midis.filter((midi) => midi !== null).map((midi) => midi - capo));
  }

  /** Goes to the same kind of chord, moved half steps from where it began, played as near to the same way as can be. */
  #transpose(moved) {
    const semitones = moved - this.#moved;
    const { frets } = this.#way ?? {};
    const chord = raised(this.#inLibrary, ((semitones % 12) + 12) % 12);
    const category = CATEGORIES.find(({ id }) => id === $('chord-category').value);
    $('chord-search').value = '';
    this.#root = chord.tonic;
    if (!category || !this.#inCategory(category.id, this.#root).some(({ id }) => id === chord.id)) $('chord-category').value = chord.bass === null ? 'all' : 'slash';
    this.#list(chord);
    if (this.#chord?.id !== chord.id) this.#show(chord);
    this.#moved = moved;
    this.#showTransposer();
    if (!frets || !this.#ways.length) return;
    const unlike = this.#ways.map((way) => way.frets.reduce((sum, fret, string) => {
      const before = frets[string];
      return sum + (fret === null || before === null ? (fret === before ? 0 : 5) : Math.abs(fret - before - semitones));
    }, 0));
    this.#pick(unlike.indexOf(Math.min(...unlike)));
  }

  #pick(i) {
    this.#at = i;
    [...$('chord-ways').querySelectorAll('.way-pick')].forEach((button, at) => button.setAttribute('aria-pressed', String(at === i)));
  }

  get #way() {
    return this.#ways[this.#at];
  }

  #whyNone(chord) {
    if (chord) return 'There is no way to play that chord with this tuning';
    if ($('chord-category').value === OWN && !$('chord-search').value.trim()) return 'You have not made any chords for this instrument yet';
    return $('chord-search').value.trim() ? 'No chord has that name' : 'There are none like that with this tuning';
  }

  #drawWay(chord, way, i) {
    const box = Object.assign(document.createElement('div'), { className: 'way' });
    const button = (className, title, act, ...content) => {
      const element = Object.assign(document.createElement('button'), { type: 'button', className, title });
      element.append(...content);
      element.addEventListener('click', act);
      return element;
    };
    const choose = ({ detail }) => {
      if (detail > 1) return; // It plays from the first click of two
      this.#pick(i);
      this.pressSpace();
    };
    const pick = button('way-pick', '', choose, drawShape(this.#sounding, way, this.#store.look().leftHanded));
    pick.setAttribute('aria-label', `${chord.name}, ${[...way.frets].reverse().map((fret) => fret ?? 'x').join(' ')}`);
    box.append(pick);
    const tools = Object.assign(document.createElement('div'), { className: 'way-tools' });
    tools.append(button('', 'Edit', () => {
      this.#pick(i);
      this.#edit();
    }, picture(PENCIL)));
    box.append(tools);
    return box;
  }

  /** Opens the way chosen in the maker. */
  #edit() {
    const { name, way } = this.#chord;
    this.#editing = { chord: this.#chord, way: this.#way };
    this.#maker.open(`Edit ${name}`, neckOf(this.#store.board().ready), { shape: this.#way, name: way ? this.#typedName || name : '', tonic: this.#sounding.tonic });
  }

  // ---------- The user's own ----------

  #showName() {
    $('chord-name').value = this.#chord?.name ?? ''; // Of a chord from the library, it is only what it will be saved as
    $('chord-name').disabled = !this.#chord;
  }

  get #typedName() {
    return cleanName($('chord-name').value, CHORD_NAME);
  }

  #showBook() {
    const own = this.#store.own.chords(this.#store.board().ready.id);
    const { saved } = this.#chord ?? {};
    $('chord-open').disabled = !own.some(({ name }) => name !== saved?.name);
    $('chord-save').disabled = !this.#way || !this.#typedName || (!this.#chord.draft && this.#typedName === this.#chord.name);
    $('chord-remove').disabled = !saved;
  }

  #listSaved() {
    fillList('chord-saved', this.#store.own.chords(this.#store.board().ready.id).map((chord) => ({
      name: chord.name, about: `${chord.tuning.name} Tuning`, disabled: chord.name === this.#chord?.saved?.name, open: async () => { if (await this.#mayLeave()) this.#showOwn(chord); },
    })));
  }

  #showOwn(chord) {
    this.#chord = null;
    $('chord-category').value = OWN;
    $('chord-search').value = '';
    this.#root = null;
    this.#list({ name: chord.name, saved: chord });
  }

  async #startNew() {
    if (!await this.#mayLeave()) return;
    this.#editing = null;
    this.#maker.open('New Chord', neckOf(this.#store.board().ready));
  }

  /** Shows a chord from the maker, still to be saved, unless it is as it was. */
  #takeMade({ name, frets, fingers, tonic }) {
    const { ready } = this.#store.board();
    const { chord: before, way } = this.#editing ?? {};
    const same = (a, b) => String(a) === String(b);
    const isOwn = Boolean(before?.way);
    if (before && same(frets, way.frets) && same(fingers, way.fingers) && tonic === this.#sounding.tonic && (!isOwn || name === this.#typedName)) return;
    const { name: tuned, notes } = ready.tunings.find(({ id }) => id === ready.tuning);
    const made = { instrument: ready.id, name: cleanName(name, CHORD_NAME), tuning: { name: tuned, notes }, frets, fingers, tonic: (tonic - ready.capo + 12) % 12 };
    const saved = before?.saved ?? null;
    const from = before?.draft ? before.draft.from : before ?? null;
    this.#show({ draft: { made, saved, from } });
    $('chord-name').value = made.name;
    this.#showBook();
    this.pressSpace();
  }

  /** What the maker made, in the form of the others. draft is { made, saved, from }: the chord, the one of the user's own that it changes, if any, and what was shown before. */
  #draftOf(draft) {
    return { ...ownChord(draft.made, this.#store.board().ready), saved: draft.saved, draft };
  }

  /** Whether a chord that was changed can be left, asking if there is one. */
  async #mayLeave() {
    const { draft } = this.#chord ?? {};
    if (!draft) return true;
    const { answer } = await ask(`Save Chord ${this.#typedName || draft.made.name}?`, { answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']] });
    if (answer === 'save') return this.#save();
    if (answer !== 'no') return false;
    this.#chord = null; // Forgotten, so that nothing asks again
    this.#show(draft.from);
    return true;
  }

  /** Saves what is shown. What comes from the library becomes a chord of the user's own, by a name that is asked for. Returns whether it was. */
  async #save() {
    const { draft, saved } = this.#chord;
    if (!draft && saved) {
      await this.#takeName();
      return true;
    }
    let name = this.#typedName;
    if (!saved) {
      const given = await ask('Create a Custom Chord?', { answers: [['create', 'Create'], ['', 'Cancel']], name: draft?.from && name === draft.from.name ? cleanName(`My ${name}`, CHORD_NAME) : name });
      if (given.answer !== 'create') return false;
      name = cleanName(given.name, CHORD_NAME);
    }
    if (!name) return false;
    const { ready } = this.#store.board();
    const { name: tuned, notes } = ready.tunings.find(({ id }) => id === ready.tuning);
    const { frets, fingers } = this.#way;
    const chord = draft ? { ...draft.made, name }
      : { instrument: ready.id, name, tuning: { name: tuned, notes }, frets, fingers, tonic: (this.#sounding.tonic - ready.capo + 12) % 12 };
    const { own } = this.#store;
    if (name.toLowerCase() !== saved?.name.toLowerCase() && own.hasChord(chord) && !await this.#mayReplace(name)) return false;
    if (saved) await own.renameChord(saved, chord);
    else await own.saveChord(chord);
    this.#showOwn(chord);
    return true;
  }

  /** Renames one of the user's own to what was typed. For others, that is only what it will be saved as. */
  async #takeName() {
    const { saved, draft } = this.#chord ?? {};
    const name = this.#typedName;
    if (draft || !saved || name === saved.name) return;
    const chord = { ...saved, name };
    if (!name || (name.toLowerCase() !== saved.name.toLowerCase() && this.#store.own.hasChord(chord) && !await this.#mayReplace(name))) {
      this.#showName();
      this.#showBook();
      return;
    }
    await this.#store.own.renameChord(saved, chord);
    this.#showOwn(chord);
  }

  async #mayReplace(name) {
    const { answer } = await ask(`Replace Chord ${name}?`, { answers: [['replace', 'Replace'], ['cancel', 'Cancel']] });
    return answer === 'replace';
  }

  async #remove() {
    const chord = this.#chord;
    const { answer } = await ask(`Delete Chord ${chord.saved.name}?`, { answers: [['delete', 'Delete'], ['cancel', 'Cancel']] });
    if (answer !== 'delete') return;
    await this.#store.own.removeChord(chord.saved);
    this.#chord = null;
    this.#list();
  }

  // ---------- Playing ----------

  /** Strums a chord, its notes given by string. arpeggio also plays them one at a time after that, up and back down. */
  async #play(midis, arpeggio = false) {
    const run = ++this.#run;
    this.#player.stop();
    try {
      const sound = this.#store.sound();
      await this.#player.prepare(sound);
      if (run !== this.#run) return;
      // From the string nearest the ceiling
      const notes = midis.flatMap((midi, string) => (midi === null ? [] : [{ string, midi }])).reverse();
      const { context } = this.#player;
      let next = context.currentTime + 0.03;
      this.#player.strum(notes, sound, next, RING);
      if (!arpeggio) return;
      next += PAUSE;
      for (const note of [...notes, ...notes.toReversed().slice(1)]) {
        await new Promise((resolve) => { setTimeout(resolve, Math.max(0, next - AHEAD - context.currentTime) * 1000); });
        if (run !== this.#run) return;
        this.#player.pluck(note, sound, next, RING, notes.indexOf(note) / Math.max(1, notes.length - 1));
        next += NEXT;
      }
    } catch (error) {
      say(`The recording could not be played: ${error.message}`);
    }
  }
}

/** Chords under headings, as [name, chords]: by kind for one root, by root for them all, and by neither for a few that were looked for. */
function grouped(chords, { typed, category, root }) {
  if (!chords.length) return [];
  if (typed || category === OWN) return [[null, chords]];
  if (root === null) return ROOTS.map(({ names: [name] }, tonic) => [name, chords.filter((chord) => chord.tonic === tonic)]).filter(([, list]) => list.length);
  if (category !== 'all') return [[null, chords]];
  const groups = CATEGORIES.filter(({ id, kinds }) => kinds && id !== 'slash');
  return groups.map((group) => [group.name, chords.filter(({ kind }) => groups.find(({ kinds }) => kinds.includes(kind)) === group)]).filter(([, list]) => list.length);
}

const plain = (text) => text.toLowerCase().replaceAll('♯', '#').replaceAll('♭', 'b');
