// Practice with scales: one is chosen, and written out as a tab to play along with, in one place on the neck, on some of the
// strings, or with so many notes on each. The fretboard shows where the scale is, and each note as it is played.

import { ask } from './ask.js';
import { RHYTHMS, writeExercise } from './exercise.js';
import { Fretboard } from './fretboard.js';
import { say } from './notice.js';
import { noteName } from './notes.js';
import { ScaleSound } from './scale-sound.js';
import { fillScaleChoices, listScales, setUpPitch } from './scale-view.js';
import { degreeNames, findScale, fullName, namesOf, ownScale, placesFor, positionsOf, stringSets } from './scales.js';
import { makeHead, speeds } from './tab-head.js';
import { drawTextLines } from './tab-as-text.js';
import { drawTabLines } from './tab-picture.js';
import { tabSteps } from './tab-steps.js';
import { labelItems, setUpMenu } from './toolbar.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

const PADDING = 24; // Beside the tab, at both sides together
const SHOWS = { beats: 'Beats', board: 'Fretboard', info: 'Info', score: 'Score', tab: 'Tabs', text: 'Text' };
const COUNTS = ['One String', 'Two Strings', 'Three Strings', 'Four Strings'];
const EACH = [2, 3, 4]; // Notes to a string, which are listed
const OTHER = 'other';

/** A list of choices under a name. */
function groupOf(label, options) {
  const group = Object.assign(document.createElement('optgroup'), { label });
  group.append(...options);
  return group;
}

export class ScalePractice {
  #store;
  #transport;
  #board = new Fretboard($('drill-board'), { onPlay: ({ string, fret }) => this.#pluck(string, fret) });
  #plucked;
  #showPitch;
  #tab = null;
  #run = []; // The places that are played, from the lowest
  #lines = [];
  #mark = null; // Where it is being played

