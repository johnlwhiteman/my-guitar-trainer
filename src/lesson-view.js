// Practice for the picking hand: a list of lessons, and the one that is chosen, to play along with. Fingerpicking is written out as a tab, and
// strumming as in the strum editor.

import { LEVELS, PATHS, PICKING, STRUMMING, dampened, groupLessons, pathsOf, strummingSteps, wayTo, writePicking, writeStrumming } from './lessons.js';
import { say } from './notice.js';
import { NOTATIONS, drawStrums, markPlayed } from './strum-picture.js';
import { StrumVoice } from './strum-voice.js';
import { drawTextLines } from './tab-as-text.js';
import { makeHead, speeds } from './tab-head.js';
import { drawTabLines } from './tab-picture.js';
import { tabSteps } from './tab-steps.js';
import { fillPicks, labelItems, setUpMenu } from './toolbar.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

const PADDING = 24; // Beside the lines, at both sides together
const PICKING_SHOWS = { beats: 'Beats', chords: 'Chords', info: 'Info', pima: 'PIMA', score: 'Score', tab: 'Tabs', text: 'Text' };
const STRUMMING_SHOWS = { chords: 'Chords', info: 'Info' };

class LessonView {
  #id;
  #lessons;
  #store;
  #kind;
  #transport;
  #lesson;

  /**
   * id goes before the ids of its parts, and area is its view. store has chosen(), with { lesson, show }, and choose(changes) for it; sound(); and metronome and
   * wait, for the player. kind says how it is done: take(lesson), when another is chosen; steps(backwards, bpm); draw(); follow(column), as it is played, null being for the end;
   * and items and more, for the menu, as for setUpMenu().
   */
  constructor(player, id, area, lessons, store, kind) {
    this.#id = id;
    this.#lessons = lessons;
    this.#store = store;
    this.#kind = kind;
    this.#transport = new Transport(this.#part('transport'), id, player, {
      steps: (backwards) => kind.steps(backwards, this.#transport.range?.to ?? this.#transport.bpm),
      start: () => 0,
      metronome: store.metronome,
      wait: store.wait,
      sound: store.sound,
      onStep: (column) => kind.follow(column),
      onBpm: () => this.#showInfo(),
      onRange: () => this.#showInfo(),
      onProblem: say,
    }, { row: true });
    this.#transport.looping = true;
    this.#part('level').append(new Option('All', ''), ...LEVELS.map((level) => new Option(level)));
    this.#part('level').addEventListener('change', () => this.#list());
    const paths = this.#part('path'); // Which strumming has none of
    paths?.append(new Option('All', ''), ...Object.entries(PATHS).map(([path, name]) => new Option(name, path)));
    paths?.addEventListener('change', () => {
      store.choose({ path: paths.value });
      // It starts with the first lesson on it, unless this one is
      if (paths.value && !pathsOf(this.#lesson).includes(paths.value)) this.#take(lessons.find((one) => pathsOf(one).includes(paths.value)));
      else this.#list();
    });
    const search = this.#part('search');
    search.addEventListener('input', () => this.#list());
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { // Goes to the first, which only plays if it is clicked there
        const first = this.#part('list').querySelector('button');
        if (first?.ariaPressed === 'false') first.click();
      } else if (event.key === 'Escape' && search.value) {
        search.value = '';
        this.#list();
      } else return;
      event.preventDefault();
    });
    setUpMenu(`${id}-menu`, area, kind.items(() => this.draw()), kind.more(() => this.draw()));
    let width = 0;
    new ResizeObserver(() => {
      const now = this.#part('sheet').clientWidth;
      if (now > 0 && now !== width && this.#lesson) kind.draw();
      width = now;
    }).observe(this.#part('sheet'));
  }

  #part = (name) => $(`${this.#id}-${name}`);

  open() {
    const { lesson, path } = this.#store.chosen();
    if (this.#part('path')) this.#part('path').value = path in PATHS ? path : '';
    if (!this.#lesson) this.#take(this.#lessons.find(({ id }) => id === lesson) ?? this.#lessons[0]);
    else this.draw();
    this.#part('sheet').focus();
  }

  close() {
    this.#transport.stop();
  }

  /** Plays or pauses. */
  pressSpace() {
    this.#transport.toggle();
  }

  /** Has it go on as it is to be now, if it is playing. */
  refresh() {
    this.#transport.refresh();
  }

  draw() {
    this.#part('name').textContent = this.#lesson.name;
    this.#showInfo();
    this.#kind.draw();
    this.#list();
    this.#transport.measure();
  }

  #take(lesson) {
    this.#transport.stop();
    this.#lesson = lesson;
    this.#store.choose({ lesson: lesson.id });
    this.#kind.take(lesson);
    this.#transport.bpm = lesson.bpm;
    this.#transport.signature = lesson.signature;
    this.#part('sheet').scrollTop = 0;
    this.draw();
  }

  #list() {
    const groups = groupLessons(this.#lessons, { typed: this.#part('search').value, level: this.#part('level').value, path: this.#part('path')?.value });
    fillPicks(this.#part('list'), groups.length ? groups.flatMap(([level, lessons]) => [
      { tag: 'h3', text: level },
      ...lessons.map((lesson) => ({
        tag: 'button', text: lesson.name, on: lesson === this.#lesson,
        // Like the songs: chosen by one click, played by another, and stopped by the next
        act: ({ detail }) => {
          if (lesson !== this.#lesson) this.#take(lesson);
          else if (!this.#transport.playing) this.#transport.toggle();
          else if (detail < 2) this.#transport.stop();
        },
      })),
    ]) : [{ tag: 'p', text: 'No lesson like that' }]);
  }

  #showInfo() {
    if (!this.#lesson) return;
    const { about, chords, signature } = this.#lesson;
    const { pace, bpm } = this.#transport;
    this.#part('info').replaceChildren(...(this.#store.chosen().show.info ? [
      Object.assign(document.createElement('p'), { textContent: about }),
      makeHead([], [['Chords', chords.join(' ')], ['Signature', signature], ['BPM', pace ? speeds(pace) : bpm]]),
    ] : []));
  }
}

