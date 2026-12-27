// Practice with scales: one is chosen, and written out as a tab to play along with, by itself or over a chord
// progression. The fretboard shows where the scale is, and each note as it is played.

import { chordsOf, fingerOf, shapeName } from './arrange.js';
import { ask } from './ask.js';
import { drawShape } from './chord-shape.js';
import { ChordSound, playButton } from './chord-sound.js';
import { firstShape } from './chord-ways.js';
import { RHYTHMS, keyOf, writeExercise } from './exercise.js';
import { Fretboard } from './fretboard.js';
import { say } from './notice.js';
import { SCALE_NAME, cleanName } from './own.js';
import { PROGRESSIONS, chordsIn, ownProgression, readProgression } from './progressions.js';
import { fillPositions, fillScaleChoices, listScales, setUpPitch } from './scale-view.js';
import { degreeNames, findScale, fullName, namesOf, ownScale, placesFor, positionsOf } from './scales.js';
import { SongStage } from './song-stage.js';
import { isStrum, strokesOf, strummedSteps } from './strumming.js';
import { FINGERS } from './tab.js';
import { makeHead } from './tab-head.js';
import { drawTabLines } from './tab-picture.js';
import { tabSteps } from './tab-steps.js';
import { fillList, makeTicks, setUpIcons, setUpMenu } from './toolbar.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

const PADDING = 24; // Beside the tab, at both sides together
const SHOWS = { chords: 'Chords', board: 'Fretboard', info: 'Info', score: 'Score', strumming: 'Strumming', tab: 'Tab' };
const HEARS = { hearNotes: 'Scale', hearChords: 'Chords' };
const NONE = 'none'; // No progression

export class ScalePractice {
  #store;
  #transport;
  #stage = new SongStage();
  #board = new Fretboard($('drill-board'));
  #chordSound;
  #showPitch;
  #ticks;
  #tab = null;
  #run = []; // The places that are played, from the lowest
  #lines = [];
  #mark = null; // Where it is being played