  /**
   * store has what that of the scale editor has, and more in chosen(): { position, strings, each, rhythm, bpm, show }, show being
   * which of SHOWS are on. It also has metronome and wait, for the player.
   */
  constructor(player, store) {
    this.#store = store;
    this.#plucked = new ScaleSound(player, { sound: () => store.sound(), onPlace: (place) => this.#board.sound(place && this.#named(place)), onProblem: say });
    const items = Object.entries(SHOWS).map(([part, name]) => ({ id: `drill-show-${part}`, name, on: () => store.chosen().show[part], act: () => this.#toggle(part) }));
    this.#transport = new Transport($('drill-transport'), 'drill', player, {
      steps: (backwards) => tabSteps(this.#tab, null, backwards),
      start: () => 0,
      metronome: store.metronome,
      wait: store.wait,
      sound: () => store.sound(),
      onStep: (column) => this.#follow(column),
      onBpm: (bpm) => {
        store.choose({ bpm });
        this.#tab = { ...this.#tab, bpm };
        this.#showInfo();
      },
      onRange: () => this.#showInfo(),
      onProblem: say,
    }, { row: true });
    this.#transport.looping = true;
    this.#transport.signature = '4/4';

    fillScaleChoices('drill');
    $('drill-rhythm').append(...RHYTHMS.map(({ id, name }) => new Option(name, id)));
    const choose = (id, change) => $(id).addEventListener('change', () => this.#change(change($(id).value)));
    choose('drill-instrument', (instrument) => ({ instrument }));
    choose('drill-tuning', (tuning) => ({ tuning }));
    choose('drill-root', (root) => ({ root: Number(root) }));
    choose('drill-position', (position) => ({ position }));
    choose('drill-rhythm', (rhythm) => ({ rhythm }));
    choose('drill-strings', (strings) => ({ strings }));
    $('drill-each').addEventListener('change', () => this.#chooseEach($('drill-each').value));
    this.#showPitch = setUpPitch('drill', store, (changes) => this.#change(changes));
    $('drill-genre').addEventListener('change', () => this.#list());
    $('drill-search').addEventListener('input', () => this.#list());
    $('drill-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { // Goes to the first, which only plays if it is clicked there
        const first = $('drill-list').querySelector('button');
        if (first?.ariaPressed === 'false') first.click();
      } else if (event.key === 'Escape' && $('drill-search').value) {
        $('drill-search').value = '';
        this.#list();
      } else return;
      event.preventDefault();
    });
    setUpMenu('drill-menu', $('view-scale-practice'), items, [{
      title: 'On the Strings',
      items: labelItems('drill-labels', () => store.chosen().labels, (labels) => this.#change({ labels })),
    }, {
      items: [{
        id: 'drill-show-numbers', name: 'Numbers of the Scale', on: () => store.chosen().label === 'degrees',
        act: () => this.#change({ label: store.chosen().label === 'degrees' ? 'notes' : 'degrees' }),
      }],
    }]);
    let width = 0;
    new ResizeObserver(() => {
      const now = $('drill-sheet').clientWidth;
      if (now > 0 && now !== width && this.#tab) this.#drawLines();
      width = now;
    }).observe($('drill-sheet'));
  }

  open() {
    this.#write();
    this.#transport.bpm = this.#tab.bpm;
    this.#draw();
    $('drill-sheet').focus();
  }

  close() {
    this.#transport.stop();
    this.#plucked.stop();
  }

  /** Plays or pauses. */
  pressSpace() {
    this.#transport.toggle();
  }

  /** Draws the tab again, as large as it is to be now. */
  redraw() {
    this.#drawLines();
  }

  // ---------- What to practice ----------

  get #own() {
    return this.#store.own.scales.map(ownScale);
  }

  get #scale() {
    return findScale(this.#store.chosen().scale, this.#own) ?? findScale('major-and-minor-major');
  }

  /** Where the scale is, as it is to be played. */
  get #where() {
    const chosen = this.#store.chosen();
    return placesFor(this.#store.board(), this.#scale.steps, chosen.root, chosen);
  }

  #change(changes) {
    this.#store.choose(changes);
    this.#write();
    this.#draw();
    this.#transport.refresh();
  }

  /** The most notes that there is room for on every string, somewhere on the neck. */
  get #mostEach() {
    const ready = this.#store.board();
    const { strings, root } = this.#store.chosen();
    let most = 0;
    while (most < ready.frets && positionsOf(ready, this.#scale.steps, root, { strings, each: most + 1 }).length) most++;
    return most;
  }

  /** Takes how many notes to play on each string, or asks for it. */
  async #chooseEach(value) {
    if (value !== OTHER) {
      this.#change({ each: Number(value) });
      return;
    }
    const { each } = this.#where;
    $('drill-each').value = each; // Until there is another
    const max = this.#mostEach;
    if (!max) return;
    const { answer, name } = await ask(`Notes per String, 1 to ${max}`, { answers: [['yes', 'OK'], ['', 'Cancel']], number: { min: 1, max, value: each || Math.min(3, max) } });
    if (answer === 'yes') this.#change({ each: Number(name) });
  }

  /** Writes out the exercise. */
  #write() {
    const ready = this.#store.board();
    const { root, rhythm, bpm } = this.#store.chosen();
    this.#run = this.#where.run;
    this.#tab = writeExercise(ready, { run: this.#run, steps: this.#scale.steps, root, rhythm, bpm, bars: [] });
  }

  #list() {
    listScales('drill', this.#own, {
      isOn: ({ id }) => id === this.#scale.id,
      // Like the songs: chosen by one click, played by another, and stopped by the next
      act: (scale, { detail }) => {
        if (scale.id !== this.#scale.id) this.#change({ scale: scale.id });
        else if (!this.#transport.playing) this.#transport.toggle();
        else if (detail < 2) this.#transport.stop();
      },
    });
  }

  // ---------- Playing ----------

  /** Plays the fretboard where it is clicked, whether or not the scale is there. */
  #pluck(string, fret) {
    this.#transport.stop();
    const { strings, capo } = this.#store.board();
    const midi = strings[string].midi + fret;
    this.#plucked.pluck({ string, fret: fret - capo, midi, step: (midi - this.#store.chosen().root + 120) % 12 });
  }

  /** Shows the column that is played, or none for null. */
  #follow(column) {
    this.#mark?.remove();
    this.#mark = null;
    if (column === null) {
      this.#board.sound(null);
      return;
    }
    const { cells } = this.#tab.columns[column];
    const string = cells.findIndex(Boolean);
    const place = string < 0 ? null : { string, fret: cells[string].fret };
    if (place) this.#board.sound(this.#named({ ...place, step: this.#run.find((one) => one.string === string && one.fret === place.fret).step }));
    const line = this.#lines.find(({ from, to }) => column >= from && column <= to);
    if (!line) return;
    this.#mark = Object.assign(document.createElement('div'), { className: 'played-column' });
    this.#mark.style.left = `${Math.max(line.edges[column - line.from], line.x(column) - 14)}px`;
    this.#mark.style.width = '28px';
    line.box.append(this.#mark);
    const board = $('drill-board'); // It stays at the top while the lines go by
    $('drill-sheet').style.scrollPaddingTop = `${getComputedStyle(board).position === 'sticky' ? board.offsetHeight : 0}px`;
    line.box.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Display ----------

  #toggle(part) {
    const { show } = this.#store.chosen();
    const changes = { [part]: !show[part] };
    // One of the two is always there
    if (part === 'tab' && show.tab) changes.score = true;
    if (part === 'score' && show.score) changes.tab = true;
    this.#store.choose({ show: { ...show, ...changes } });
    this.#draw();
  }

  /** A place for the fretboard, where frets are counted from the nut. */
  #named({ string, fret, step }) {
    const { root, label } = this.#store.chosen();
    const { steps } = this.#scale;
    return { string, fret: fret + this.#store.board().capo, root: step === 0, name: label === 'degrees' ? degreeNames(steps)[steps.indexOf(step)] : namesOf(steps, root).get(step) };
  }

  #showInfo() {
    const { show, root } = this.#store.chosen();
    const { steps } = this.#scale;
    const { tuning, tunings, capo } = this.#store.board();
    const { pace } = this.#transport;
    const chosen = (id) => $(id).selectedOptions[0]?.text ?? '';
    const head = show.info ? [makeHead([`Notes: ${[...namesOf(steps, root).values()].join(' ')}`, `Formula: ${degreeNames(steps).join(' ')}`], [
      ['Tuning', tunings.find(({ id }) => id === tuning).name], ['Capo', capo || 'None'], ['Transpose', $('drill-transpose').value.replace('-', '−')],
      ['Key', namesOf(steps, root).get(0)], ['Strings', chosen('drill-strings')], ['Notes per String', chosen('drill-each')],
      ['Position', chosen('drill-position').replace('Position ', '')],
      ['BPM', pace ? speeds(pace) : this.#tab.bpm],
    ])] : [];
    $('drill-info').replaceChildren(...head);
  }

  /** Lists the strings that can be played by themselves, and the positions, and shows which are chosen. */
  #fillPlaces(ready, { positions, position, each }) {
    const { strings } = this.#store.chosen();
    const nameOf = (some) => `${some.length > 1 ? `${some[0] + 1}–${some.at(-1) + 1}` : some[0] + 1}: ${some.map((string) => noteName(ready.strings[string].midi)).join(' ')}`;
    $('drill-strings').replaceChildren(new Option('All', 'all'), ...stringSets(ready).map((sets, i) => groupOf(COUNTS[i], sets.map(({ id, strings: some }) => new Option(nameOf(some), id)))));
    $('drill-strings').value = strings;
    if (!$('drill-strings').value) $('drill-strings').value = 'all'; // Another instrument may not have those
    const listed = [...new Set([...EACH, ...(each ? [each] : [])])].sort((a, b) => a - b);
    $('drill-each').replaceChildren(new Option('Any', 0), ...listed.map((count) => Object.assign(new Option(count), { disabled: count > this.#mostEach })), new Option('Other…', OTHER));
    $('drill-each').value = each;
    $('drill-position').replaceChildren(...(each && positions.length ? [] : [new Option('Whole Fretboard', 'all')]), ...positions.map(({ id, name }) => new Option(name, id)));
    $('drill-position').value = position;
  }

  #draw() {
    const ready = this.#store.board();
    const look = this.#store.look();
    const { root, rhythm, show } = this.#store.chosen();
    const where = this.#where;
    $('drill-name').textContent = fullName(this.#scale, root);
    $('drill-instrument').value = ready.id;
    $('drill-tuning').replaceChildren(...this.#store.tuningOptions(ready));
    $('drill-tuning').value = ready.tuning;
    $('drill-root').value = root;
    this.#fillPlaces(ready, where);
    this.#showPitch();
    $('drill-rhythm').value = rhythm;
    $('drill-board').hidden = !show.board;
    this.#board.show(ready, look.skin, { reversed: look.reversed, flipped: look.leftHanded });
    this.#board.mark(where.places.map((place) => this.#named(place)));
    this.#showInfo();
    this.#drawLines();
    this.#list();
    this.#transport.measure();
  }

  #drawLines() {
    const { show, rhythm, labels } = this.#store.chosen();
    this.#mark = null;
    const width = Math.max(320, $('drill-sheet').clientWidth - PADDING) / this.#store.zoom();
    this.#lines = show.text ? drawTextLines(this.#tab, { width, scored: show.score, counted: show.beats }) : drawTabLines(this.#tab, {
      width, tabbed: show.tab, scored: show.score, counted: show.beats, labels, fingered: true, even: true, column: Number(rhythm) > 2 ? 22 : undefined,
    });
    $('drill-lines').replaceChildren(...this.#lines.map(({ box }) => box));
  }
}