/** The items of a menu that show parts and hide them. */
const showItems = (id, shows, store, change) => Object.entries(shows).map(([part, name]) => ({ id: `${id}-show-${part}`, name, on: () => store.chosen().show[part], act: () => change(part) }));

/** Practice with fingerpicking. store has what LessonView says, and labels, one of LABELS, in chosen(), and zoom(). */
export function makePicking(player, store) {
  const id = 'lesson-pick';
  let tab = null;
  let lesson = null;
  let lines = [];
  let mark = null; // Where it is being played
  let chordAt = [];
  const follow = (column) => {
    mark?.remove();
    mark = null;
    const line = column === null ? null : lines.find(({ from, to }) => column >= from && column <= to);
    if (!line) return;
    mark = Object.assign(document.createElement('div'), { className: 'played-column' });
    mark.style.left = `${Math.max(line.edges[column - line.from], line.x(column) - 14)}px`;
    mark.style.width = '28px';
    line.box.append(mark);
    line.box.scrollIntoView({ block: 'nearest' });
  };
  return new LessonView(player, id, $('view-fingerpicking'), PICKING, store, {
    items: (draw) => showItems(id, PICKING_SHOWS, store, (part) => {
      const { show } = store.chosen();
      const changes = { [part]: !show[part] };
      // One of the two is always there
      if (part === 'tab' && show.tab) changes.score = true;
      if (part === 'score' && show.score) changes.tab = true;
      store.choose({ show: { ...show, ...changes } });
      draw();
    }),
    more: (draw) => [{
      title: 'On the Strings',
      items: labelItems(`${id}-labels`, () => store.chosen().labels, (labels) => {
        store.choose({ labels });
        draw();
      }),
    }],
    take: (taken) => {
      lesson = taken;
      tab = writePicking(lesson);
      let bar = 0;
      chordAt = tab.columns.map((column) => (column.bar ? bar++ : lesson.chords[bar]));
    },
    // Strokes of a pick are not strums here, so all that is on a column sounds at once
    steps: (backwards) => dampened(tabSteps(tab, null, backwards), (column) => chordAt[column]).map((step) => ({ ...step, notes: step.notes.map((note) => ({ ...note, delay: 0 })) })),
    follow,
    draw: () => {
      const { show, labels } = store.chosen();
      mark = null;
      const shown = show.pima ? tab : { ...tab, columns: tab.columns.map((column) => (column.bar ? column : { ...column, above: [] })) };
      const width = Math.max(320, $(`${id}-sheet`).clientWidth - PADDING) / store.zoom();
      lines = show.text ? drawTextLines(shown, { width, scored: show.score, counted: show.beats }) : drawTabLines(shown, {
        width, tabbed: show.tab, scored: show.score, counted: show.beats, labels, fingered: true, even: true, wayOf: show.chords ? wayTo : null, column: lesson.parts > 2 ? 22 : 34,
      });
      $(`${id}-lines`).replaceChildren(...lines.map(({ box }) => box));
    },
  });
}

