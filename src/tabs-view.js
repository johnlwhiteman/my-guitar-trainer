// The tabs editor. Click a place on a string to choose it, and again to step
// through the frets, or type. Drag to highlight. The score under a tab is edited in
// the same way: a place on the staff is chosen first, and then written on.

import {
  ABOVE, CHORD_LENGTH, FINGERS, HIDDEN, LINKS, MARKS, SIGNATURES, barsIn, clearArea, clearBars, copyArea, deleteArea, deleteBars, fromText, insertBar, insertColumns, isBlank,
  insertBars, insertLine, readHead, isEmpty, isWritten, lastFret, lineAt, lines, newNote, newTab, paste, pitchOf, removeColumns, stringFor, tabInstrument, toText, trimLine, withAbove, withCell, withChord, withSetUp,
  WORD_LENGTH, withPlayed, withRoom, withWord, withoutFingers,
} from './tab.js';
import { canGuessKey, canGuessSignature, guessKey, guessSignature } from './guess.js';
import { KEYS, keyLabel, keyName, moveKey } from './key.js';
import { INSTRUMENTS } from './instruments.js';
import { ask } from './ask.js';
import { nameNotes } from './chords.js';
import { inputProblem } from './devices.js';
import { Fingering } from './fingering.js';
import { LevelMeter } from './level-meter.js';
import { unmute } from './mute.js';
import { LiveNotes } from './live-notes.js';
import { TINY, drawTiny, namesOn, spread, widthOf } from './tab-picture.js';
import { withSignature } from './rebar.js';
import { say } from './notice.js';
import { showPreview } from './print-preview.js';
import { LOWEST_LINE, clefOf, letterOf, notesAt, placeOf, score, stringAt } from './score.js';
import { depthBelow, digit, drawPlace, drawScore, keyWidth, placeAt } from './score-view.js';
import { drawTabHead } from './tab-head.js';
import { transposed } from './transpose.js';
import { makeStepper } from './stepper.js';
import { svg } from './svg.js';
import { buttonGroup, fillPicks, fillShowMenu, labelItems, makeFold, picture, popUpAt, setUpIcons } from './toolbar.js';
import { writeText } from './tab-as-text.js';
import { isWriting, readTab, tabToText, tabToWriting, writeTab } from './tab-writing.js';
import { tabSteps } from './tab-steps.js';
import { bars, beatMarks, placeInBar } from './tab-time.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

// The buttons for signs: what each adds, how it looks, its name and its key
export const SIGNS = [
  [
    { mark: 'h', name: 'Hammer-on', key: 'h' },
    { mark: 'p', name: 'Pull-off', key: 'p' },
    { mark: '/', name: 'Slide Up', key: '/' },
    { mark: '\\', name: 'Slide Down', key: '\\' },
    { mark: '_', look: '⁀', name: 'Tie or Slur', key: '_' },
    { mark: 'b', name: 'Bend', key: 'b' },
    { mark: 'r', name: 'Release', key: 'r' },
    { mark: '~', name: 'Vibrato', key: '~' },
    { mark: 'tr', name: 'Trill' },
    { mark: 'T', name: 'Tap', key: 't' },
  ],
  [
    { mute: true, look: 'x', name: 'Muted String', key: 'x' },
    { wrap: '(', look: '( )', name: 'Parentheses', key: '(' },
    { wrap: '<', look: '< >', name: 'Harmonic', key: '<' },
  ],
  [
    { above: 'PM', look: 'P.M.', name: 'Palm Mute' },
    { above: '>', name: 'Accent', key: '>' },
    { above: 'n', look: '⊓', name: 'Downstroke' },
    { above: 'V', name: 'Upstroke' },
  ],
  [
    { bar: '|', name: 'Barline', key: '|' },
    { bar: '||', name: 'Double Barline' },
    { bar: '|:', name: 'Repeat Start' },
    { bar: ':|', name: 'Repeat End' },
  ],
];
// The other buttons, for editing: what each does, its name, its keys with Ctrl, and its picture
const PLUS = (x) => `M${x} 9V15M${x - 3} 12H${x + 3}`;
const PRINT = 'M7 9V3H17V9M7 17H4V9H20V17H17M7 14H17V21H7Z';
const CONVERT = 'M4 3H13M4 7H10M17.5 3V10.5M14 7.5L17.5 11L21 7.5M3 14.5H21M3 18H21M3 21.5H21';
export const EDITS = [
  [
    { does: 'undo', name: 'Undo', keys: ['z'], path: 'M8 4L4 8L8 12M4 8H14A5 5 0 0 1 14 18H8' },
    { does: 'redo', name: 'Redo', keys: ['y', 'Z'], path: 'M16 4L20 8L16 12M20 8H10A5 5 0 0 0 10 18H16' },
  ],
  [
    { does: 'cut', name: 'Cut', keys: ['x'], path: 'M7 3L15.5 15.5M17 3L8.5 15.5M9 18A2.5 2.5 0 1 1 4 18A2.5 2.5 0 1 1 9 18M20 18A2.5 2.5 0 1 1 15 18A2.5 2.5 0 1 1 20 18' },
    { does: 'copy', name: 'Copy', keys: ['c'], path: 'M8 8H20V21H8ZM16 8V3H4V16H8' },
    { does: 'paste', name: 'Paste', keys: ['v'], path: 'M9 5H5V21H19V5H15M9 3H15V7H9Z' },
  ],
  [
    { does: 'insertStart', name: 'Insert Space at the Start of the Tab', path: `M4 3V21M12 6H21M12 12H21M12 18H21${PLUS(8.5)}` },
    { does: 'insertHere', name: 'Insert Space after the Selection', hint: 'Tab or Insert', path: `M2 6H7M2 12H7M2 18H7M17 6H22M17 12H22M17 18H22M12 3V7M12 17V21${PLUS(12)}` },
    { does: 'insertEnd', name: 'Insert Space at the End of the Tab', path: `M20 3V21M3 6H12M3 12H12M3 18H12${PLUS(15.5)}` },
    { does: 'trimLeft', name: 'Trim Left', path: 'M4 3V21M21 12H9M13.5 7.5L9 12L13.5 16.5' },
    { does: 'trimRight', name: 'Trim Right', path: 'M20 3V21M3 12H15M10.5 7.5L15 12L10.5 16.5' },
    { does: 'insertBars', name: 'Insert Bar', path: 'M3 5V19M9 5V19M15 5V19M3 8H15M3 12H15M3 16H15M20 9V15M17 12H23' },
    { does: 'insertLine', name: 'Insert Tab Below', hint: 'Enter', path: 'M3 4H21M3 8H21M3 12H21M12 15V21M9 18H15' },
  ],
];
// What can go over a note, besides the name of a chord
const OVER = [
  { sign: 'p', name: 'Thumb' }, { sign: 'i', name: 'Index Finger' }, { sign: 'm', name: 'Middle Finger' }, { sign: 'a', name: 'Ring Finger' },
  { sign: 'n', name: 'Downstroke' }, { sign: 'V', name: 'Upstroke' },
];
// What the menu on the tab can show: whether it is on now, and the setting to change for it
const LOOK = [
  { name: 'Beats', on: ({ beats }) => beats, setting: (beats) => ({ beats }) },
  { name: 'Chords', on: ({ chords }) => chords, setting: (tabPictures) => ({ tabPictures }) },
  { name: 'Info', on: ({ info }) => info, setting: (tabInfo) => ({ tabInfo }) },
  { name: 'Lyrics', on: ({ lyrics }) => lyrics, setting: (tabLyrics) => ({ tabLyrics }) },
  { name: 'PIMA', on: ({ pima }) => pima, setting: (tabPima) => ({ tabPima }) },
  // One of these two is always there
  { name: 'Score', on: ({ score: on }) => on, setting: (on) => ({ score: on, ...(on ? {} : { tabStrings: true }) }) },
  { name: 'Tabs', on: ({ strings }) => strings, setting: (tabStrings) => ({ tabStrings, ...(tabStrings ? {} : { score: true }) }) },
  { name: 'Text', on: ({ format }) => format === 'text', setting: (on) => ({ tabFormat: on ? 'text' : 'tab' }) },
];
// What the strings can show, also in the settings
const WORDS = '16px Bahnschrift, "DIN Alternate", "Segoe UI", system-ui, sans-serif'; // Also in style.css
const STROKES = { n: '\uE610', V: '\uE612' }; // In the Bravura font
const PAPER = 690; // The width of a page inside its margins, in pixels, on Letter or A4
const USUAL_TIME = '4/4'; // For a new tab
const MIDDLE = Object.fromEntries(Object.entries(LOWEST_LINE).map(([clef, place]) => [clef, place + 4])); // The line there, by clef
const NAME_IT = 'name'; // What starting a new tab leads to
const LOOKS = { '~': '∿', n: '⊓', PM: 'P.M.' }; // On the tab, where not as written
// All of these come with Windows, apart from Roboto, which comes with the app
export const TAB_FONTS = [
  { name: 'Arial' },
  { name: 'Bahnschrift' },
  { name: 'Calibri' },
  { name: 'Cambria' },
  { name: 'Consolas', mono: true },
  { name: 'Courier New', mono: true },
  { name: 'Georgia' },
  { name: 'Lucida Console', mono: true },
  { name: 'Roboto' },
  { name: 'Segoe UI' },
  { name: 'Tahoma' },
  { name: 'Times New Roman' },
  { name: 'Trebuchet MS' },
  { name: 'Verdana' },
];
const ROBOTO = 0.574; // The width of its numbers, as a share of its size

/** The sizes that go with a font and its size, in pixels. digit, mark and name are the width of a letter. */
function sizesFor(font, fontName) {
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = `700 100px "${fontName}", sans-serif`;
  const wide = fontName === 'Roboto' ? 1 : Math.max(1, pen.measureText('0').width / 100 / ROBOTO);
  return {
    font,
    column: Math.max(28, Math.ceil(font * 1.15 * wide) + 6), // Room for a two-digit number
    mark: font * 0.65 * wide,
    name: font * 0.57 * wide,
    digit: font * ROBOTO * wide,
  };
}
const FIRST_ROW = 5; // Of the grid, for the first string. Also in style.css
const CLEF = 34; // Room for TAB at the left end
const SIGNATURE = 24; // Room for the signature after it
const END = 14; // Room for the barline at the end
const plain = (text) => text.trim().toLowerCase().replaceAll('♯', '#').replaceAll('♭', 'b');
const instruments = new Map(); // Of tabs in the book, by their text
const instrumentOf = (text) => {
  if (!instruments.has(text)) instruments.set(text, fromText(text).instrument);
  return instruments.get(text);
};
const ZOOMS = { min: 50, max: 200, step: 10 }; // In percent
const SLACK = 20; // Kept free at the right end, for a barline
// For what is in the line over a tab
const PADDING = 32; // At both sides together, as in style.css