  /**
   * store has what that of the scale editor has, and more in chosen(): { rhythm, progression, bpm, show }, show being
   * which of SHOWS and HEARS are on. It also has metronome and wait, for the player.
   */
  constructor(player, store) {
    this.#store = store;
    this.#chordSound = new ChordSound(player, () => store.sound(), say);
    const items = (names, id = 'drill-show') => Object.entries(names).map(([part, name]) => ({ id: `${id}-${part}`, name, on: () => store.chosen().show[part], act: () => this.#toggle(part) }));
    this.#ticks = makeTicks(items(HEARS, 'drill'));
    this.#transport = new Transport($('drill-transport'), 'drill', player, {
      steps: (backwards) => this.#steps(backwards),
      start: () => 0,
      metronome: store.metronome,
      wait: store.wait,
      sound: () => store.sound(),
      onStep: (column, now) => this.#follow(column, now),
      onBpm: (bpm) => {
        store.choose({ bpm });
        this.#tab = { ...this.#tab, bpm };
        this.#showInfo();
      },
      onRange: () => this.#showInfo(),
      onProblem: say,
    }, { row: true, beside: this.#ticks.elements, stage: this.#stage.element });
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
    choose('drill-progression', (progression) => ({ progression, ...(progression === NONE ? {} : { show: { ...store.chosen().show, hearChords: true } }) }));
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
    setUpIcons('drill', 'Progression', {
      list: 'drill-saved', onOpen: () => this.#listSaved(), todo: { new: () => this.#editProgression(null), edit: () => this.#editProgression(this.#progression), remove: () => this.#remove() },
    });
    setUpMenu('drill-menu', $('view-scale-practice'), [...items(SHOWS), {
      id: 'drill-show-numbers', name: 'Numbers of the Scale', on: () => store.chosen().label === 'degrees',
      act: () => this.#change({ label: store.chosen().label === 'degrees' ? 'notes' : 'degrees' }),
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
    this.#chordSound.stop();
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

  get #progressions() {
    return this.#store.own.progressions.map(ownProgression);
  }

  /** The progression chosen, or null. */
  get #progression() {
    const { progression } = this.#store.chosen();
    return [...this.#progressions, ...PROGRESSIONS].find(({ id }) => id === progression) ?? null;
  }

  #change(changes) {
    this.#store.choose(changes);
    this.#write();
    this.#draw();
    this.#transport.refresh();
  }

  /** Writes out the exercise. */
  #write() {
    const ready = this.#store.board();
    const { root, position, rhythm, bpm } = this.#store.chosen();
    const { steps } = this.#scale;
    const { run } = placesFor(ready, steps, root, position);
    this.#run = run;
    const heard = this.#progression ? chordsIn(this.#progression.chords, namesOf(steps, root).get(0)) : [];
    const bars = heard.map((bar) => bar.map((chord) => shapeName(chord, keyOf(steps, root), ready.capo)));
    this.#tab = writeExercise(ready, { run, steps, root, rhythm, bpm, bars });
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

  #listSaved() {
    fillList('drill-saved', this.#progressions.map(({ id, name, chords }) => ({
      name, about: chords, disabled: id === this.#store.chosen().progression, open: () => this.#change({ progression: id }),
    })));
  }

  // ---------- The user's own progressions ----------

  /** Asks for the chords of a progression, and saves it. */
  async #editProgression(old) {
    const { own } = this.#store;
    const { root } = this.#store.chosen();
    const name = namesOf(this.#scale.steps, root).get(0);
    const dialog = $('progression-details');
    $('progression-title').textContent = old ? 'Edit Progression' : 'New Progression';
    $('progression-name').value = old?.name ?? '';
    $('progression-chords').value = old ? chordsIn(old.chords, name).map((bar) => bar.join('-')).join('  ') : '';
    const read = () => readProgression($('progression-chords').value, root);
    const update = () => {
      const { chords, wrong } = read();
      $('progression-message').textContent = wrong ? `${wrong} is not a chord` : chords ? `In any key: ${chords.replaceAll(' ', '  ')}` : 'One chord for each bar, such as C  Am  F  G7. Join two with a dash to share a bar.';
      $('progression-save').disabled = !chords || !cleanName($('progression-name').value, SCALE_NAME);
    };
    dialog.oninput = update;
    update();
    dialog.returnValue = '';
    dialog.showModal();
    $('progression-name').focus();
    await new Promise((resolve) => { dialog.addEventListener('close', resolve, { once: true }); });
    if (dialog.returnValue !== 'save') return;
    const made = { name: cleanName($('progression-name').value, SCALE_NAME), chords: read().chords };
    if (made.name.toLowerCase() !== old?.name.toLowerCase() && own.hasProgression(made.name)) {
      const { answer } = await ask(`Replace Progression ${made.name}?`, { answers: [['replace', 'Replace'], ['', 'Cancel']] });
      if (!answer) return;
    }
    await own.saveProgression(made, old?.name);
    this.#change({ progression: ownProgression(made).id, show: { ...this.#store.chosen().show, hearChords: true } });
  }

  async #remove() {
    const { name } = this.#progression;
    const { answer } = await ask(`Delete Progression ${name}?`, { answers: [['delete', 'Delete'], ['', 'Cancel']] });
    if (answer !== 'delete') return;
    await this.#store.own.removeProgression(name);
    this.#change({ progression: NONE });
  }

  // ---------- Playing ----------

  #wayOf(name) {
    return firstShape(name, this.#store.board(), this.#store.own)?.way ?? null;
  }