/** Practice with strumming. store also has strumming, { chosen(), choose(changes), showInstruments(id) }, for how it is written and said, showInstruments() filling the list with that id, and wayOf(chord), how to play one. */
export function makeStrumming(player, store) {
  const id = 'lesson-strum';
  const { strumming } = store;
  const box = $(`${id}-lines`);
  let lesson = null;
  let pattern = null;
  let view = null;
  const showItem = (draw, changes) => {
    strumming.choose(changes);
    draw();
  };
  const voice = new StrumVoice(player, id, strumming, () => view.refresh());
  $(`${id}-notation`).append(...Object.entries(NOTATIONS).map(([notation, name]) => new Option(name, notation)));
  $(`${id}-notation`).addEventListener('change', ({ target }) => showItem(() => view.draw(), { notation: target.value }));
  $(`${id}-instrument`).addEventListener('change', ({ target }) => {
    showItem(() => view.draw(), { instrument: target.value });
    view.refresh();
  });
  view = new LessonView(player, id, $('view-strumming-practice'), STRUMMING, store, {
    items: (draw) => [
      { id: `${id}-show-beats`, name: 'Beats', on: () => strumming.chosen().count, act: () => showItem(draw, { count: !strumming.chosen().count }) },
      ...showItems(id, STRUMMING_SHOWS, store, (part) => {
        const { show } = store.chosen();
        store.choose({ show: { ...show, [part]: !show[part] } });
        draw();
      }),
    ],
    more: (draw) => [{
      title: 'Notation',
      items: Object.entries(NOTATIONS).map(([notation, name]) => ({ id: `${id}-as-${notation}`, name, on: () => strumming.chosen().notation === notation, act: () => showItem(draw, { notation }) })),
    }, ...voice.menu],
    take: (taken) => {
      lesson = taken;
      pattern = writeStrumming(lesson);
    },
    steps: (backwards, bpm) => voice.withWords(pattern, strummingSteps(lesson, (chord) => store.wayOf(chord).midis, backwards), bpm),
    follow: (slot) => markPlayed(box, slot),
    draw: () => {
      const { notation, count } = strumming.chosen();
      const { chords } = store.chosen().show;
      $(`${id}-notation`).value = notation;
      const played = box.querySelector('.strum-slot.played')?.dataset.slot;
      drawStrums(box, pattern, { notation, counted: count, chords: lesson.chords.map((name) => ({ name, way: chords ? store.wayOf(name) : null })) });
      if (played !== undefined) markPlayed(box, played);
    },
  });
  const open = view.open.bind(view);
  view.open = () => { // The voice may have been changed in the editor
    voice.load();
    strumming.showInstruments(`${id}-instrument`);
    open();
  };
  return view;
}