export class TabsView {
  #store;
  #transport;
  #tab;
  #name = null; // What it is saved as in the book, if it is
  #saved = null; // Its text there, to tell whether anything would be lost
  #raw = null; // Text that has been typed or pasted but not converted, if any
  #spacing; // How far apart its columns are in letters, while that is known
  #shownText = ''; // The tab as text, as it is shown
  #about = ''; // How it is set up, as text
  #systems = []; // The lines of that, as from writeText(), each with its element, and under, that of its score
  #clipboard = null; // What the last copy left on the clipboard, once it is there
  #paper = false; // While it is drawn for a page
  #format = null; // How the settings had it shown when it was last drawn: 'tab' or 'text'
  #taking = null; // While a name typed for it is being taken
  #at = { column: 0, string: 0 };
  #place = null; // Where the cursor is on the staff, if it is in the score. Its string is -1 if there is no note
  #anchor = null; // The other corner of what is highlighted, if anything
  #typing = false; // Whether the next digit belongs to the number at the cursor
  #width = 0; // What there was to draw on
  #showCapo;
  #showMoved;
  #showTools;
  #listening = false; // Whether the microphone is on
  #meter = new LevelMeter($('tab-level'));
  #live = new LiveNotes({
    onNotes: (strums) => this.#writePlayed(strums),
    onCut: () => { this.#played = null; },
    onLost: () => this.#listen(),
    onProblem: (message) => {
      this.#stopListening();
      this.#say(message);
    },
  });
  #played = null; // What is being written from it, since the cursor was put there: { tab, column, key, shown }
  #times = 0; // That something was
  #writing = false; // While that is done
  #naming = false; // Whether the pointer has just gone down on the place for a chord
  #press = null; // Where the pointer went down, and whether that was already chosen
  #undone = []; // States to go forward to, and back to: { columns, starts, signature, moved, at, anchor, place }
  #done = [];
  #settled = null; // The state as it is now
  #merging = null; // What the last change was, if more of the same count as one
  #copied = null;
  #sizes = null;
  #staves = new Map(); // The scores drawn: by picture, { from, to, x, edges }
  #ghost = null; // Shows where on a score a click would go
  #playhead = Object.assign(document.createElement('div'), { className: 'playhead' });

  /**
   * store connects the editor to the rest of the app: load(instrument),
   * nameOf(instrument) and save(instrument, text, name) for the tab being worked
   * on; library, the tabs in the book; toolsShown() and showTools(shown), for the
   * controls for editing; current(), the instrument
   * in use from setUp(); choose({ instrument, tuning, capo }) to change it;
   * setCapo(capo), which does not stop what is playing; tuningOptions(instrument);
   * sound(); and look(), how to draw tabs: { beats, chords, info, lyrics, pima, score, strings,
   * labels, format, size, font, fontName, leftHanded }; ownChords(), the names of the user's own; shapeOf(name),
   * how to play a chord, as from firstShape(); and input(), the device to listen to.
   */
  constructor(player, store) {
    this.#store = store;
    this.#transport = new Transport($('tab-transport'), 'tab', player, {
      steps: (backwards) => this.#steps(backwards),
      start: (backwards) => (backwards ? 0 : placeInBar(this.#tab, this.#steps(false)[0]?.column)),
      metronome: store.metronome,
      wait: store.wait,
      sound: () => store.sound(),
      onStep: (column) => {
        this.#live.paused = column !== null; // It is not to hear that
        this.#showPlayhead(column);
      },
      onBpm: (bpm) => this.#adjust({ bpm }),
      onRange: () => this.#draw(),
      onProblem: (message) => this.#say(message),
    }, { row: true });
    $('tab-listen').addEventListener('click', () => (this.#listening ? this.#stopListening() : this.#listen()));
    $('tab-signature').append(new Option('None', ''), ...SIGNATURES.map((signature) => new Option(signature)));
    $('tab-signature').addEventListener('change', () => this.#setSignature($('tab-signature').value));
    $('tab-key').append(new Option('None', ''), ...['Major', 'Minor'].map((label, minor) => {
      const group = Object.assign(document.createElement('optgroup'), { label });
      group.append(...KEYS.filter((key) => key.minor === (minor === 1)).map(({ id }) => new Option(keyLabel(id), id)));
      return group;
    }));
    $('tab-key').addEventListener('change', () => this.#adjust({ key: $('tab-key').value }));
    $('tab-guess-key').addEventListener('click', () => {
      const [key, other] = guessKey(this.#tab);
      this.#adjust({ key });
      this.#say(`Best guess: ${keyName(key)}${other ? `. It could also be ${keyName(other)}` : ''}`);
      this.#focus({ preventScroll: true });
    });
    $('tab-guess-signature').addEventListener('click', () => {
      const signature = guessSignature(this.#tab);
      if (signature) this.#setSignature(signature);
      this.#say(signature ? `Best guess: ${signature}` : 'The bars do not fit any signature');
      this.#focus({ preventScroll: true });
    });
    // A tab that is pasted goes into the editor wherever the focus is, such as the name of a new one
    $('view-tabs').ownerDocument.addEventListener('paste', (event) => this.#pasteAnywhere(event), { capture: true });
    this.#showMoved = makeStepper('tab-transpose', (moved) => {
      const semitones = moved - (this.#tab.moved ?? 0);
      const tab = transposed(this.#tab, semitones);
      if (tab) this.#inPlace(() => this.#change({ ...tab, moved }, 'transpose'));
      else this.#say(semitones > 0 ? 'It cannot go any higher on this instrument' : 'It cannot go any lower in this tuning');
    });
    this.#showCapo = makeStepper('tab-capo', (capo) => {
      store.setCapo(capo);
      this.#adjust(withSetUp(this.#tab, { capo }));
    });
    $('tab-capo').addEventListener('keydown', ({ key }) => { if (key === 'Enter' || key === 'Escape') this.#focus(); });
    // Tabs are as wide as the window
    new ResizeObserver(() => {
      if (this.#tab && !this.#paper && $('segments').clientWidth !== this.#width && $('segments').clientWidth > 0) this.#draw();
    }).observe($('segments'));
    $('tab-tuning').addEventListener('change', () => {
      store.choose({ tuning: $('tab-tuning').value });
      this.follow();
    });
    this.#setUpBook();
    this.#setUpFiles();
    this.#setUpEdits();
    this.#setUpSigns();
    $('segments').addEventListener('keydown', (event) => this.#key(event));
    // These work wherever the focus is, except in a field
    window.addEventListener('keydown', (event) => {
      if (!event.ctrlKey || event.altKey || $('view-tabs').hidden || document.querySelector('dialog[open]')) return;
      if (event.target.matches?.('input, textarea') || this.#asText) return;
      this.#shortcut(event);
    });
    $('segments').addEventListener('pointerdown', (event) => this.#pointerDown(event));
    // Otherwise the click would take the focus from the name of a chord
    $('segments').addEventListener('mousedown', (event) => {
      if (this.#naming) event.preventDefault();
      this.#naming = false;
    });
    $('segments').addEventListener('pointermove', (event) => this.#pointerMove(event));
    $('segments').addEventListener('pointerup', () => this.#pointerUp());
    $('segments').addEventListener('pointercancel', () => { this.#press = null; });
    $('segments').addEventListener('pointerleave', () => this.#ghost?.remove());
  }

  open() {
    const before = this.#format;
    this.follow();
    this.#focus();
    // Text that is not converted stays, until it is decided what to do with it
    if (this.#raw !== null && before === 'text' && this.#format === 'tab') this.#finishText();
  }

  close() {
    this.stop();
    this.#stopListening();
  }

  /** Goes over to another input device, if it is listening. */
  inputChanged() {
    if (this.#listening) this.#listen();
  }

  stop() {
    this.#transport.stop();
  }

  /** Draws the tab again, after a change to how. */
  redraw() {
    if (this.#tab) this.#draw(); // Otherwise it has not been opened yet
  }

  /** The zoom to change to, a step 'in' or 'out'. */
  zoomTo(how) {
    const { min, max, step } = ZOOMS;
    const { size } = this.#store.look();
    if (how === 'in') return Math.min(max, (Math.floor(size / step) + 1) * step);
    return Math.max(min, (Math.ceil(size / step) - 1) * step);
  }

  /** Shows the tab for the instrument in use, with its tuning, capo and frets, after any change to them. */
  follow() {
    this.stop();
    const { id, tuning, capo, frets } = this.#store.current();
    if (this.#listening) this.#listen(); // For other notes
    if (this.#tab?.instrument !== id) {
      this.#at = { column: 0, string: 0 };
      this.#anchor = null;
      this.#place = null;
      this.#forget();
      try {
        this.#tab = fromText(this.#store.load(id));
      } catch {
        this.#tab = newTab(id, tuning); // Nothing kept yet
      }
      if (isEmpty(this.#tab)) this.#tab = { ...this.#tab, signature: this.#tab.signature || USUAL_TIME };
      this.#findSaved(this.#store.nameOf(id));
    }
    if (this.#place !== null && !this.#store.look().score) { // Off the score, if it is no longer shown
      this.#place = null;
      this.#at = { ...this.#at, string: Math.max(0, this.#at.string) };
    }
    if (this.#tab.tuning !== tuning || this.#tab.capo !== capo || this.#tab.frets !== frets) this.#adjust(withSetUp(this.#tab, { tuning, capo, frets }));
    else this.#draw();
    this.#settle();
  }

  #say(message) {
    say(message);
  }

  // ---------- The book ----------

  #setUpBook() {
    setUpIcons('tab', 'Tab', {
      todo: { new: () => this.#inBook(() => this.#startNew()), save: () => this.#inBook(() => this.#save()), remove: () => this.#inBook(() => this.#remove()) },
    });

    $('tab-search').addEventListener('input', () => this.#listTabs());
    $('tab-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { // Goes to the first, which only plays if it is clicked there
        const first = $('tab-list').querySelector('button');
        if (first?.ariaPressed === 'false') first.click();
      } else if (event.key === 'Escape' && $('tab-search').value) {
        $('tab-search').value = '';
        this.#listTabs();
      } else return;
      event.preventDefault();
    });
    const name = $('tab-name');
    name.addEventListener('change', () => this.#takeName());
    name.addEventListener('input', () => {
      if (name.value.includes('\n')) name.value = name.value.replace(/\s*\n\s*/g, ' '); // Long names wrap, but are one line
      this.#showBook(); // There may now be a name to save it under
    });
    name.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault(); // Or the same press would answer a question that comes of it
      if (event.key === 'Escape') this.#showName();
      else if (this.#name === null) {
        if (name.value.trim()) this.#inBook(() => this.#save());
        return;
      }
      this.#focus(); // Which takes the name, if it is another
    });

    this.#showTools = makeFold('tab-tools', 'Toolbar', {
      row: $('tab-main'),
      shown: () => this.#store.toolsShown(),
      choose: (shown) => this.#store.showTools(shown),
      apply: (shown) => {
        $('tab-main').hidden = !shown;
        $('tab-icons').hidden = !shown || this.#asText;
        $('tab-listen').hidden = this.#asText;
        $('tab-bar').classList.toggle('folded', !shown);
      },
    });
  }

  // ---------- Text format, and printing ----------

  #setUpFiles() {
    const print = Object.assign(document.createElement('button'), { id: 'tab-print', title: 'Print Tab' });
    print.setAttribute('aria-label', 'Print Tab');
    print.append(picture(PRINT));
    print.addEventListener('click', () => this.#inBook(() => this.#print()));
    const convert = Object.assign(document.createElement('button'), { id: 'tab-convert', title: 'Convert Text to Tab', disabled: true });
    convert.setAttribute('aria-label', convert.title);
    convert.append(picture(CONVERT));
    convert.addEventListener('click', () => this.#convert());
    $('tab-files').append(buttonGroup([convert, print]));

    const text = $('tab-text');
    text.addEventListener('input', () => {
      const typed = readText(text);
      this.#raw = typed.trimEnd() === this.#shownText.trimEnd() ? null : typed;
      this.#showConverting();
    });
    text.addEventListener('paste', ({ clipboardData }) => {
      const pasted = clipboardData.getData('text/plain');
      if (pasted.includes('\n')) this.#spacing = undefined; // It may have another
      if (isWriting(pasted)) setTimeout(() => this.#offerToConvert()); // Once it is there
    });
    // Only the text is copied, without the score between its lines
    for (const type of ['copy', 'cut']) {
      text.addEventListener(type, (event) => {
        const selection = getSelection();
        if (selection.isCollapsed) return;
        event.preventDefault();
        event.clipboardData.setData('text/plain', readText(selection.getRangeAt(0).cloneContents()));
        if (type === 'cut') document.execCommand('delete');
      });
    }
    this.#dragText();
  }

  /** Text that is not converted is shown as it is, whatever the settings say. */
  get #asText() {
    return this.#raw !== null || this.#store.look().format === 'text';
  }

  #showConverting() {
    $('tab-convert').disabled = this.#raw === null;
  }

  /** Puts the focus on the tab, however it is shown. */
  #focus(options) {
    $(this.#asText ? 'tab-text' : 'segments').focus(options);
  }

  /** Asks what to do with text that has not been converted, if there is any. Returns whether to go on. */
  async #finishText() {
    if (this.#raw === null) return true;
    const { answer } = await ask('Convert Text to Tab?', { answers: [['yes', 'Convert'], ['no', 'Don’t Convert'], ['', 'Cancel']] });
    if (answer === 'yes') return this.#convert();
    if (answer === 'no') {
      this.#raw = null;
      this.#draw();
    }
    return answer === 'no';
  }

  async #offerToConvert() {
    const { answer } = await ask('This is a tab in text format. Convert it?', { answers: [['yes', 'Convert'], ['', 'Not Now']] });
    if (answer === 'yes') await this.#convert();
    else this.#focus();
  }

  /** Makes the text into the tab, and shows that. Returns whether it could. */
  async #convert() {
    let read;
    try {
      read = readTab(saysHow(this.#raw) ? this.#raw : `${this.#about}\n\n${this.#raw}`, { ...this.#tab, spacing: this.#spacing });
    } catch (error) {
      this.#say(error.message);
      return false;
    }
    const { tab, remarks } = read;
    const name = $('tab-name').value.trim() || read.name;
    const raw = this.#raw;
    this.#raw = null;
    if (tab.instrument === this.#tab.instrument) {
      this.stop();
      this.#store.choose({ tuning: tab.tuning, capo: tab.capo });
      this.#at = { column: 0, string: 0 };
      this.#anchor = null;
      this.#place = null;
      this.#change({ ...tab, frets: this.#store.current().frets });
    } else if (!await this.#openTab(tab)) {
      this.#raw = raw;
      this.#draw();
      return false;
    }
    if (this.#name === null) $('tab-name').value = name;
    this.#draw();
    this.#focus();
    this.#say(['Converted', ...remarks].join('. '));
    return true;
  }

  /** Takes text from elsewhere that has a tab in it, shows it as it is, and converts it, after a question if it is pasted. */
  async #takeText(text, pasted = true) {
    const own = isEmpty(this.#tab) || readTab(text, this.#tab).tab.instrument !== this.#tab.instrument;
    // It goes under anything that is there already
    const before = own ? '' : `${this.#raw ?? tabToText(this.#tab)}\n\n[Part ${this.#tab.starts.length + 1}]\n\n`;
    this.#raw = before + text.replaceAll('\r', '').trimEnd();
    this.#spacing = undefined;
    this.#draw();
    await (pasted ? this.#offerToConvert() : this.#convert());
  }

  /** Opens a file with a tab in it, in text format or as this app once saved them. */
  async openFile(text, name) {
    let tab = null;
    try {
      tab = fromText(text);
    } catch {
      if (!isWriting(text)) {
        this.#say('No tab in text format was found in that file');
        return;
      }
    }
    if (!await this.#finishText()) return;
    if (tab) {
      if (!await this.#openTab(tab)) return;
    } else if (readTab(text, this.#tab).tab.instrument === this.#tab.instrument) { // Others leave this one as it is
      if (!await this.#mayLeave()) return;
      this.#replace(this.#empty());
    }
    $('tab-name').value = (tab ? '' : readTab(text).name) || name;
    this.#showBook();
    if (!tab) await this.#takeText(text, false);
  }

  /** The tab in text format, for a file. */
  get writing() {
    return this.#raw ?? tabToWriting(this.#tab, $('tab-name').value.trim() || 'Untitled');
  }

  /** The tab as text, in pieces, as from writeText(). size is that of its numbers, and width how much room there is, in pixels. */
  #writeText(size, width) {
    const { fontName, score: scored, beats: counted, lyrics: worded, pima } = this.#store.look();
    return writeText(pima ? this.#tab : withoutFingers(this.#tab), { size, like: `"${fontName}", sans-serif`, mono: TAB_FONTS.some(({ name, mono }) => mono && name === fontName) ? fontName : null, width, scored, counted, worded });
  }

  /** The line that says how it is set up, or nothing if that is not to be seen. */
  #drawHead() {
    if (!this.#store.look().info) return [];
    return [drawTabHead(this.#tab, { range: this.#transport.pace, moved: this.#tab.moved ?? 0 })];
  }

  /** Shows the text, at a size in percent. */
  #drawText(size) {
    const box = $('tab-text');
    const { style, about, pieces, spacing } = this.#writeText(this.#store.look().font, (this.#width - PADDING - 4) / (size / 100));
    Object.assign(box.style, style, { zoom: size / 100 });
    $('tab-text-info').style.zoom = size / 100;
    $('tab-text-info').replaceChildren(...(this.#raw === null || !saysHow(this.#raw) ? this.#drawHead() : []));
    this.#about = about;
    const systems = [];
    const parts = pieces.flatMap(({ text, line, score: under }, i) => {
      const element = Object.assign(document.createElement('span'), { textContent: text });
      if (line) systems.push({ ...line, element, under });
      // What follows a score is on a new line already
      return [element, '\n', ...(under ? [under] : []), ...(i === pieces.length - 1 ? [] : ['\n'])];
    });
    this.#shownText = parts.map(readPart).join('');
    if (this.#raw === null) {
      box.replaceChildren(...parts);
      this.#spacing = spacing;
      this.#systems = systems;
    } else {
      if (readText(box) !== this.#raw) box.replaceChildren(this.#raw);
      this.#systems = [];
    }
    this.#showTextChosen();
  }

  /** The place in the text nearest to the pointer, as { column, string }, string being null under the strings, or null if it is on no line. */
  #textPlaceAt({ clientX, clientY }) {
    const zoom = this.#store.look().size / 100;
    const box = $('tab-text').getBoundingClientRect();
    const across = (clientX - box.left) / zoom + $('tab-text').scrollLeft;
    const found = this.#systems.map((system) => ({ system, ...this.#spanOf(system) })).find(({ top, bottom }) => clientY >= top && clientY < bottom);
    if (!found) return null;
    const { system: { from, to, x, top, row, strings }, top: begin } = found;
    const columns = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const column = columns.reduce((a, b) => (Math.abs(x(b) - across) < Math.abs(x(a) - across) ? b : a));
    const string = Math.floor(((clientY - begin) / zoom - top) / row);
    return { column, string: string >= strings ? null : Math.max(0, string) };
  }

  /** From where to where a line of text is on the screen, with the score under it. */
  #spanOf({ element, under }) {
    const { top, bottom } = element.getBoundingClientRect();
    return { top, bottom: under ? under.getBoundingClientRect().bottom : bottom };
  }

  /** Drags over the text to highlight places in it, as in the tab. A click puts the caret there. */
  #dragText() {
    const text = $('tab-text');
    let press = null;
    text.addEventListener('pointerdown', (event) => {
      const place = event.button === 0 && this.#raw === null ? this.#textPlaceAt(event) : null;
      if (!place) return;
      if (event.shiftKey) {
        this.#highlightText(this.#anchor ?? this.#at, place);
        return;
      }
      press = { place, at: [event.clientX, event.clientY] };
      text.setPointerCapture(event.pointerId);
    });
    // The browser would highlight whole lines of text
    text.addEventListener('mousedown', (event) => { if (press || (event.shiftKey && this.#raw === null)) event.preventDefault(); });
    text.addEventListener('pointermove', (event) => {
      if (!press) return;
      const place = this.#textPlaceAt(event);
      if (!place || (!press.dragged && Math.hypot(event.clientX - press.at[0], event.clientY - press.at[1]) < 5)) return;
      press.dragged = true;
      text.focus({ preventScroll: true });
      this.#highlightText(press.place, place);
    });
    text.addEventListener('pointerup', ({ clientX, clientY }) => {
      if (press && !press.dragged) {
        const { column, string } = press.place;
        text.focus({ preventScroll: true });
        this.#choose({ column, string: string ?? 0 });
        const caret = document.caretPositionFromPoint(clientX, clientY);
        if (caret && text.contains(caret.offsetNode)) getSelection().collapse(caret.offsetNode, caret.offset);
      }
      press = null;
    });
    text.addEventListener('pointercancel', () => { press = null; });
    text.addEventListener('keydown', (event) => {
      if (this.#raw !== null || event.altKey) return;
      const { key, ctrlKey } = event;
      const does = ctrlKey ? { z: 'undo', y: 'redo', Z: 'redo', ...(this.#anchor ? { c: 'copy', x: 'cut', v: 'paste' } : {}) }[key] : null;
      if (does) this.#edit(does);
      else if (this.#anchor && key === 'Delete') this.#delete();
      else if (this.#anchor && key === 'Backspace') this.#clear();
      else if (this.#anchor && key === 'Escape') this.#choose(this.#at);
      else {
        if (this.#anchor && !ctrlKey && key.length === 1) this.#choose(this.#at); // It is typed at the caret
        return;
      }
      event.preventDefault();
    });
  }

  /** Highlights from one place in the text to another. Under the strings, that is whole columns. */
  #highlightText(from, to) {
    getSelection().removeAllRanges();
    if (from.string === null || to.string === null) this.#chooseColumns(to.column, from.column);
    else this.#choose({ column: to.column, string: to.string }, { column: from.column, string: from.string });
  }

  /** Covers some places in the text, as { from, to, top, bottom }, on every line that they are on. */
  #coverText(className, { from, to, top, bottom }) {
    const home = $('tab-text-box');
    for (const old of home.querySelectorAll(`.${className}`)) old.remove();
    if (from === null) return null;
    const zoom = this.#store.look().size / 100;
    const [box, page] = [$('tab-text').getBoundingClientRect(), home.getBoundingClientRect()];
    const covers = this.#systems.filter((system) => system.from <= to && system.to >= from).map((system) => {
      const { x, row, strings } = system;
      const span = this.#spanOf(system);
      const [first, last] = [Math.max(from, system.from), Math.min(to, system.to)];
      const half = row * 0.4; // Half a column, near enough
      const [left, right] = [x(first) - half - 1, last < system.to ? Math.max(x(last) + half + 1, x(last + 1) - half - 1) : system.width];
      const isAll = top === 0 && bottom >= strings - 1;
      const [upper, lower] = isAll ? [span.top, span.bottom] : [span.top + (system.top + top * row) * zoom, span.top + (system.top + (bottom + 1) * row) * zoom];
      const cover = Object.assign(document.createElement('div'), { className });
      Object.assign(cover.style, { left: `${box.left - page.left + (left - $('tab-text').scrollLeft) * zoom}px`, width: `${(right - left) * zoom}px`, top: `${upper - page.top}px`, height: `${lower - upper}px` });
      return cover;
    });
    home.append(...covers);
    return covers[0] ?? null;
  }

  #showTextChosen() {
    this.#coverText('text-highlight', this.#anchor && this.#raw === null ? this.#area() : { from: null });
  }

  // ---------- Printing ----------

  /** Shows the pages, to be printed from there. */
  #print() {
    this.stop();
    const { blocks, holder } = this.#asText ? this.#textForPaper() : this.#tabForPaper();
    return showPreview({ title: $('tab-name').value.trim(), blocks, holder });
  }

  #textForPaper() {
    const { style, pieces, legend } = this.#writeText(12, PAPER);
    this.#paper = true;
    const head = this.#drawHead();
    this.#paper = false;
    const block = (text, under = null) => {
      const box = document.createElement('div');
      Object.assign(box.style, style);
      box.append(Object.assign(document.createElement('pre'), { textContent: text }), ...(under ? [under] : []));
      return box;
    };
    // A heading stays with what follows it
    const blocks = pieces.filter(({ heading }) => !heading).map((piece) => {
      const before = pieces[pieces.indexOf(piece) - 1];
      return block(`${before?.heading ? `${before.text}\n` : ''}${piece.text}`, piece.score);
    });
    const holder = Object.assign(document.createElement('div'), { className: 'text-sheet' });
    return { blocks: [...head, ...blocks, ...(legend ? [block(legend)] : [])], holder };
  }

  #tabForPaper() {
    this.#paper = true;
    this.#draw(100);
    const sheet = $('segments').querySelector('.sheet');
    const blocks = [...sheet.children];
    this.#paper = false;
    this.#draw();
    return { blocks, holder: sheet.cloneNode(false) };
  }

  /** Does something with the tabs in the book, once any name typed has been taken. */
  async #inBook(action) {
    try {
      if (await this.#takeName() && await this.#finishText() && await action() === NAME_IT) {
        $('tab-name').focus();
        return;
      }
    } catch (error) {
      this.#say(`That could not be done: ${error.message}`);
    }
    if (document.activeElement !== $('tab-name') || this.#name !== null) this.#focus();
  }

  /** Shows which things there are to do with the book. */
  #showBook() {
    this.#listTabs();
    $('tab-save').disabled = !this.#changed && !(this.#name === null && $('tab-name').value.trim());
    $('tab-remove').disabled = this.#name === null && !this.#changed;
  }

  /** Lists the tabs in the book, for each instrument. */
  #listTabs() {
    const { tabs } = this.#store.library;
    const words = plain($('tab-search').value);
    const fitting = tabs.filter(({ name, text }) => plain(`${name} ${readHead(text)}`).includes(words));
    const list = INSTRUMENTS.flatMap(({ id, name: heading }) => {
      const some = fitting.filter(({ text }) => instrumentOf(text) === id);
      return some.length ? [{ tag: 'h3', text: heading }, ...some.map(({ name, text }) => {
        // Like the songs: chosen by one click, played by another, and stopped by the next
        const act = ({ detail }) => {
          if (name !== this.#name) this.#inBook(() => this.#openText(text, name));
          else if (!this.#transport.playing) this.#transport.toggle();
          else if (detail < 2) this.stop();
        };
        return { tag: 'button', text: name, on: name === this.#name, act };
      })] : [];
    });
    fillPicks($('tab-list'), list.length ? list : [{ tag: 'p', text: tabs.length ? 'No tab like that' : 'You have not saved any tabs yet' }]);
  }

  /** Whether anything would be lost by starting on another tab. */
  get #changed() {
    const text = toText(this.#tab);
    return text !== this.#saved && !(this.#name === null && isEmpty(this.#tab));
  }

  /** Asks whether to save the tab before going on to another, if it has changed. Returns whether to go on. */
  async #mayLeave() {
    return !this.#changed || await this.#offerToSave() !== '';
  }

  /** Asks whether to save the tab. Returns 'saved', 'no', or '' to do nothing. */
  async #offerToSave() {
    const unnamed = this.#name === null;
    const { answer, name } = await ask(`Save Tab${unnamed ? '' : ` ${this.#name}`}?`, {
      answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']],
      name: unnamed ? $('tab-name').value : null,
    });
    if (answer !== 'save') return answer;
    if (unnamed) $('tab-name').value = name;
    return await this.#save() ? 'saved' : '';
  }

  /** Finds what the tab being worked on was saved as, if it still is. */
  #findSaved(name) {
    const found = name ? this.#store.library.find(name) : null;
    const tab = found && fromText(found.text);
    const same = tab?.instrument === this.#tab.instrument;
    this.#name = same ? found.name : null;
    this.#saved = same ? toText(tab) : null;
    this.#showName();
  }

  /** A new tab for the instrument in use. */
  #empty() {
    const { id, tuning, capo, frets } = this.#store.current();
    return { ...newTab(id, tuning), signature: USUAL_TIME, capo, frets };
  }

  async #startNew() {
    if (!await this.#mayLeave()) return null;
    this.#replace(this.#empty());
    return NAME_IT;
  }

  /** Starts on another tab. name is what it is saved as in the book, if it is. */
  #replace(tab, name = null) {
    this.stop();
    this.#name = name;
    this.#saved = name === null ? null : toText(tab);
    this.#showName();
    this.#at = { column: 0, string: 0 };
    this.#anchor = null;
    this.#place = null;
    this.#change(tab);
    this.#forget();
    this.#focus();
  }

  /** Opens a tab from the book by its name. */
  openSaved(name) {
    return this.#inBook(() => this.#openText(this.#store.library.find(name).text, name));
  }

  #openText(text, name) {
    return this.#openTab(fromText(text), name);
  }

  /** Goes on to a tab, which may be for another instrument. Returns whether it did. */
  async #openTab(tab, name = null) {
    const { instrument, tuning, capo } = tab;
    const same = instrument === this.#tab.instrument;
    if (!same) {
      // The tab it takes the place of is the one kept for its own instrument
      const before = this.#tab.instrument;
      this.#store.choose({ instrument });
      this.follow();
      if (!await this.#mayLeave()) {
        this.#store.choose({ instrument: before });
        this.follow();
        return false;
      }
    } else if (!await this.#mayLeave()) {
      return false;
    }
    this.#store.choose({ tuning, capo });
    this.#replace({ ...tab, frets: this.#store.current().frets }, name);
    return true;
  }

  #showName() {
    $('tab-name').value = this.#name ?? '';
  }

  /**
   * Renames the tab to what was typed in its place, if it has been saved. Until
   * then, that is only what it will be saved as. Returns false if turned down.
   */
  #takeName() {
    // Asking a question takes the focus from the name, which leads back here
    this.#taking ??= this.#rename($('tab-name').value.trim()).finally(() => { this.#taking = null; });
    return this.#taking;
  }

  async #rename(name) {
    if (this.#name === null || name === this.#name) return true;
    if (!name || !await this.#mayReplace(name)) {
      this.#showName();
      return !name;
    }
    try {
      await this.#store.library.rename(this.#name, name);
    } catch (error) {
      this.#showName();
      this.#say(`That could not be done: ${error.message}`);
      return false;
    }
    this.#setName(name, this.#saved);
    return true;
  }

  /** Whether a name is free, or may be taken from the tab that has it. */
  async #mayReplace(name) {
    const other = this.#store.library.find(name);
    if (!other || other.name.toLowerCase() === this.#name?.toLowerCase()) return true;
    const { answer } = await ask(`Replace Tab ${other.name}?`, { answers: [['yes', 'Replace'], ['', 'Cancel']] });
    return answer === 'yes';
  }

  /** Returns whether it was saved. */
  async #save() {
    const name = this.#name ?? $('tab-name').value.trim();
    if (!name) {
      $('tab-name').focus();
      this.#say('Type a name for the tab, then press Enter');
      return false;
    }
    if (this.#name === null && !await this.#mayReplace(name)) return false;
    const text = toText(this.#tab);
    await this.#store.library.save(name, text);
    this.#setName(name, text);
    this.#say('Saved');
    return true;
  }

  /** Deletes the tab, and starts a new one. One that was never saved can be saved instead. */
  async #remove() {
    if (this.#name === null) {
      if (await this.#offerToSave() === 'no') this.#replace(this.#empty());
      return;
    }
    const { answer } = await ask(`Delete Tab ${this.#name}?`, { answers: [['yes', 'Delete'], ['', 'Cancel']] });
    if (answer !== 'yes') return;
    await this.#store.library.remove(this.#name);
    this.#replace(this.#empty());
  }

  #setName(name, saved) {
    this.#name = name;
    this.#saved = saved;
    this.#showName();
    this.#store.save(this.#tab.instrument, toText(this.#tab), name);
    this.#draw();
  }

  // ---------- Playing ----------

  #steps(backwards) {
    // One place alone is where the cursor is, not something to play
    const { from, to } = this.#area();
    return tabSteps(this.#tab, from < to ? { from, to } : null, backwards);
  }

  /** The space bar clears what is highlighted, and otherwise plays or pauses. */
  pressSpace() {
    if (this.#anchor && !this.#transport.playing) this.#clear();
    else this.#transport.toggle();
  }

  #showPlayhead(column) {
    if (this.#asText) {
      this.#playhead.remove();
      const cover = this.#coverText('text-played', column === null ? { from: null } : { from: column, to: column, top: 0, bottom: Infinity });
      cover?.scrollIntoView({ block: 'nearest' });
      return;
    }
    this.#coverText('text-played', { from: null });
    const at = column === null ? null : $('segments').querySelector(`:is(.cell, .chord)[data-column="${column}"]`);
    if (!at) {
      this.#playhead.remove();
      return;
    }
    this.#playhead.style.gridColumn = at.style.gridColumn;
    if (this.#playhead.parentNode !== at.parentNode) {
      at.parentNode.append(this.#playhead);
      at.parentNode.scrollIntoView({ block: 'nearest' });
    }
  }

  // ---------- Editing ----------

  /** Changes what is written. Changes in a row that merge as the same thing are undone together. */
  #change(tab, merge = null) {
    if (this.#settled && (merge === null || merge !== this.#merging)) this.#done.push(this.#settled);
    this.#undone = [];
    this.#merging = merge;
    this.#put(tab);
  }

  /** Changes the speed or tuning, which undoing leaves alone. */
  #adjust(changes) {
    this.#inPlace(() => this.#put({ ...this.#tab, ...changes }));
  }

  /** Changes the time signature, and the bars with it. The cursor stays on what it is on. */
  #setSignature(signature) {
    const tab = withSignature(this.#tab, signature);
    if (tab.columns !== this.#tab.columns) {
      const column = tab.columns.indexOf(this.#tab.columns[this.#at.column]);
      this.#at = { ...this.#at, column: column < 0 ? Math.min(this.#at.column, tab.columns.length - 1) : column };
      this.#anchor = null;
    }
    this.#inPlace(() => this.#change(tab));
  }

  /** Does something that the page is not to scroll for. */
  #inPlace(action) {
    const page = $('tab-sheet');
    const { scrollTop } = page;
    action();
    page.scrollTop = scrollTop;
  }

  #put(tab) {
    this.#cutPlayed();
    this.#tab = tab;
    // On the score, the cursor stays where it is, and notes come and go
    if (this.#place !== null) this.#at = { ...this.#at, string: stringAt(tab, this.#at.column, this.#place) };
    this.#typing = false;
    this.#store.save(tab.instrument, toText(tab), this.#name);
    this.#say('');
    this.#draw();
    this.#settle();
    this.#transport.measure();
  }

  #settle() {
    this.#settled = { columns: this.#tab.columns, starts: this.#tab.starts, signature: this.#tab.signature, moved: this.#tab.moved ?? 0, at: this.#at, anchor: this.#anchor, place: this.#place };
    $('tab-undo').disabled = this.#done.length === 0;
    $('tab-redo').disabled = this.#undone.length === 0;
  }

  /** Makes this the first state there is to go back to. */
  #forget() {
    this.#done = [];
    this.#undone = [];
    this.#settled = null;
    this.#merging = null;
    if (this.#tab) this.#settle();
  }

  #undo() {
    this.#travel(this.#done, this.#undone);
  }

  #redo() {
    this.#travel(this.#undone, this.#done);
  }

  #travel(from, to) {
    if (from.length === 0) return;
    to.push(this.#settled);
    const { columns, starts, signature, moved, at, anchor, place } = from.pop();
    this.#at = at;
    this.#place = this.#store.look().score ? place : null;
    if (this.#place === null && at.string < 0) this.#at = { ...at, string: 0 };
    this.#anchor = anchor;
    this.#merging = null;
    // The key goes with the notes
    const key = moveKey(this.#tab.key, moved - (this.#tab.moved ?? 0));
    this.#put({ ...this.#tab, columns, starts, signature, moved, key });
  }

  /** What is highlighted, or else the place at the cursor. */
  #area() {
    const { column, string } = this.#at;
    const other = this.#anchor ?? this.#at;
    return {
      from: Math.min(column, other.column),
      to: Math.max(column, other.column),
      top: Math.min(string, other.string),
      bottom: Math.max(string, other.string),
    };
  }

  /**
   * Moves the cursor. With anchor, everything between the two is highlighted. place
   * is for one on the score.
   */
  #choose(at, anchor = null, place = null) {
    this.#cutPlayed();
    this.#at = at;
    this.#place = place;
    this.#anchor = anchor && (anchor.column !== at.column || anchor.string !== at.string) ? anchor : null;
    this.#typing = false;
    this.#merging = null;
    this.#showChosen();
    this.#settle();
  }

  get #strings() {
    return tabInstrument(this.#tab).strings.length;
  }

  #cellAt = ({ column, string }) => this.#tab.columns[column].cells?.[string] ?? null;

  /** Moves the cursor to a place on the score. */
  #chooseOnScore(column, place) {
    this.#choose({ column, string: stringAt(this.#tab, column, place) }, null, place);
  }

  /** Highlights whole columns. */
  #chooseColumns(column, other) {
    this.#choose({ column, string: this.#strings - 1 }, { column: other, string: 0 });
  }

  /** Where on a score the pointer is: { picture, column, place }, or null. */
  #spotAt(event) {
    const picture = document.elementFromPoint(event.clientX, event.clientY)?.closest('.score');
    const staff = this.#staves.get(picture);
    if (!staff) return null;
    const box = picture.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * staff.edges.at(-1);
    const column = staff.from + staff.edges.findLastIndex((edge) => edge <= x);
    if (column < staff.from || column > staff.to) return null; // On the clef, or past the end
    return { picture, column, place: placeAt(this.#tab, picture, (event.clientY - box.top) / box.height) };
  }

  #placeOf(element) {
    const cell = element?.closest?.('.cell');
    return cell ? { column: Number(cell.dataset.column), string: Number(cell.dataset.string) } : null;
  }

  #pointerDown(event) {
    if (event.button !== 0 || event.target.closest('.tab-head')) return;
    getSelection().removeAllRanges();
    const open = document.querySelector(':popover-open');
    if (open) { // Then a click only closes it
      open.hidePopover();
      return;
    }
    const remove = event.target.closest('.remove-line');
    if (remove) {
      const from = Number(remove.dataset.from);
      const tab = removeColumns(this.#tab, from, Number(remove.dataset.to));
      this.#at = { ...this.#at, column: Math.min(from, tab.columns.length - 1) };
      this.#anchor = null;
      this.#change(tab);
      return;
    }
    if (event.target.closest('.over-card')) return;
    if (event.target.closest('.word-field')) return;
    const under = event.target.closest('.word');
    if (under) {
      const { column } = under.dataset;
      if (document.activeElement.closest('.over-card, .word')) document.activeElement.blur();
      this.#writeUnder(Number(column));
      this.#naming = true;
      return;
    }
    const slot = event.target.closest('.chord, .above, .picking');
    if (slot) {
      const { column } = slot.dataset; // Found first, as the name of another one is taken now, which draws the tab again
      if (document.activeElement.closest('.over-card')) document.activeElement.blur();
      this.#writeOver(Number(column));
      this.#naming = true;
      return;
    }
    const spot = this.#spotAt(event);
    if (spot) {
      const { column, place } = spot;
      this.#ghost?.remove();
      if (event.shiftKey) {
        this.#chooseColumns(column, (this.#anchor ?? this.#at).column);
        return;
      }
      const chosen = !this.#anchor && column === this.#at.column && place === this.#place;
      this.#press = { place: { column, string: 0 }, chosen, onScore: true };
      if (!chosen) this.#chooseOnScore(column, place);
      return;
    }
    const place = this.#placeOf(event.target);
    if (!place) { // Beside the tab, so away from it
      event.preventDefault();
      $('segments').blur();
      return;
    }
    if (event.shiftKey) {
      this.#choose(place, this.#anchor ?? this.#at);
      return;
    }
    const chosen = !this.#anchor && this.#place === null && place.column === this.#at.column && place.string === this.#at.string;
    this.#press = { place, chosen };
    if (!chosen) this.#choose(place);
  }

  /** Asks what goes over a column, right there: a chord, fingers and the way to pick. */
  #writeOver(column) {
    const slot = $('segments').querySelector(`.chord[data-column="${column}"]`);
    if (!slot) return;
    const { chord = '', above, cells } = this.#tab.columns[column];
    const card = Object.assign(document.createElement('div'), { className: 'over-card' });
    const field = Object.assign(document.createElement('input'), {
      type: 'text', value: chord, maxLength: CHORD_LENGTH, autocomplete: 'off', placeholder: 'Chord',
    });
    field.setAttribute('aria-label', 'Name of the Chord');
    // The user's own can be chosen from
    $('own-chords').replaceChildren(...this.#store.ownChords().map((name) => new Option(name)));
    field.setAttribute('list', 'own-chords');
    const chosen = new Set(above);
    const played = cells.some((cell) => cell !== null);
    const picks = OVER.map(({ sign, name }) => {
      const button = Object.assign(document.createElement('button'), {
        type: 'button', title: played ? name : `${name} (needs a note)`, disabled: !played,
      });
      button.append(...drawPicking([sign]));
      button.dataset.sign = sign;
      button.setAttribute('aria-label', name);
      button.addEventListener('click', () => {
        const on = !chosen.has(sign);
        // Either with a pick, one way at a time, or with fingers, of which there can be several
        for (const other of isStroke(sign) ? ['n', 'V', ...FINGERS] : ['n', 'V']) chosen.delete(other);
        chosen[on ? 'add' : 'delete'](sign);
        show();
      });
      return button;
    });
    const show = () => picks.forEach((button) => button.setAttribute('aria-pressed', String(chosen.has(button.dataset.sign))));
    show();
    let done = false;
    const finish = (take) => {
      if (done) return;
      done = true;
      const name = field.value.trim();
      const signs = ABOVE.filter((sign) => chosen.has(sign));
      card.remove();
      if (!take || (name === chord && signs.join() === above.join())) return;
      this.#change(withAbove(withChord(this.#tab, column, name), column, signs));
    };
    field.addEventListener('blur', () => finish(true));
    card.addEventListener('mousedown', (event) => { if (event.target !== field) event.preventDefault(); }); // The focus stays there
    card.addEventListener('keydown', (event) => {
      event.stopPropagation(); // Not for the tab
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      finish(event.key === 'Enter');
      this.#focus();
    });
    const row = document.createElement('div');
    const [fingers, strokes] = [picks.slice(0, FINGERS.length), picks.slice(FINGERS.length)];
    row.append(...fingers, Object.assign(document.createElement('span'), { textContent: 'or' }), ...strokes);
    card.append(field, row);
    slot.append(card);
    // Moved over if it would stick out at the side
    const page = $('segments').getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const out = Math.max(0, page.left + 4 - box.left) - Math.max(0, box.right - page.right + 4);
    card.style.marginLeft = `${out / (this.#store.look().size / 100)}px`;
    field.focus();
    field.select();
  }

  /** Lets what is sung at a column be typed right there. A space or a dash goes on to the next note. */
  #writeUnder(column) {
    const slot = $('segments').querySelector(`.word[data-column="${column}"]`);
    if (!slot) return;
    const { word = '' } = this.#tab.columns[column];
    const field = Object.assign(document.createElement('input'), { type: 'text', className: 'word-field', value: word, maxLength: WORD_LENGTH, autocomplete: 'off', spellcheck: false });
    field.setAttribute('aria-label', 'Lyrics');
    let done = false;
    const finish = (take, next = false) => {
      if (done) return;
      done = true;
      const text = field.value.trim();
      field.remove();
      if (take && text !== word) this.#inPlace(() => this.#change(withWord(this.#tab, column, text)));
      if (!next) return;
      const to = this.#tab.columns.findIndex(({ cells }, i) => i > column && cells?.some(Boolean));
      if (to < 0) this.#focus();
      else this.#writeUnder(to);
    };
    field.addEventListener('blur', () => finish(true));
    field.addEventListener('keydown', (event) => {
      event.stopPropagation(); // Not for the tab
      const { key } = event;
      if (![' ', '-', 'Tab', 'Enter', 'Escape'].includes(key)) return;
      event.preventDefault();
      if (key === '-' && field.value.trim()) field.value += '-';
      finish(key !== 'Escape', [' ', '-', 'Tab'].includes(key));
      if (key === 'Enter' || key === 'Escape') this.#focus();
    });
    slot.append(field);
    field.focus();
    field.select();
    field.scrollIntoView({ block: 'nearest' });
  }

  #pointerMove(event) {
    if (!this.#press) {
      this.#ghost?.remove();
      const spot = this.#spotAt(event);
      if (spot) this.#ghost = drawPlace(this.#tab, spot.picture, spot.place, this.#staves.get(spot.picture).x(spot.column), false);
      return;
    }
    if (!(event.buttons & 1)) { // Let go of outside
      this.#press = null;
      return;
    }
    const place = this.#placeOf(document.elementFromPoint(event.clientX, event.clientY));
    if (this.#press.onScore) {
      const column = this.#spotAt(event)?.column ?? place?.column;
      if (column === undefined || column === this.#at.column) return;
      this.#press.chosen = false;
      this.#chooseColumns(column, this.#press.place.column);
      return;
    }
    if (!place) return;
    if (place.column === this.#at.column && place.string === this.#at.string) return;
    this.#press.chosen = false; // Dragging, so not a click
    this.#choose(place, this.#press.place);
  }

  /** A click on the place already chosen goes on to the next fret. */
  #pointerUp() {
    const chosen = this.#press?.chosen;
    this.#press = null;
    if (!chosen) return;
    if (this.#place !== null) {
      this.#writePlace();
      return;
    }
    const frets = lastFret(this.#tab);
    const fret = this.#cellAt(this.#at)?.fret;
    this.#writeFret(typeof fret === 'number' && fret < frets ? fret + 1 : 0);
  }

  #key(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape' && document.querySelector(':popover-open')) return; // Which that closes
    if (this.#place !== null && this.#scoreKey(event)) {
      event.preventDefault();
      return;
    }
    const sign = SIGNS.flat().find(({ key }) => key === event.key.toLowerCase());
    if (/^\d$/.test(event.key)) this.#digit(Number(event.key));
    else if (event.key === 'Backspace') this.#clear();
    else if (event.key === 'Delete') this.#delete();
    else if (event.key === 'Insert' || (event.key === 'Tab' && !event.shiftKey)) this.#insertHere();
    else if (event.key === 'Enter') this.#insertLine();
    else if (event.key.startsWith('Arrow')) this.#arrow(event.key, event.shiftKey);
    else if (event.key === 'Escape') {
      if (this.#place === null) this.#choose(this.#at);
    }
    else if (sign) this.#addSign(sign);
    else return;
    event.preventDefault();
  }

  #shortcut(event) {
    if (event.key.toLowerCase() === 'c' && String(getSelection())) return; // Of what is over the tab
    const edit = EDITS.flat().find(({ keys }) => keys?.includes(event.shiftKey ? event.key.toUpperCase() : event.key.toLowerCase()));
    if (edit) this.#edit(edit.does);
    else if (event.key.toLowerCase() === 'a') {
      this.#choose({ column: this.#tab.columns.length - 1, string: this.#strings - 1 }, { column: 0, string: 0 });
    } else return;
    event.preventDefault();
  }

  // ---------- Writing on the score ----------

  /** Keys that do something else on the score than on the tab. Returns whether this was one. */
  #scoreKey({ key, shiftKey }) {
    const { column } = this.#at;
    if (/^[a-g]$/i.test(key)) {
      // The nearest one with that name
      const place = [0, 1, -1, 2, -2, 3, -3].map((away) => this.#place + away).find((p) => letterOf(p) === key.toUpperCase());
      const string = stringAt(this.#tab, column, place);
      if (string < 0) this.#writeNote(-1, notesAt(this.#tab, place)[0]);
      else this.#chooseOnScore(column, place);
    } else if ('#+='.includes(key)) this.#shift(1);
    else if (key === '-') this.#shift(-1);
    else if (key === 'ArrowUp' || key === 'ArrowDown') {
      const { strings } = tabInstrument(this.#tab);
      const open = strings.map((_, string) => pitchOf(this.#tab, { fret: 0, wrap: '' }, string));
      const lowest = placeOf(this.#tab, Math.min(...open)).place;
      const highest = placeOf(this.#tab, Math.max(...open) + lastFret(this.#tab)).place;
      this.#chooseOnScore(column, Math.min(highest, Math.max(lowest, this.#place + (key === 'ArrowUp' ? 1 : -1))));
    } else if (shiftKey && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      const to = column + (key === 'ArrowLeft' ? -1 : 1);
      if (this.#tab.columns[to]) this.#chooseColumns(to, column);
    } else return /^\d$/.test(key);
    return true;
  }

  /** A click on the place already chosen writes a note, and then changes it to its sharp or flat and back. */
  #writePlace() {
    const { column, string } = this.#at;
    if (this.#tab.columns[column].bar) return;
    const notes = notesAt(this.#tab, this.#place);
    const cell = this.#cellAt(this.#at);
    const now = cell && cell.fret !== 'x' ? notes.indexOf(pitchOf(this.#tab, cell, string)) : -1;
    this.#writeNote(string, notes[(now + 1) % notes.length], `note at ${column} ${this.#place}`);
  }

  /** Moves the note at the cursor by a semitone. */
  #shift(by) {
    const cell = this.#cellAt(this.#at);
    if (cell) this.#writeNote(this.#at.string, pitchOf(this.#tab, cell, this.#at.string) + by);
    else this.#say('Choose a note first');
  }

  /** Writes a note that sounds as midi, in place of the one on a string if that is not -1. */
  #writeNote(string, midi, merge = null) {
    const { column } = this.#at;
    if (this.#tab.columns[column].bar) return;
    const target = stringFor(this.#tab, column, midi, string);
    if (target < 0) {
      const alone = stringFor(withEmpty(this.#tab, column), column, midi);
      this.#say(alone < 0 ? `That note is out of reach on this ${tabInstrument(this.#tab).name.toLowerCase()}` : 'No string is free for that note within reach of the others');
      return;
    }
    const old = this.#cellAt(this.#at);
    const fret = midi - pitchOf(this.#tab, { fret: 0, wrap: '' }, target);
    // A harmonic would sound something else
    const cell = { ...(old ?? newNote(fret)), fret, wrap: old?.wrap === '(' ? '(' : '' };
    const without = string < 0 ? this.#tab : withCell(this.#tab, { column, string }, () => null);
    this.#anchor = null;
    this.#place = placeOf(this.#tab, midi).place;
    this.#change(withRoom(withCell(without, { column, string: target }, () => cell), column), merge);
  }

  // ---------- Writing on the tab ----------

  /** Two digits typed in a row make one number, if there is such a fret. */
  #digit(digit) {
    const before = this.#cellAt(this.#at)?.fret;
    const joined = this.#typing && typeof before === 'number' ? before * 10 + digit : digit;
    this.#writeFret(joined <= lastFret(this.#tab) ? joined : digit);
    this.#typing = true;
  }

  /** Any signs on the note stay. */
  #writeFret(fret) {
    this.#anchor = null;
    const { column, string } = this.#at;
    this.#change(
      withRoom(withCell(this.#tab, this.#at, (cell) => ({ ...(cell ?? newNote(fret)), fret })), column),
      `fret at ${column} ${string}`,
    );
  }

  /** Clears what is highlighted, or the place at the cursor, and leaves the space. */
  #clear() {
    if (this.#at.string < 0 && !this.#tab.columns[this.#at.column].bar) return; // An empty place on the score
    this.#leave(clearArea(this.#tab, this.#area()));
  }

  /**
   * Deletes what is highlighted, and its space. A single note leaves its space
   * at first; deleting again takes that too, if nothing else is in the column.
   */
  #delete() {
    if (this.#anchor) {
      const after = deleteArea(this.#tab, this.#area());
      this.#leave(after);
      if (after.left > 0) this.#say('The space is kept, as other strings have notes there');
    } else if (this.#cellAt(this.#at) || isBlank(this.#tab.columns[this.#at.column])) {
      this.#leave(this.#cellAt(this.#at) ? clearArea(this.#tab, this.#area()) : deleteArea(this.#tab, this.#area()));
    } else if (this.#tab.columns[this.#at.column].bar) {
      this.#clear();
    }
  }

  /** Takes up what was made of the area, with as much of it highlighted as is left. */
  #leave({ tab, left }) {
    const area = this.#area();
    const highlighted = this.#anchor !== null && left > 0;
    // If the end of a line went, stay on that line
    const ended = left === 0 && !this.#tab.starts.includes(area.from) && (tab.starts.includes(area.from) || area.from === tab.columns.length);
    this.#at = { column: Math.min(ended ? area.from - 1 : area.from, tab.columns.length - 1), string: area.top };
    this.#anchor = highlighted ? { column: area.from + left - 1, string: area.bottom } : null;
    this.#change(tab);
  }

  #arrow(key, extending) {
    const { column, string } = this.#at;
    const [across, down] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    const to = {
      column: Math.max(0, column + across),
      string: Math.min(this.#strings - 1, Math.max(0, string + down)),
    };
    if (to.column === this.#tab.columns.length) {
      if (extending) return;
      this.#change(insertColumns(this.#tab, to.column)); // Moving past the end makes room for more
    }
    if (this.#place !== null) {
      this.#chooseOnScore(to.column, this.#place);
      return;
    }
    this.#choose(to, extending ? this.#anchor ?? this.#at : null);
  }

  // ---------- Undo, copying and space ----------

  #setUpEdits() {
    $('tab-edits').append(...EDITS.map((group) => buttonGroup(group.map(({ does, name, keys, hint = keys && `Ctrl+${keys[0].toUpperCase()}`, path }) => {
      const button = document.createElement('button');
      button.id = `tab-${does}`;
      button.title = hint ? `${name} (${hint})` : name;
      button.setAttribute('aria-label', name);
      button.append(picture(path));
      if (does === 'insertBars') button.setAttribute('popovertarget', 'tab-bars');
      else button.addEventListener('click', () => this.#edit(does));
      return button;
    }))));
    this.#setUpBars();
  }

  /** Asks how to put in bars, from the button for it or from a click with the right button. */
  #setUpBars() {
    const [number, signature, beats, lined] = ['number', 'signature', 'beats', 'lines'].map((part) => $(`bars-${part}`));
    const box = $('tab-bars');
    signature.append(...SIGNATURES.map((text) => new Option(text)));
    box.addEventListener('beforetoggle', ({ newState }) => {
      if (newState !== 'open') return;
      $('bars-ask-signature').hidden = Boolean(this.#tab.signature); // Only asked for if it is not known
      signature.value = this.#tab.signature || '4/4';
      beats.checked = lined.checked = true;
    });
    box.addEventListener('toggle', ({ newState }) => {
      if (newState === 'open') number.select();
      else box.removeAttribute('style'); // Under its button again
    });
    box.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      box.hidePopover();
      this.#store.setLook({ beats: beats.checked });
      const size = parseInt(signature.value, 10) * this.#notesPerBeat(signature.value);
      const { tab, at } = insertBars(this.#tab, this.#area().to, Number(number.value), size, lined.checked);
      this.#at = { column: at, string: Math.max(0, this.#at.string) };
      this.#anchor = null;
      this.#place = null;
      this.#change({ ...tab, signature: signature.value });
      this.#focus();
    });

    const menu = $('tab-menu');
    let spot = [0, 0];
    let marked = null; // What was highlighted in the text, or where the cursor was
    const showAt = (popover) => popUpAt(popover, ...spot);
    const update = fillShowMenu(menu, LOOK.map(({ name, setting, on }) => ({
      name, on: () => on(this.#store.look()), act: () => {
        this.#store.setLook(setting(!on(this.#store.look())));
        this.#inPlace(() => this.open());
      },
    })));
    const updateLabels = fillShowMenu(menu, labelItems('tab-labels', () => this.#store.look().labels, (labels) => {
      this.#store.setLook({ labels });
      this.#inPlace(() => this.open());
    }), 'On the Strings');
    $('view-tabs').addEventListener('contextmenu', (event) => {
      if (event.target.closest('.tab-tools, .drop, input, textarea')) return;
      event.preventDefault();
      if (event.target.closest('.over-card')) return;
      update();
      updateLabels();
      for (const item of menu.querySelectorAll('.for-bars')) item.hidden = this.#asText; // There are none to choose there
      const over = event.target.closest('.chord, .above, .picking');
      const column = this.#placeOf(event.target)?.column ?? this.#spotAt(event)?.column ?? (over && Number(over.dataset.column));
      const { from, to } = this.#area();
      if (!this.#asText && column !== undefined && column !== null && (column < from || column > to)) this.#choose(this.#placeOf(event.target) ?? { column, string: 0 });
      const { number: several } = barsIn(this.#tab, this.#area());
      for (const [does, name] of [['clear', 'Clear'], ['delete', 'Delete']]) $(`tab-menu-${does}`).textContent = `${name} ${several > 1 ? 'Bars' : 'Bar'}`;
      marked = this.#asText && getSelection().rangeCount && $('tab-text').contains(getSelection().anchorNode) ? getSelection().getRangeAt(0).cloneRange() : null;
      const nothing = this.#asText && !this.#isHighlightedText && (!marked || marked.collapsed);
      $('tab-menu-cut').disabled = $('tab-menu-copy').disabled = nothing;
      spot = [event.clientX, event.clientY];
      showAt(menu);
    });
    for (const does of ['cut', 'copy', 'paste']) {
      $(`tab-menu-${does}`).addEventListener('click', () => {
        menu.hidePopover();
        if (this.#asText && !this.#isHighlightedText) this.#editText(does, marked);
        else {
          this.#edit(does);
          this.#focus({ preventScroll: true });
        }
      });
    }
    for (const [does, change] of [['clear', clearBars], ['delete', deleteBars]]) {
      $(`tab-menu-${does}`).addEventListener('click', () => {
        menu.hidePopover();
        const { from } = barsIn(this.#tab, this.#area());
        const tab = change(this.#tab, this.#area());
        this.#at = { column: Math.min(from, tab.columns.length - 1), string: Math.max(0, this.#at.string) };
        this.#anchor = null;
        this.#place = null;
        this.#change(tab);
        this.#focus({ preventScroll: true });
      });
    }
    $('tab-menu-bars').addEventListener('click', () => {
      menu.hidePopover();
      showAt(box);
    });
  }

  /** Whether some of the tab is highlighted in its text, which is then edited like the tab itself. */
  get #isHighlightedText() {
    return this.#asText && this.#raw === null && this.#anchor !== null;
  }

  /** Cuts, copies or pastes in the text, at a range. */
  async #editText(does, range) {
    const text = $('tab-text');
    text.focus({ preventScroll: true });
    if (range) {
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    if (does !== 'paste') {
      document.execCommand(does);
      return;
    }
    const data = new DataTransfer();
    const pasted = await window.guitar.readClipboard();
    data.setData('text/plain', pasted);
    if (text.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))) document.execCommand('insertText', false, pasted.replaceAll('\r', ''));
  }

  /** As many notes to a beat as in the last bar there is, or two. */
  #notesPerBeat(signature) {
    const before = bars(this.#tab).findLast(({ closed }) => closed);
    const each = before && this.#tab.signature ? before.columns.length / parseInt(signature, 10) : 2;
    return [1, 2, 3, 4].includes(each) ? each : 2;
  }

  #edit(does) {
    if (does === 'undo') this.#undo();
    if (does === 'redo') this.#redo();
    if (does === 'copy') this.#copy();
    if (does === 'cut') {
      this.#copy();
      if (this.#anchor) this.#delete();
      else this.#clear();
    }
    if (does === 'paste') this.#paste();
    if (does === 'insertStart') this.#insert(lineAt(this.#tab, this.#at.column).from);
    if (does === 'insertHere') this.#insertHere();
    if (does === 'insertEnd') this.#insert(lineAt(this.#tab, this.#at.column).to + 1, true);
    if (does === 'trimLeft') this.#trim('left');
    if (does === 'trimRight') this.#trim('right');
    if (does === 'insertLine') this.#insertLine();
  }

  #copy() {
    if (this.#at.string < 0) {
      this.#say('Choose a note first');
      return;
    }
    this.#copied = copyArea(this.#tab, this.#area());
    this.#clipboard = this.#shareCopy(this.#copied);
    this.#say(this.#anchor ? 'Copied' : '');
  }

  /** At the cursor, or in place of what is highlighted. */
  /** Puts whole columns on the clipboard as text, for elsewhere. Returns what is there then. */
  async #shareCopy({ whole, columns, starts }) {
    if (whole && columns.some((column) => !column.bar)) {
      const { systems } = writeTab({ ...this.#tab, columns, starts }, '');
      await window.guitar.writeClipboard(systems.map((rows) => rows.join('\n')).join('\n\n'));
    }
    return window.guitar.readClipboard();
  }

  #pasteAnywhere(event) {
    if ($('view-tabs').hidden || document.querySelector('dialog[open]') || $('tab-text').contains(event.target)) return;
    const text = event.clipboardData.getData('text/plain');
    if (!isWriting(text)) return;
    event.preventDefault();
    if (event.target !== $('segments')) document.activeElement?.blur(); // Such as the name of a chord, which that takes
    if (this.#asText) this.#takeText(text);
    else this.#paste();
  }

  async #paste() {
    // A tab copied somewhere else since comes before what was copied here
    const own = await this.#clipboard;
    const text = await window.guitar.readClipboard();
    if (text !== own && isWriting(text)) {
      await this.#takeText(text);
      return;
    }
    if (!this.#copied) {
      this.#say('Nothing has been copied yet');
      return;
    }
    const area = this.#area();
    const base = this.#anchor ? clearArea(this.#tab, area).tab : this.#tab;
    // What was highlighted may have been the end of a line. If so, this still goes there
    const ending = !this.#tab.starts.includes(area.from) && (base.starts.includes(area.from) || area.from === base.columns.length);
    const { tab, last } = paste(base, this.#copied, { column: area.from, string: Math.max(0, area.top), ending });
    const roomy = withRoom(tab, last);
    this.#at = { column: lineAt(roomy, last).to > last ? last + 1 : last, string: Math.max(0, area.top) };
    this.#anchor = null;
    this.#change(roomy);
  }

  #insertHere() {
    this.#insert(this.#area().to + 1, true);
  }

  // ---------- Playing into it ----------

  /** Turns the microphone on. What is played is written from the cursor on. */
  async #listen() {
    this.stop();
    unmute();
    this.#listening = true;
    this.#showListening();
    this.#focus();
    try {
      const ready = await this.#live.start(this.#store.input(), this.#store.current());
      if (!ready || !this.#listening) return;
      this.#meter.start(ready.input);
      $('tab-device').textContent = ready.device.label;
    } catch (error) {
      this.#stopListening();
      this.#say(inputProblem(error));
    }
  }

  #stopListening() {
    if (!this.#listening) return;
    this.#listening = false;
    this.#played = null;
    this.#live.stop();
    this.#meter.stop();
    this.#showListening();
  }

  #showListening() {
    $('tab-listen').setAttribute('aria-pressed', String(this.#listening));
    $('tab-input').hidden = !this.#listening;
  }

  /** Writes all that was played since the cursor was put where it is, each note or chord after the last. It may be another than was first heard. */
  #writePlayed(strums) {
    if (this.#asText || $('view-tabs').hidden) return;
    const ready = tabInstrument(this.#tab);
    const moments = new Fingering(ready).finger(strums);
    const shown = JSON.stringify(moments.map(({ frets }) => frets));
    if (!moments.length || shown === this.#played?.shown) return;
    this.#played ??= { tab: this.#tab, column: this.#at.column, key: `played ${++this.#times}` };
    this.#played.shown = shown;
    let { tab, column } = this.#played;
    for (const { frets } of moments) ({ tab, next: column } = withPlayed(tab, column, frets));
    this.#at = { column: Math.min(column, tab.columns.length - 1), string: Math.max(0, this.#at.string) };
    this.#anchor = null;
    this.#place = null;
    this.#writing = true;
    this.#change(tab, this.#played.key);
    this.#writing = false;
  }

  /** What is played after this goes where the cursor is now. */
  #cutPlayed() {
    if (!this.#listening || this.#writing) return;
    this.#played = null;
    this.#live.cut();
  }

  /** Inserts as many empty columns as are highlighted, or one, and goes to the first. */
  #insert(column, ending = false) {
    const { from, to } = this.#area();
    this.#at = { column, string: this.#at.string };
    this.#anchor = null;
    this.#change(insertColumns(this.#tab, column, to - from + 1, ending));
  }

  /** Takes away the empty space at one end of the line the cursor is on. */
  #trim(side) {
    const { column, string } = this.#at;
    const { from, to } = lineAt(this.#tab, column);
    const tab = trimLine(this.#tab, column, side);
    const gone = this.#tab.columns.length - tab.columns.length;
    if (gone === 0) {
      this.#say('There is no empty space to trim there');
      return;
    }
    this.#at = { column: side === 'left' ? Math.max(from, column - gone) : Math.min(column, to - gone), string };
    this.#anchor = null;
    this.#change(tab);
  }

  /** Inserts an empty line below the one the cursor is on, and goes to it. */
  #insertLine() {
    const column = this.#area().to;
    this.#at = { column: lineAt(this.#tab, column).to + 1, string: this.#at.string };
    this.#anchor = null;
    this.#change(insertLine(this.#tab, column));
  }

  // ---------- Signs ----------

  #setUpSigns() {
    $('tab-signs').append(...SIGNS.map((group) => {
      const buttons = group.map((sign) => {
        const button = Object.assign(document.createElement('button'), {
          title: sign.name, textContent: sign.look ?? sign.mark ?? sign.above ?? sign.bar,
        });
        button.setAttribute('aria-label', sign.name);
        if (sign.bar) button.replaceChildren(drawBar(sign.bar));
        button.addEventListener('click', () => this.#addSign(sign));
        return button;
      });
      return buttonGroup(buttons);
    }));
  }

  /** Adds a sign to every note chosen, or takes it off if they all have it. */
  #addSign(sign) {
    if (sign.bar) {
      this.#addBar(sign);
      return;
    }
    if (sign.mute && !this.#anchor && this.#at.string >= 0) {
      this.#writeFret('x');
      return;
    }
    const { from, to, top, bottom } = this.#area();
    const places = [];
    for (let column = from; column <= to; column++) {
      for (let string = top; string <= bottom; string++) if (this.#cellAt({ column, string })) places.push({ column, string });
    }
    let tab = this.#tab;
    if (sign.above) {
      // These belong to the whole column, whichever string was chosen
      const columns = Array.from({ length: to - from + 1 }, (_, i) => from + i)
        .filter((i) => tab.columns[i].cells?.some((cell) => cell !== null));
      const all = columns.every((i) => tab.columns[i].above.includes(sign.above));
      for (const i of columns) {
        const others = tab.columns[i].above.filter((a) => a !== sign.above && !(isPicking(a) && isStroke(sign.above)));
        tab = withAbove(tab, i, ABOVE.filter((a) => others.includes(a) || (!all && a === sign.above)));
      }
      if (columns.length === 0) {
        this.#say('Choose a note first');
        return;
      }
    } else if (places.length === 0) {
      this.#say('Choose a note first');
      return;
    } else {
      const change = signChange(sign, places.map((place) => this.#cellAt(place)));
      for (const place of places) tab = withCell(tab, place, change);
    }
    this.#change(tab);
  }

  /** Puts a barline at the cursor. If anything is written there, asks which side of it. */
  async #addBar({ bar, name }) {
    const { column } = this.#at;
    let side = 'before';
    if (isWritten(this.#tab, column)) {
      ({ answer: side } = await ask(`Insert ${name}`, { answers: [['before', 'Before'], ['after', 'After'], ['', 'Cancel']] }));
      if (!side) return;
    }
    const { tab, at } = insertBar(this.#tab, column, bar, side === 'after');
    // Goes on to what follows the barline, for which there is always room
    this.#at = { ...this.#at, column: at + 1 };
    this.#anchor = null;
    this.#change(lineAt(tab, at).to === at ? insertColumns(tab, at + 1, 1, true) : tab);
  }

  // ---------- Drawing ----------

  #draw(size = this.#store.look().size) {
    const tab = this.#tab;
    const look = this.#store.look();
    $('tab-tuning').replaceChildren(...this.#store.tuningOptions(this.#store.current()));
    $('tab-tuning').value = tab.tuning;
    $('tab-signature').value = tab.signature;
    $('tab-key').value = tab.key;
    for (const [id, name, can] of [['tab-guess-key', 'Guess the Key', canGuessKey(tab)], ['tab-guess-signature', 'Guess the Signature', canGuessSignature(tab)]]) {
      $(id).disabled = !can;
      $(id).title = can ? name : `${name} (needs more notes)`;
    }
    $('tab-capo').max = this.#store.current().frets;
    this.#showCapo(tab.capo);
    this.#showMoved(tab.moved ?? 0);
    this.#showBook();
    this.#sizes = sizesFor(look.font, look.fontName);
    this.#transport.bpm = tab.bpm;
    this.#transport.signature = tab.signature;

    this.#width = this.#paper ? PAPER + PADDING : $('segments').clientWidth;
    const labels = this.#labels(look.labels);
    const names = this.#namesOver(look);
    const widths = evenWidths(tab.columns.map((column, i) => columnWidth(column, labels[i], this.#sizes)), this.#sizes.column);
    if (names.pictured) spread(tab.columns, widths, (_, i) => (names.at(i) ? TINY.wide + 4 : 0));
    if (look.lyrics) spread(tab.columns, widths, ({ word }) => (word ? widthOf(word, WORDS) + 8 : 0));
    const all = wrap(tab, widths, (this.#width - PADDING) / (size / 100), CLEF + (look.score ? keyWidth(tab) : 0));
    const music = look.score && !this.#asText ? score(tab) : null;
    const beats = look.beats && tab.signature ? beatMarks(tab) : null;
    const sheet = Object.assign(document.createElement('div'), { className: 'sheet' });
    sheet.style.zoom = size / 100;
    for (const name of ['font', 'column']) sheet.style.setProperty(`--${name}`, `${this.#sizes[name]}px`);
    // Barlines take no room of their own, so that beats are as far apart across them, but do at the end of a line
    for (const { to } of all) if (tab.columns[to].bar) widths[to] = barWidth(tab.columns[to].bar);
    this.#staves.clear();
    sheet.style.setProperty('--font-name', `"${look.fontName}"`);
    if (!this.#asText) sheet.append(...this.#drawHead());
    if (!this.#asText) sheet.append(...all.map((line) => this.#drawLine(line, { look, names, labels, widths, music, beats })));
    $('segments').replaceChildren(sheet);
    this.#format = look.format;
    $('view-tabs').classList.toggle('as-text', this.#asText);
    $('tab-text-box').hidden = $('tab-text').hidden = !this.#asText;
    this.#showTools();
    this.#showConverting();
    if (this.#asText) this.#drawText(size);
    else if (!this.#paper) this.#showChosen();
  }

  /**
   * What is written over the columns: at(column), the name of a chord or undefined, and wayAt(column), how to play it, for a small picture. With
   * pictures, strums that have no name are named by their notes, once each time that they change.
   */
  #namesOver({ chords: pictured }) {
    const { columns, capo } = this.#tab;
    if (!pictured) return { pictured: false, at: (i) => columns[i].chord, wayAt: () => null };
    const found = new Map();
    let last = null;
    columns.forEach(({ chord, cells }, i) => {
      const frets = cells?.map((cell) => (typeof cell?.fret === 'number' ? cell.fret : null)) ?? [];
      const pressed = frets.filter((fret) => fret > 0);
      const midis = frets.flatMap((fret, string) => (fret === null ? [] : [pitchOf(this.#tab, newNote(fret), string) - capo]));
      const strummed = midis.length > 2 ? { frets, first: pressed.length ? Math.min(...pressed) : 0 } : null;
      const name = chord ?? (strummed ? nameNotes(midis)?.name : null);
      if (!name || (!chord && name === last)) return;
      last = name;
      found.set(i, { name, way: (chord ? this.#store.shapeOf(name)?.way : null) ?? strummed });
    });
    return { pictured: found.size > 0, at: (i) => found.get(i)?.name, wayAt: (i) => found.get(i)?.way ?? null };
  }

  /** What to write for each cell: { text, name }, with the note's name if it goes after its number. */
  #labels(kind) {
    const nameOf = namesOn(this.#tab);
    return this.#tab.columns.map(({ cells }) => cells?.map((cell, string) => {
      if (!cell) return null;
      const name = kind === 'frets' ? '' : nameOf(cell, string);
      return { text: noteText(cell, kind === 'notes' && name ? name : cell.fret), name: kind === 'both' ? name : '' };
    }));
  }

  #drawLine({ from, to, first, final, whole }, { look, names, labels, widths, music, beats }) {
    const { strings: tabbed, lyrics, pima } = look;
    const box = Object.assign(document.createElement('div'), { className: 'tab-line' });
    Object.assign(box.dataset, { from, to });
    const columns = (pima ? this.#tab : withoutFingers(this.#tab)).columns.slice(from, to + 1);
    // The last barline is always the one that ends a tab, unless it is a repeat
    const closing = final && columns.at(-1).bar && columns.at(-1).bar !== ':|';
    const adding = final && !columns.at(-1).bar;
    const signature = first ? this.#tab.signature : '';
    const signs = look.score ? keyWidth(this.#tab) : 0;
    const lead = CLEF + signs + (this.#tab.signature ? SIGNATURE : 0); // On every line, so that they line up
    const strings = this.#strings;
    // The grid has chords at the top, then how to pick, signs, beats, the strings, stems, and the score
    const row = (string) => string + FIRST_ROW;
    const add = (className, column, across, text = '') => {
      const element = Object.assign(document.createElement('span'), { className, textContent: text });
      element.style.gridColumn = column;
      element.style.gridRow = across;
      box.append(element);
      return element;
    };
    const template = [lead, ...widths.slice(from, to + 1), ...(adding ? [END] : [])];
    box.style.gridTemplateColumns = template.map((width) => `${width}px`).join(' ');
    const has = (test) => columns.some((c) => c.above?.some(test));
    const chords = this.#paper && !columns.some((c, i) => names.at(from + i)) ? 0 : 20; // Room to put one, except on a page
    const words = !lyrics || (this.#paper && !this.#tab.columns.some(({ word }) => word)) ? 0 : 22;
    box.style.gridTemplateRows = `${chords && chords + (names.pictured ? TINY.high : 0)}px ${has(isPicking) ? 24 : 0}px ${has((sign) => !isPicking(sign)) ? 20 : 0}px ${beats ? 16 : 0}px repeat(${strings}, ${tabbed ? 'var(--row)' : '0px'}) auto ${words}px`;
    box.classList.toggle('without-tab', !tabbed);
    box.style.setProperty('--strings', strings);
    box.classList.toggle('ended', final || Boolean(columns.at(-1).bar && columns.at(-1).bar !== HIDDEN));

    for (let string = 0; string < strings && tabbed; string++) {
      add('string-line', 1, row(string));
      if (adding) add('string-line', template.length, row(string));
    }
    if (tabbed) add('clef', 1, `${row(0)} / ${row(strings)}`).append(...['T', 'A', 'B'].map((letter) => (
      Object.assign(document.createElement('b'), { textContent: letter }))));
    if (signature && tabbed) {
      const mark = add('signature', 1, `${row(0)} / ${row(strings)}`);
      mark.style.marginLeft = `${CLEF + signs}px`;
      mark.append(...signature.split('/').map((number) => (
        Object.assign(document.createElement('b'), { textContent: [...number].map(digit).join('') }))));
    }
    if (adding && tabbed) add('bar last', template.length, `${row(0)} / ${row(strings)}`).append(drawBar('|]'));
    columns.forEach((column, i) => {
      const place = i + 2;
      for (let string = 0; string < strings && tabbed; string++) {
        const cell = add('cell', place, row(string));
        Object.assign(cell.dataset, { column: from + i, string });
        const note = column.cells?.[string];
        cell.classList.toggle('on-bar', Boolean(column.bar));
        cell.classList.toggle('at-end', Boolean(column.bar) && i === columns.length - 1);
        const number = Object.assign(document.createElement('span'), { textContent: note ? labels[from + i][string].text : '' });
        if (note) number.append(...drawAfter(note, labels[from + i][string]));
        cell.append(number);
      }
      if (column.bar && !tabbed) return;
      if (column.bar) {
        const bar = add('bar', place, `${row(0)} / ${row(strings)}`);
        bar.classList.toggle('last', i === columns.length - 1);
        bar.append(drawBar(closing && i === columns.length - 1 ? '|]' : column.bar));
        return;
      }
      if (beats?.[from + i].length) {
        add('beat-mark', place, 4).append(...beats[from + i].map(({ beat, at }) => {
          const mark = Object.assign(document.createElement('i'), { className: beat === 1 ? 'first' : '' });
          mark.style.left = `${this.#sizes.column / 2 + at * widths[from + i]}px`;
          return mark;
        }));
      }
      const slot = add('chord', place, 1);
      slot.dataset.column = from + i;
      slot.title = 'Chord';
      slot.append(Object.assign(document.createElement('b'), { textContent: names.at(from + i) ?? '' }));
      const way = names.wayAt(from + i);
      if (way) add('tiny-chord', place, 1).append(svg('svg', { width: TINY.wide, height: TINY.high }, drawTiny(way, 0, 0)));
      if (words) {
        const under = add('word', place, row(strings) + 1, column.word ?? '');
        under.dataset.column = from + i;
        under.title = 'Lyrics';
      }
      const [picking, signs] = [column.above.filter(isPicking), column.above.filter((sign) => !isPicking(sign))];
      if (picking.length) {
        const over = add('picking', place, 2);
        over.dataset.column = from + i;
        over.append(...drawPicking(picking));
      }
      if (signs.length) add('above', place, 3, signs.map((sign) => LOOKS[sign] ?? sign).join(' ')).dataset.column = from + i;
    });

    // Ties and slurs, which may go on to the next line
    for (let string = 0; string < strings && tabbed; string++) {
      const links = this.#linksOn(string).filter((link) => link.from <= to && link.to >= from);
      for (const link of links) {
        const [start, last] = [Math.max(link.from, from), Math.min(link.to, to)];
        const arc = add('arc', `${start - from + 2} / ${last - from + 3}`, row(string));
        arc.style.marginRight = `${last === link.to ? widths[last] - this.#sizes.column / 2 : 0}px`;
        arc.classList.toggle('from-before', start !== link.from);
        arc.classList.toggle('to-after', last !== link.to);
      }
    }

    if (music) {
      const edges = [lead]; // The left side of each column, and the right of the last
      for (const width of widths.slice(from, to + 1)) edges.push(edges.at(-1) + width);
      const total = edges.at(-1) + (adding ? END : 0);
      const bars = columns.flatMap(({ bar }, i) => {
        if (!bar) return [];
        const last = i === columns.length - 1;
        return [{ x: last ? total - (bar === ':|' || closing ? 5.5 : 1) : (edges[i] + edges[i + 1]) / 2, bar: last && closing ? '|]' : bar }];
      });
      if (adding) bars.push({ x: total - 3.5, bar: '|]' });
      else if (!columns.at(-1).bar || columns.at(-1).bar === HIDDEN) bars.push({ x: total - 0.5, bar: '|' });
      const x = (column) => edges[column - from] + (this.#tab.columns[column].bar ? widths[column] : this.#sizes.column) / 2;
      const picture = drawScore(this.#tab, music, { from, to }, {
        x, edge: (column) => edges[column - from], bars, width: total, signature,
      });
      picture.style.gridColumn = '1 / -1';
      picture.style.gridRow = String(row(strings));
      box.append(picture);
      this.#staves.set(picture, { from, to, x, edges: [...edges.slice(0, -1), total] });
      // A bracket on the left holds the two together
      if (tabbed) {
        box.classList.add('together');
        box.style.setProperty('--below', `${depthBelow(picture)}px`);
        add('bracket', 1, `${row(0)} / -2`);
      }
    }

    if (whole && lines(this.#tab).length > 1) {
      const remove = Object.assign(document.createElement('button'), {
        type: 'button', className: 'remove-line', textContent: '×', title: 'Remove Tab',
      });
      Object.assign(remove.dataset, whole);
      box.append(remove);
    }
    return box;
  }

  /** The ties and slurs on a string, as { from, to } columns. */
  #linksOn(string) {
    const links = [];
    let open = null;
    this.#tab.columns.forEach(({ cells }, column) => {
      const cell = cells?.[string];
      if (!cell) return;
      if (open !== null) links.push({ from: open, to: column });
      open = cell.marks.includes('_') ? column : null;
    });
    if (open !== null) links.push({ from: open, to: open + 1 }); // To nothing yet
    return links;
  }

  /** Without the strings, the cursor is always on the score: on the note that is there, or in the middle. */
  #ontoScore() {
    if (this.#place !== null || this.#anchor || this.#store.look().strings || this.#asText) return;
    const { column, string } = this.#at;
    const { cells = [] } = this.#tab.columns[column];
    const at = cells[string] ? string : cells.findIndex(Boolean);
    this.#place = at < 0 ? MIDDLE[clefOf(this.#tab).clef] : placeOf(this.#tab, pitchOf(this.#tab, cells[at], at)).place;
    this.#at = { column, string: at };
  }

  #showChosen() {
    if (this.#asText) {
      this.#showTextChosen();
      return;
    }
    this.#ontoScore();
    const { from, to, top, bottom } = this.#area();
    const { column, string } = this.#at;
    for (const old of $('segments').querySelectorAll('.cursor')) old.classList.remove('cursor');
    for (const old of $('segments').querySelectorAll('.highlight, .score-cursor')) old.remove();
    if (this.#place !== null) {
      const [picture, { x }] = [...this.#staves].find(([, staff]) => column >= staff.from && column <= staff.to);
      drawPlace(this.#tab, picture, this.#place, x(column), true);
      if (!this.#transport.playing) picture.scrollIntoView({ block: 'nearest' });
      return;
    }
    const cell = $('segments').querySelector(`.cell[data-column="${column}"][data-string="${string}"]`);
    if (!this.#transport.playing) cell?.scrollIntoView({ block: 'nearest' });
    if (!this.#anchor) {
      cell.classList.add('cursor');
      return;
    }
    // A border around what is highlighted, on each line it is on
    for (const line of $('segments').querySelectorAll('.tab-line')) {
      const [first, last] = [Number(line.dataset.from), Number(line.dataset.to)];
      if (first > to || last < from) continue;
      const box = Object.assign(document.createElement('div'), { className: 'highlight' });
      box.style.gridColumn = `${Math.max(first, from) - first + 2} / ${Math.min(last, to) - first + 3}`;
      // Whole columns are chosen on the score as well
      box.style.gridRow = `${top + FIRST_ROW} / ${bottom - top + 1 === this.#strings ? -2 : bottom + FIRST_ROW + 1}`;
      line.append(box);
    }
  }
}

/** Whether text says how it is tuned, as one from elsewhere does. What is shown of a tab does not, as that is over it. */
const saysHow = (text) => /\b(?:tuning|capo)\b/i.test(text);
const readPart = (part) => (typeof part === 'string' ? part : readText(part));

/** What is written in the text of a tab, without the scores in it. */
function readText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.data;
  if (node.nodeName === 'BR') return '\n';
  if (node.classList?.contains('text-score')) return '';
  return [...node.childNodes].map(readText).join('');
}

/** The tab with nothing in one column. */
const withEmpty = (tab, column) => clearArea(tab, { from: column, to: column, top: 0, bottom: Infinity }).tab;

/** The instrument and tuning of a tab, as its text names them. */

const isStroke = (sign) => sign === 'n' || sign === 'V';
const isPicking = (sign) => isStroke(sign) || FINGERS.includes(sign);

/** Fingers as letters, and strokes as they are in music. */
const drawPicking = (signs) => signs.map((sign) => Object.assign(document.createElement('b'), {
  textContent: STROKES[sign] ?? sign, className: isStroke(sign) ? 'stroke' : 'finger',
}));

/** The change a sign makes to each of these notes: on, or off if they all have it. */
function signChange({ mark, wrap, mute }, notes) {
  if (mute) return (note) => ({ ...note, fret: 'x' });
  if (wrap) {
    const all = notes.every((note) => note.wrap === wrap);
    return (note) => ({ ...note, wrap: all ? '' : wrap });
  }
  const all = notes.every((note) => note.marks.includes(mark));
  return (note) => {
    // A note leads to the next in one way only
    const others = note.marks.filter((m) => m !== mark && !(LINKS.includes(m) && LINKS.includes(mark)));
    return { ...note, marks: MARKS.filter((m) => others.includes(m) || (!all && m === mark)) };
  };
}

function noteText({ wrap }, text) {
  if (wrap === '(') return `(${text})`;
  if (wrap === '<') return `<${text}>`;
  return String(text);
}

/**
 * Breaks tabs into lines that fit a width, after a barline if there is one that leaves no more than half of the line empty. Each
 * is { from, to } columns, with first and final for the first and last of all, and
 * whole, the { from, to } of the tab, on the first line of each.
 */
function wrap(tab, widths, available, clef) {
  const all = [];
  for (const whole of lines(tab)) {
    let from = whole.from;
    let bar = null; // The last barline on the line so far
    let upToBar = 0; // How far across that is
    let used = 0;
    const lead = clef + (tab.signature ? SIGNATURE : 0);
    const push = (to) => {
      all.push({ from, to, first: all.length === 0, final: false, whole: from === whole.from ? whole : null });
      from = to + 1;
      bar = null;
      used = 0;
    };
    for (let i = whole.from; i <= whole.to; i++) {
      // Barlines stay with what they close, for which there is always room kept
      if (!tab.columns[i].bar && i > from && lead + used + widths[i] + SLACK > available) {
        push(bar !== null && bar < i && (lead + upToBar) * 2 > available ? bar : i - 1);
        for (let k = from; k < i; k++) used += widths[k];
      }
      used += widths[i];
      if (tab.columns[i].bar) {
        bar = i;
        upToBar = used;
      }
    }
    push(whole.to);
  }
  all.at(-1).final = true;
  return all;
}

/** The letters after a number. A tie or slur is an arc instead. */
const letters = ({ marks }) => marks.filter((m) => m !== '_').map((m) => LOOKS[m] ?? m).join('');

/** What follows a number: the note's name, if it is shown, and any marks. */
function drawAfter(note, { name }) {
  const marks = letters(note);
  if (!name && !marks) return [];
  const after = document.createElement('i');
  if (name) after.append(Object.assign(document.createElement('small'), { textContent: name }));
  after.append(marks);
  return [after];
}

const barWidth = (bar) => (bar === '|' || bar === HIDDEN ? 12 : 18);

/** Makes every column as wide as the widest, so that beats are evenly apart, except for a few very wide ones. */
function evenWidths(widths, usual) {
  const even = Math.max(usual, ...widths.filter((width) => width <= usual * 1.4));
  return widths.map((width) => (width === 0 ? 0 : Math.max(even, width)));
}

function columnWidth({ bar, cells, above }, labels, { column, digit, mark, name }) {
  if (bar) return 0;
  // The number is in the middle of an ordinary column, and the rest follows it
  const needs = cells.map((note, string) => (note
    ? (labels[string].text.length * digit - column) / 2 + letters(note).length * mark + labels[string].name.length * name + 4 : 0));
  const signs = above.filter((sign) => !isPicking(sign)).map((sign) => LOOKS[sign] ?? sign).join(' ').length * 8 - column;
  return Math.ceil(column + Math.max(0, signs, ...needs));
}

/** A barline of any kind, made of thin and thick lines and dots. */
function drawBar(bar) {
  const box = Object.assign(document.createElement('span'), { className: 'barline' });
  const parts = { '|': ['thin'], '||': ['thin', 'thin'], '|:': ['thick', 'thin', 'dots'], ':|': ['dots', 'thin', 'thick'], '|]': ['thin', 'thick'], [HIDDEN]: [] }[bar];
  box.append(...parts.map((className) => Object.assign(document.createElement('b'), { className })));
  return box;
}

