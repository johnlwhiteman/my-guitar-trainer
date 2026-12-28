// The tab and score under the scale editor. Click a string and type a fret, or click the staff, to write a note. There is
// one in each column.

import { keyOf } from './exercise.js';
import { lastFret, insertColumns, isBlank, newNote, pitchOf, removeColumns, stringFor, tabInstrument } from './tab.js';
import { notesOf, padded, stepsOf, withNote } from './scale-writing.js';
import { notesAt, placeOf } from './score.js';
import { drawPlace, placeAt } from './score-view.js';
import { drawTabLines, markPlace, placeIn } from './tab-picture.js';
import { ICONS, buttonGroup, picture } from './toolbar.js';
import { EDITS } from './tabs-view.js';
import { say } from './notice.js';

const $ = (id) => document.getElementById(id);
const PADDING = 24; // Beside it, at both sides together
const pathOf = (does) => EDITS.flat().find((edit) => edit.does === does).path;

export class ScaleTab {
  #store;
  #tab = null;
  #root = 0;
  #lines = [];
  #at = { column: 0, string: 0 };
  #place = null; // Where the cursor is on the staff, if it is there
  #typing = false; // Whether the next digit belongs to the number there
  #done = []; // Tabs to go back to, and forward to
  #undone = [];
  #mark = null;
  #played = null;
  #ghost = null; // Shows where on the staff a click would write