  #steps(backwards) {
    if (backwards) return tabSteps(this.#tab, null, true);
    const { hearNotes, hearChords, strumming } = this.#store.chosen().show;
    if (!this.#progression || (!hearChords && !strumming)) return tabSteps(this.#tab, null);
    const steps = strummedSteps(this.#tab, null, (chord) => this.#wayOf(chord), undefined, hearNotes && hearChords);
    return steps.map((step) => ({ ...step, notes: step.notes.filter((note) => (isStrum(note) ? hearChords : hearNotes || !hearChords)) }));
  }

  /** Shows the column that is played, or none for null. */
  #follow(column, now) {
    this.#mark?.remove();
    this.#mark = null;
    if (column === null) {
      this.#board.sound(null);
      this.#stage.show(null);
      return;
    }
    this.#chordSound.forget();
    const { cells, above } = this.#tab.columns[column];
    const { hearNotes } = this.#store.chosen().show;
    const string = cells.findIndex(Boolean);
    const place = string < 0 ? null : { string, fret: cells[string].fret };
    if (place) this.#board.sound(this.#named({ ...place, step: this.#run.find((one) => one.string === string && one.fret === place.fret).step }));
    this.#stage.show({ ...now, start: 0, unit: 1, fingers: hearNotes ? FINGERS.filter((finger) => above.includes(finger) || (place && !above.length && fingerOf(string) === finger)) : [] });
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
    for (const [a, b] of [['tab', 'score'], ['hearNotes', 'hearChords']]) {
      if (part === a && show[a]) changes[b] = true;
      if (part === b && show[b]) changes[a] = true;
    }
    if (part === 'hearNotes' && show.hearNotes && !this.#progression) { // There would be nothing to hear
      this.#ticks.show();
      return;
    }
    this.#store.choose({ show: { ...show, ...changes } });
    this.#draw();
    if (part.startsWith('hear') || part === 'strumming') this.#transport.refresh();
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
    const { range } = this.#transport;
    const chosen = (id) => $(id).selectedOptions[0]?.text ?? '';
    const head = show.info ? [makeHead([`Notes: ${[...namesOf(steps, root).values()].join(' ')}`, `Formula: ${degreeNames(steps).join(' ')}`], [
      ['Tuning', tunings.find(({ id }) => id === tuning).name, 'drill-tuning'], ['Capo', capo || 'None', 'drill-capo'], ['Transpose', $('drill-transpose').value.replace('-', '−'), 'drill-transpose'],
      ['Root', namesOf(steps, root).get(0), 'drill-root'], ['Position', chosen('drill-position').replace('Position ', ''), 'drill-position'],
      ['Progression', this.#progression?.name ?? 'None', 'drill-progression'],
      ['BPM', range ? `${range.from}–${range.to}` : this.#tab.bpm, 'drill-bpm'],
    ])] : [];
    $('drill-info').replaceChildren(...head);
  }

  #fillProgressions() {
    const { progression } = this.#store.chosen();
    const groups = new Map([['My Custom Progressions', this.#progressions], ...Map.groupBy(PROGRESSIONS, ({ group }) => group)]);
    $('drill-progression').replaceChildren(new Option('None', NONE), ...[...groups].filter(([, all]) => all.length).map(([label, all]) => {
      const box = Object.assign(document.createElement('optgroup'), { label });
      box.append(...all.map(({ id, name }) => new Option(name, id)));
      return box;
    }));
    $('drill-progression').value = this.#progression ? progression : NONE;
    $('drill-open').disabled = !this.#progressions.some(({ id }) => id !== progression);
    for (const id of ['drill-edit', 'drill-remove']) $(id).disabled = !this.#progression?.own;
  }

  #drawChords() {
    const { leftHanded } = this.#store.look();
    return chordsOf(this.#tab).flatMap((name) => {
      const shape = firstShape(name, this.#store.board(), this.#store.own);
      if (!shape) return [];
      const box = Object.assign(document.createElement('figure'), { title: shape.chord.full });
      box.append(Object.assign(document.createElement('figcaption'), { textContent: name }), drawShape(shape.chord, shape.way, leftHanded), playButton(name, () => {
        this.#transport.stop();
        this.#chordSound.play(shape.way.midis);
      }));
      return [box];
    });
  }

  #draw() {
    const ready = this.#store.board();
    const look = this.#store.look();
    const { root, position, rhythm, show } = this.#store.chosen();
    const { steps } = this.#scale;
    $('drill-name').textContent = fullName(this.#scale, root);
    $('drill-instrument').value = ready.id;
    $('drill-tuning').replaceChildren(...this.#store.tuningOptions(ready));
    $('drill-tuning').value = ready.tuning;
    $('drill-root').value = root;
    fillPositions($('drill-position'), positionsOf(ready, steps, root), position);
    this.#showPitch();
    this.#ticks.show();
    $('drill-rhythm').value = rhythm;
    this.#fillProgressions();
    $('drill-board').hidden = !show.board;
    this.#board.show(ready, look.skin, { reversed: look.reversed, flipped: look.leftHanded });
    this.#board.mark(placesFor(ready, steps, root, position).places.map((place) => this.#named(place)));
    const strums = Boolean(this.#progression) && (show.hearChords || show.strumming);
    const pressed = [...this.#run.map(({ fret }) => fret), ...(strums && show.hearChords ? chordsOf(this.#tab).flatMap((name) => this.#wayOf(name)?.frets ?? []) : [])];
    this.#stage.set(ready, look, Math.max(...pressed) + ready.capo, strums);
    this.#showInfo();
    $('drill-chords').replaceChildren(...(show.chords ? this.#drawChords() : []));
    this.#drawLines();
    this.#list();
  }

  #drawLines() {
    const { show, rhythm } = this.#store.chosen();
    this.#mark = null;
    this.#lines = drawTabLines(this.#tab, {
      width: Math.max(320, $('drill-sheet').clientWidth - PADDING) / this.#store.zoom(), tabbed: show.tab, scored: show.score, fingered: true, even: true,
      strokes: show.strumming && this.#progression ? strokesOf(this.#tab) : null, column: Number(rhythm) > 2 ? 22 : undefined,
      labelOf: (cell) => cell.fret,
    });
    $('drill-lines').replaceChildren(...this.#lines.map(({ box }) => box));
  }
}