  /** store has zoom(), how large to draw, and onChange(tab, steps), for when it was changed here. */
  constructor(store) {
    this.#store = store;
    const box = $('scale-tab');
    const all = [
      [['undo', 'Undo (Ctrl+Z)', pathOf('undo'), () => this.#goBack(this.#done, this.#undone)], ['redo', 'Redo (Ctrl+Y)', pathOf('redo'), () => this.#goBack(this.#undone, this.#done)]],
      [['insert', 'Insert Space (Insert)', pathOf('insertHere'), () => this.#insert()], ['delete', 'Delete Note (Delete)', ICONS.remove[1], () => this.#remove(false)]],
    ];
    $('scale-edits').append(...all.map((group) => buttonGroup(group.map(([id, title, path, act]) => {
      const button = Object.assign(document.createElement('button'), { id: `scale-${id}`, title });
      button.setAttribute('aria-label', title.replace(/ \(.*/, ''));
      button.append(picture(path));
      button.addEventListener('click', act);
      return button;
    }))));
    box.addEventListener('pointerdown', (event) => this.#press(event));
    box.addEventListener('pointermove', (event) => this.#point(event));
    box.addEventListener('pointerleave', () => this.#ghost?.remove());
    box.addEventListener('keydown', (event) => this.#key(event));
    let width = 0;
    new ResizeObserver(() => {
      const now = box.clientWidth;
      if (now > 0 && now !== width && this.#tab) this.redraw();
      width = now;
    }).observe(box);
  }

  get tab() {
    return this.#tab;
  }

  /** Shows another tab, of a scale from a root. What was done before cannot be undone then. */
  show(tab, root) {
    this.#done = [];
    this.#undone = [];
    this.#at = { column: 0, string: tabInstrument(tab).strings.length - 1 };
    this.#place = null;
    this.#typing = false;
    this.#root = root;
    this.#tab = tab;
    this.redraw();
  }

  /** Takes up a tab that was changed, here or elsewhere, so that it can be undone. */
  change(tab) {
    this.#done.push(this.#tab);
    this.#undone = [];
    this.#take(tab);
  }

  /** Shows which column is played, or none for null. */
  follow(column) {
    this.#played?.remove();
    this.#played = null;
    const line = column === null ? null : this.#lines.find(({ from, to }) => column >= from && column <= to);
    if (!line) return;
    this.#played = Object.assign(document.createElement('div'), { className: 'played-column' });
    Object.assign(this.#played.style, { left: `${line.x(column) - 14}px`, width: '28px' });
    line.box.append(this.#played);
  }

  redraw() {
    const width = Math.max(320, $('scale-tab').clientWidth - PADDING) / this.#store.zoom();
    this.#lines = drawTabLines(this.#tab, { width, scored: true, labelOf: ({ fret }) => fret });
    this.#mark = this.#played = this.#ghost = null;
    $('scale-lines').replaceChildren(...this.#lines.map(({ box }) => box));
    this.#showCursor();
    $('scale-undo').disabled = !this.#done.length;
    $('scale-redo').disabled = !this.#undone.length;
  }

  #take(tab) {
    const steps = stepsOf(tab, this.#root);
    this.#tab = { ...tab, key: keyOf(steps, this.#root) };
    this.#at = { ...this.#at, column: Math.min(this.#at.column, tab.columns.length - 1) };
    this.redraw();
    this.#store.onChange(this.#tab, steps);
  }

  #goBack(from, to) {
    if (!from.length) return;
    to.push(this.#tab);
    this.#typing = false;
    this.#place = null;
    this.#take(from.pop());
  }

  // ---------- The cursor ----------

  #lineOf(column) {
    return this.#lines.find(({ from, to }) => column >= from && column <= to);
  }

  #showCursor() {
    this.#mark?.remove();
    const { column, string } = this.#at;
    const line = this.#lineOf(column);
    this.#mark = this.#place === null ? markPlace(line, column, string) : drawPlace(this.#tab, line.box.querySelector('.score'), this.#place, line.x(column), true);
    this.#mark.classList.add('cursor');
  }

  /** Moves it to a string, or for one that is not null to a place on the staff. */
  #choose(at, place = null) {
    this.#at = at;
    this.#place = place;
    this.#typing = false;
    this.#showCursor();
  }

  /** Where on the staff the pointer is: { line, column, place }, or null. */
  #spotAt({ target, clientX, clientY }) {
    const staff = target.closest('.score');
    const line = staff && this.#lines.find(({ box }) => box.contains(staff));
    if (!line) return null;
    const box = staff.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * staff.viewBox.baseVal.width;
    if (x < line.edges[0]) return null; // On the clef
    const column = Math.min(line.to, line.from + line.edges.findLastIndex((edge) => edge <= x));
    return { line, staff, column, place: placeAt(this.#tab, staff, (clientY - box.top) / box.height) };
  }

  #point(event) {
    this.#ghost?.remove();
    const spot = this.#spotAt(event);
    if (spot) this.#ghost = drawPlace(this.#tab, spot.staff, spot.place, spot.line.x(spot.column), false);
  }

  #press(event) {
    if (event.button !== 0) return;
    const spot = this.#spotAt(event);
    if (spot) {
      this.#write(spot);
      return;
    }
    const line = this.#lines.find(({ box }) => box.contains(event.target));
    if (line) this.#choose(placeIn(line, this.#tab, event));
  }

  // ---------- Writing ----------

  #noteIn(column) {
    return notesOf(this.#tab, this.#root).find((note) => note.column === column) ?? null;
  }

  /** Writes a note where the staff is clicked. One that is there is chosen first, and then goes to its sharp or flat and back. */
  #write({ column, place }) {
    const note = this.#noteIn(column);
    const isThere = note && placeOf(this.#tab, note.midi).place === place;
    if (isThere && !(this.#place === place && this.#at.column === column)) {
      this.#choose({ column, string: note.string }, place);
      return;
    }
    const all = notesAt(this.#tab, place);
    this.#sound(column, all[isThere ? (all.indexOf(note.midi) + 1) % all.length : 0], place);
  }

  /** Writes a note that sounds as midi. */
  #sound(column, midi, place = placeOf(this.#tab, midi).place) {
    const cleared = { ...this.#tab, columns: this.#tab.columns.with(column, { cells: tabInstrument(this.#tab).strings.map(() => null), above: [] }) };
    const string = stringFor(cleared, column, midi, this.#noteIn(column)?.string);
    if (string < 0) {
      say(`That note is out of reach on this ${tabInstrument(this.#tab).name.toLowerCase()}`);
      return;
    }
    this.#at = { column, string };
    this.#place = place;
    this.change(withNote(this.#tab, column, string, midi - pitchOf(this.#tab, newNote(0), string)));
  }

  #insert() {
    const { column } = this.#at;
    if (isBlank(this.#tab.columns[column])) return;
    this.#at = { ...this.#at, column: column + 1 };
    this.#place = null;
    this.change(insertColumns(this.#tab, column + 1));
  }

  /** Takes a note out and closes the gap: the one at the cursor, or with back, the one before if there is none there. */
  #remove(back) {
    let { column } = this.#at;
    if (back && isBlank(this.#tab.columns[column]) && column > 0) column--;
    this.#at = { ...this.#at, column };
    this.#place = null;
    this.#typing = false;
    if (isBlank(this.#tab.columns[column]) && this.#tab.columns.slice(column).every(isBlank)) this.#showCursor();
    else this.change(padded(removeColumns(this.#tab, column, column)));
  }

  #digit(digit) {
    const { column, string } = this.#at;
    const before = this.#tab.columns[column].cells[string]?.fret;
    const joined = this.#typing && typeof before === 'number' ? before * 10 + digit : digit;
    this.#place = null;
    this.change(withNote(this.#tab, column, string, joined <= lastFret(this.#tab) ? joined : digit));
    this.#typing = true;
  }

  #key(event) {
    const { key, ctrlKey, altKey } = event;
    if (altKey) return;
    const { column, string } = this.#at;
    const count = tabInstrument(this.#tab).strings.length;
    const note = this.#noteIn(column);
    if (ctrlKey) {
      if (key === 'z') this.#goBack(this.#done, this.#undone);
      else if (key === 'y' || key === 'Z') this.#goBack(this.#undone, this.#done);
      else return;
    } else if (/^\d$/.test(key)) this.#digit(Number(key));
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const to = Math.max(0, Math.min(this.#tab.columns.length - 1, column + (key === 'ArrowLeft' ? -1 : 1)));
      const there = this.#noteIn(to);
      if (this.#place === null) this.#choose({ column: to, string });
      else this.#choose({ column: to, string: there?.string ?? string }, there ? placeOf(this.#tab, there.midi).place : this.#place);
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      const up = key === 'ArrowUp';
      if (this.#place === null) this.#choose({ column, string: Math.max(0, Math.min(count - 1, string + (up ? -1 : 1))) });
      else if (note) this.#sound(column, note.midi + (up ? 1 : -1));
    } else if (key === 'Delete') this.#remove(false);
    else if (key === 'Backspace') this.#remove(true);
    else if (key === 'Insert') this.#insert();
    else return;
    event.preventDefault();
  }
}
