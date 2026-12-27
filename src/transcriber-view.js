// The live transcriber: listens to an instrument, writes what it hears as a tab, and plays
// it back. It has its own page, and also opens over the tab editor, to write into a tab there.

import { ask } from './ask.js';
import { nameNotes } from './chords.js';
import { inputProblem, resolveDevice } from './devices.js';
import { Fingering } from './fingering.js';
import { Fretboard } from './fretboard.js';
import { spelled } from './key.js';
import { LevelMeter } from './level-meter.js';
import { RATE } from './note-model.js';
import { say } from './notice.js';
import { PlayerWindow } from './player-window.js';
import { Recorder } from './recorder.js';
import { makeStepper } from './stepper.js';
import { SIGNATURES, fromText, pitchOf, readHead, toText } from './tab.js';
import { drawTabLines, markPlace, placeIn } from './tab-picture.js';
import { tabSteps } from './tab-steps.js';
import { fillList, makeFold, setUpIcons } from './toolbar.js';
import { guessSpeed, momentsOf, withFret, withSpace, written } from './transcript.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

const LONGEST = 600; // Seconds of recording
const LEAD_IN = 0.2; // Seconds of the recording kept before the first note
const RECORD = 'M12 4A8 8 0 1 1 11.99 4Z';
const STOP = 'M5 5H19V19H5Z';
const PADDING = 48; // Beside the tab, at both sides together
const READY = 'Press Record and play';
const EMPTY_BARS = 2; // To begin with
/** Something to work on, with nothing in it. name is what it is saved as in the book, if it is, and kept its text there. */
const nothing = (signature, bpm) => ({ moments: [], done: [], undone: [], sound: null, signature, bpm, ready: null, name: null, kept: null, at: null });

export class TranscriberView {
  #player;
  #store;
  #recorder = new Recorder();
  #meter = new LevelMeter($('transcriber-level'));
  #fretboard = new Fretboard($('transcriber-board'));
  #transport;
  #showCapo;
  #window;
  #hear = $('transcriber-hear'); // Goes to another window with the player
  #worker = null;
  #take; // What is being worked on. See nothing()
  #own = null; // That of the page, while another is worked on for a tab
  #insert = null; // Puts it into a tab, while it is open for that
  #state = 'still'; // Or 'starting', 'recording' or 'finishing'
  #blocks = []; // Of the recording that is being made
  #source = null; // What plays the recording, while it does
  #frame = 0;
  #shown = null; // From written()
  #lines = [];
  #marks = [];
  #typing = false; // Whether the next digit belongs to the number at the cursor
  #naming = null; // While a name is being taken

  /**
   * store has current(), the instrument in use from setUp(); choose({ instrument, tuning, capo })
   * to change it; tuningOptions(instrument); instruments; sound(); look(), which is { skin, reversed,
   * leftHanded, score, labels }; input(), the device to listen to; options(), which is { timed, signature,
   * text, name }; setOptions(changes); metronome, for the player; library, the tabs in the book; and
   * openTab(name), to go to one in the tab editor.
   */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
    this.#take = nothing(store.options().signature, 100);
    this.#transport = new Transport($('transcriber-transport'), 'take', player, {
      steps: (backwards) => tabSteps(this.#shown.tab, null, backwards),
      start: () => 0,
      metronome: store.metronome,
      wait: store.wait,
      sound: () => store.sound(),
      onStep: (column) => {
        if (!this.#take.ready) return;
        if (column === null) this.#showCursor();
        else {
          this.#stopSound();
          this.#follow(this.#shown.columns.findLastIndex((other) => other <= column), column);
        }
      },
      onBpm: () => {}, // It is only played at another speed
      onRange: () => {},
      onProblem: (message) => this.#say(message),
    });
    $('take-bpm').closest('.stepper').before(this.#hear);
    this.#window = new PlayerWindow($('transcriber-transport'), { onSpace: () => this.pressSpace(), onClose: () => this.stop() });
    $('transcriber-player').addEventListener('click', () => this.#window.open());
    this.#hear.addEventListener('click', () => (this.#source ? this.stop() : this.#playSound()));

    $('transcriber-instrument').append(...store.instruments.map(({ id, name }) => new Option(name, id)));
    const choose = (changes) => {
      this.stop();
      store.choose(changes);
      this.refresh();
    };
    for (const what of ['instrument', 'tuning']) {
      const select = $(`transcriber-${what}`);
      select.addEventListener('change', () => choose({ [what]: select.value }));
    }
    this.#showCapo = makeStepper('transcriber-capo', (capo) => choose({ capo }));
    makeFold('transcriber-tools', 'Toolbar', {
      row: $('transcriber-bar').firstElementChild,
      shown: () => store.shown('transcriber'), choose: (shown) => store.show('transcriber', shown), apply: (shown) => { $('transcriber-bar').firstElementChild.hidden = !shown; },
    });
    $('transcriber-signature').append(new Option('None', ''), ...SIGNATURES.map((signature) => new Option(signature)));
    $('transcriber-signature').addEventListener('change', () => {
      this.#take.signature = $('transcriber-signature').value;
      store.setOptions({ signature: this.#take.signature });
      this.#relay();
    });
    $('transcriber-timing').addEventListener('change', () => {
      store.setOptions({ timed: $('transcriber-timing').value === 'timed' });
      this.#relay();
    });
    const bpm = $('transcriber-bpm');
    bpm.addEventListener('focus', () => bpm.select());
    bpm.addEventListener('change', () => {
      this.#take.bpm = Math.max(Number(bpm.min), Math.min(Number(bpm.max), Math.round(bpm.valueAsNumber || this.#take.bpm)));
      this.#relay();
    });
    $('transcriber-record').addEventListener('click', () => this.#pressRecord());
    $('transcriber-insert').addEventListener('click', () => {
      this.stop();
      const insert = this.#insert;
      const { tab } = this.#shown;
      $('transcriber-box').close();
      insert(tab);
    });
    $('transcriber-close').addEventListener('click', () => this.#leaveBox());
    $('transcriber-box').addEventListener('cancel', (event) => {
      event.preventDefault();
      this.#leaveBox();
    });
    $('transcriber-box').addEventListener('close', () => this.#boxClosed());
    this.#setUpBook();
    $('transcriber-sheet').addEventListener('pointerdown', (event) => {
      const line = this.#lines.find(({ box }) => box.contains(event.target));
      if (line && this.#state === 'still') this.#choose(placeIn(line, this.#shown.tab, event));
    });
    $('transcriber-sheet').addEventListener('keydown', (event) => this.#key(event));
    // The space bar works here too while it is open over the tab editor
    $('transcriber-box').addEventListener('keydown', (event) => {
      if (event.code !== 'Space' || event.target.matches('select')) return;
      event.preventDefault();
      if (!event.repeat) this.pressSpace();
    });
    $('transcriber-box').addEventListener('keyup', (event) => { if (event.code === 'Space') event.preventDefault(); });
    let width = 0;
    new ResizeObserver(() => {
      const now = $('transcriber-sheet').clientWidth;
      if (now > 0 && now !== width && this.#take.ready) this.#draw();
      width = now;
    }).observe($('transcriber-sheet'));
  }

  // ---------- Opening ----------

  open() {
    if (!this.#take.ready) this.#takeUp(this.#store.options()); // What was there last time
    this.#findKept();
    this.#arrange();
  }

  close() {
    this.stop();
    this.#window.close();
  }

  /** Opens it over the page to write into a tab, { signature, bpm }. insert(tab) is called with what to put in. */
  openFor({ signature, bpm }, insert) {
    this.#insert = insert;
    this.#own = this.#take;
    this.#take = nothing(signature, bpm);
    $('transcriber-box').append($('transcriber'));
    $('transcriber-box').showModal();
    this.#arrange();
    $('transcriber-record').focus();
  }

  async #leaveBox() {
    this.stop();
    if (this.#take.moments.length) {
      const { answer } = await ask('Close without inserting this into the tab?', { answers: [['yes', 'Close'], ['', 'Cancel']] });
      if (!answer) return;
    }
    $('transcriber-box').close();
  }

  #boxClosed() {
    this.close();
    this.#state = 'still'; // Nothing more is wanted of a recording that is still being listened to
    this.#insert = null;
    this.#take = this.#own;
    this.#own = null;
    $('view-transcriber').append($('transcriber'));
  }

  #arrange() {
    const boxed = Boolean(this.#insert);
    // In a tab, these are those of the tab
    for (const what of ['instrument', 'tuning', 'capo', 'signature']) $(`transcriber-${what}`).closest('.setup > *').hidden = boxed;
    $('transcriber-book').hidden = $('transcriber-name').hidden = boxed;
    $('transcriber-insert').hidden = $('transcriber-close').hidden = $('transcriber-title').hidden = !boxed;
    this.#say(this.#take.moments.length ? '' : null);
    this.#showName();
    this.refresh();
  }

  /** Draws the tab again, as large as it is to be now. */
  redraw() {
    this.#draw();
  }

  /** Shows everything again, as the instrument or the settings may have changed. */
  refresh() {
    const ready = this.#store.current();
    const { ready: before } = this.#take;
    $('transcriber-instrument').value = ready.id;
    $('transcriber-tuning').replaceChildren(...this.#store.tuningOptions(ready));
    $('transcriber-tuning').value = ready.tuning;
    $('transcriber-capo').max = ready.frets;
    this.#showCapo(ready.capo);
    this.#showDevice();
    if (before && before.key !== ready.key && this.#take.moments.length) {
      if (this.#state === 'recording') this.#halt();
      // The same notes, where they are now
      const { moments } = this.#take;
      const byTime = new Map(moments.map((moment) => [moment.time, moment]));
      this.#take.moments = new Fingering(ready).finger(moments).map((moment) => ({ ...moment, space: byTime.get(moment.time).space }));
      this.#take.done = [];
      this.#take.undone = [];
      this.#take.at = null;
    }
    this.#take.ready = ready;
    this.#player.prepare(this.#store.sound()).catch(() => {}); // Reported if it still fails when played
    const { skin, reversed, leftHanded } = this.#store.look();
    this.#fretboard.show(ready, skin, { reversed, flipped: leftHanded });
    this.#draw();
  }

  /** Whether it is open over the tab editor. */
  get boxed() {
    return Boolean(this.#insert);
  }

  /** Names the input: the device in use, or the one that would be. */
  async #showDevice(device = null) {
    const { label } = device ?? await resolveDevice('audioinput', this.#store.input());
    $('transcriber-device').textContent = label;
  }

  // ---------- The book ----------

  #setUpBook() {
    const inBook = (action) => () => this.#inBook(action);
    setUpIcons('transcriber', 'Transcription', {
      list: 'transcriber-list',
      onOpen: () => this.#listSaved(),
      todo: { new: inBook(() => this.#startNew()), save: inBook(() => this.#save()), clear: inBook(() => this.#clear()), remove: inBook(() => this.#delete()) },
    });
    const name = $('transcriber-name');
    name.addEventListener('input', () => this.#showControls());
    name.addEventListener('change', () => this.#takeName());
    name.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault(); // Or the same press would answer a question that comes of it
      if (event.key === 'Escape') this.#showName();
      else if (this.#take.name === null) {
        if (!$('transcriber-save').disabled) this.#inBook(() => this.#save());
        return;
      }
      $('transcriber-sheet').focus(); // Which takes the name, if it is another
    });
  }

  /** Does something with the book, and says so if it fails. A name being typed is taken first. */
  async #inBook(action) {
    try {
      if (this.#naming && !await this.#naming) return;
      this.stop();
      await action();
    } catch (error) {
      say(`That could not be done: ${error.message}`);
    }
  }

  get #saved() {
    return this.#store.library.tabs.filter(({ transcribed }) => transcribed);
  }

  #listSaved() {
    fillList('transcriber-list', this.#saved.map(({ name, text }) => ({
      name, about: readHead(text), disabled: name === this.#take.name, open: () => this.#inBook(() => this.#open(name, text)),
    })));
  }

  /** What it would be saved as, or null if there is nothing in it. */
  get #text() {
    return this.#take.moments.length ? toText(this.#shown.tab) : null;
  }

  /** Whether anything would be lost by going on to another. */
  get #changed() {
    return this.#take.moments.length > 0 && this.#text !== this.#take.kept;
  }

  /** Asks whether to save, if there is anything to. Returns whether to go on. */
  async #mayLeave() {
    if (!this.#changed) return true;
    const { name } = this.#take;
    const { answer, name: given } = await ask(`Save Transcription${name === null ? '' : ` ${name}`}?`, {
      answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']], name: name === null ? $('transcriber-name').value : null,
    });
    if (answer !== 'save') return answer === 'no';
    if (name === null) $('transcriber-name').value = given;
    return this.#save();
  }

  async #startNew() {
    if (await this.#mayLeave()) this.#start();
  }

  #start() {
    this.#take = nothing(this.#take.signature, 100);
    this.#arrange();
  }

  async #clear() {
    this.#change([]);
    this.#say(null);
  }

  /** Deletes it from the book, or only what is here if it was never saved. */
  async #delete() {
    const { name } = this.#take;
    const { answer } = await ask(`Delete ${name === null ? 'This Transcription' : `Transcription ${name}`}?`, { answers: [['yes', 'Delete'], ['', 'Cancel']] });
    if (answer !== 'yes') return;
    if (name !== null) await this.#store.library.remove(name);
    this.#start();
  }

  async #open(name, text) {
    const tab = fromText(text);
    if (toText(written(momentsOf(tab), tab, true).tab) !== toText(tab)) {
      const { answer } = await ask(`${name} has been changed in the Tab Editor. Open it there?`, { answers: [['yes', 'Open'], ['', 'Cancel']] });
      if (answer === 'yes') this.#store.openTab(name);
      return;
    }
    if (!await this.#mayLeave()) return;
    this.#takeUp({ text, name });
    this.#arrange();
  }

  /** Takes up a tab that was written here, with what it is saved as, if it is. */
  #takeUp({ text, name }) {
    this.#take = nothing(this.#take.signature, 100);
    if (!text) return;
    let tab;
    try {
      tab = fromText(text);
    } catch {
      return; // Damaged
    }
    const { instrument, tuning, capo, signature, bpm } = tab;
    this.#store.choose({ instrument, tuning, capo });
    this.#store.setOptions({ timed: true }); // Its pauses are as they were kept
    const kept = name === null ? null : this.#store.library.find(name)?.text ?? null;
    Object.assign(this.#take, { moments: momentsOf(tab), signature, bpm, name: kept === null ? null : name, kept, ready: this.#store.current() });
  }

  /** Finds what it is saved as, if it still is. It may have been changed or deleted in the tab editor. */
  #findKept() {
    const { name, kept } = this.#take;
    const found = name === null ? null : this.#store.library.find(name);
    if (found && found.text === kept) return;
    this.#take.name = this.#take.kept = null;
  }

  #showName() {
    $('transcriber-name').value = this.#take.name ?? '';
  }

  /** Renames it to what was typed, if it has been saved. Until then, that is only what it will be saved as. */
  #takeName() {
    // Asking a question takes the focus from the name, which leads back here
    this.#naming ??= this.#rename($('transcriber-name').value.trim()).finally(() => { this.#naming = null; });
    return this.#naming;
  }

  async #rename(to) {
    const { name } = this.#take;
    if (name === null || to === name) return true;
    if (!to || !await this.#mayReplace(to)) {
      this.#showName();
      return !to;
    }
    try {
      await this.#store.library.rename(name, to);
      this.#take.name = to;
    } catch (error) {
      say(`That could not be done: ${error.message}`);
    }
    this.#showName();
    this.#keep();
    return this.#take.name === to;
  }

  /** Whether a name is free, or may be taken from the tab that has it. */
  async #mayReplace(name) {
    const other = this.#store.library.find(name);
    if (!other || other.name.toLowerCase() === this.#take.name?.toLowerCase()) return true;
    const { answer } = await ask(`Replace Tab ${other.name}?`, { answers: [['yes', 'Replace'], ['', 'Cancel']] });
    return answer === 'yes';
  }

  /** Returns whether it was saved. */
  async #save() {
    const name = this.#take.name ?? $('transcriber-name').value.trim();
    if (!name) {
      $('transcriber-name').focus();
      say('Type a name for the transcription, then press Enter');
      return false;
    }
    if (this.#take.name === null && !await this.#mayReplace(name)) return false;
    const text = this.#text;
    await this.#store.library.save(name, text, true);
    Object.assign(this.#take, { name, kept: text });
    this.#showName();
    this.#showControls();
    this.#keep();
    say('Saved');
    return true;
  }

  /** Remembers what is being worked on, for the next time. */
  #keep() {
    if (this.#insert) return;
    const { text, name } = this.#store.options();
    const now = { text: this.#text ?? '', name: this.#take.name };
    if (now.text !== text || now.name !== name) this.#store.setOptions(now);
  }

  // ---------- Recording ----------

  async #pressRecord() {
    if (this.#state === 'recording') {
      this.#halt();
      return;
    }
    if (this.#state === 'starting' || this.#state === 'finishing') return;
    this.stop();
    if (this.#changed) {
      const { answer } = await ask('Record over what is here?', { answers: [['yes', 'Record'], ['', 'Cancel']] });
      if (!answer) return;
    }
    this.#state = 'starting';
    this.#showControls();
    const take = this.#take;
    this.#blocks = [];
    this.#usual = take.bpm;
    this.#worker ??= new Worker(new URL('note-worker.js', import.meta.url), { type: 'module' });
    this.#worker.onmessage = ({ data }) => this.#heard(data);
    this.#worker.onerror = () => this.#fail('The listener could not be started');
    const { strings, capo, frets } = take.ready;
    const midis = strings.map(({ midi }) => midi);
    const start = { low: Math.min(...midis) + capo, high: Math.max(...midis) + frets, strings: strings.length };
    const fingering = new Fingering(take.ready);
    this.#finger = (strums) => fingering.finger(strums).map((moment) => ({ ...moment, space: 0 }));
    let ready;
    try {
      ready = await this.#recorder.start(this.#store.input(), RATE, {
        onSound: (block) => {
          this.#blocks.push(block);
          this.#worker.postMessage({ sound: block });
          if (this.#blocks.length * block.length > LONGEST * RATE) this.#halt();
        },
        onLost: () => {
          this.#halt();
          this.#say('The input device was disconnected');
        },
      });
    } catch (error) {
      this.#fail(inputProblem(error));
      return;
    }
    if (!ready || this.#state !== 'starting') return;
    this.#worker.postMessage({ start });
    Object.assign(take, { moments: [], done: [], undone: [], sound: null, at: null });
    this.#meter.start(ready.input);
    this.#state = 'recording';
    this.#say('Listening. Play something');
    this.#showDevice(ready.device);
    this.#draw();
  }

  #usual = 100; // The speed to expect
  #finger = null; // Finds how to play what is heard in this recording

  #heard({ strums, done, problem }) {
    if (problem) {
      this.#fail(`The listener could not be started: ${problem}`);
      return;
    }
    if (this.#state !== 'recording' && this.#state !== 'finishing') return;
    const take = this.#take;
    take.moments = this.#finger(strums);
    take.bpm = guessSpeed(take.moments, { ...take, bpm: this.#usual });
    if (done) {
      this.#state = 'still';
      take.at = take.moments.length ? { column: 0, string: 0 } : null;
      this.#say(take.moments.length ? '' : 'No notes were heard. Is the right input chosen in the settings, and loud enough?');
    }
    this.#draw();
    if (done && take.moments.length) this.#choose(this.#placeOf(0));
    else this.#showLast();
  }

  /** Ends the recording. What is left of it is still listened to. */
  #halt() {
    if (this.#state !== 'recording') return;
    this.#recorder.stop();
    this.#meter.stop();
    this.#state = 'finishing';
    this.#take.sound = this.#join(this.#blocks);
    this.#blocks = [];
    this.#worker.postMessage({ stop: true });
    this.#say('Finishing…');
    this.#showControls();
  }

  #fail(message) {
    this.#recorder.stop();
    this.#meter.stop();
    this.#worker?.terminate();
    this.#worker = null;
    this.#state = 'still';
    this.#draw();
    this.#say(message);
  }

  /** The recording as an AudioBuffer, at a good loudness. */
  #join(blocks) {
    const length = blocks.reduce((sum, block) => sum + block.length, 0);
    if (!length) return null;
    const buffer = new AudioBuffer({ length, sampleRate: RATE, numberOfChannels: 1 });
    const samples = buffer.getChannelData(0);
    let at = 0;
    let peak = 0.001;
    for (const block of blocks) {
      for (const value of block) {
        samples[at++] = value;
        peak = Math.max(peak, Math.abs(value));
      }
    }
    const gain = Math.min(30, 0.7 / peak);
    for (let i = 0; i < length; i++) samples[i] *= gain;
    return buffer;
  }

  // ---------- Playing ----------

  /** Plays or pauses, or stops recording. */
  pressSpace() {
    if (this.#state === 'recording') this.#halt();
    else if (this.#source) this.stop();
    else if (this.#state === 'still') this.#transport.toggle();
  }

  /** Plays the recording itself, and shows what is played as it goes. */
  #playSound() {
    this.stop();
    const { context, output } = this.#player;
    const { sound, moments } = this.#take;
    const start = Math.min(sound.duration, Math.max(0, (moments[0]?.time ?? 0) - LEAD_IN));
    const source = new AudioBufferSourceNode(context, { buffer: sound, loop: this.#transport.looping, loopStart: start, loopEnd: sound.duration });
    source.connect(output);
    source.addEventListener('ended', () => { if (this.#source === source) this.stop(); });
    this.#source = source;
    this.#showControls();
    const began = context.currentTime + 0.05;
    source.start(began, start);
    let shown = null;
    const show = () => {
      source.loop = this.#transport.looping;
      const passed = context.currentTime - (context.outputLatency || 0) - began;
      const time = start + (Math.max(0, passed) % (sound.duration - start));
      const now = this.#take.moments.findLastIndex((moment) => moment.time <= time + 0.02);
      if (now !== shown) {
        shown = now;
        this.#follow(now, this.#shown.columns[now]);
      }
      this.#frame = requestAnimationFrame(show);
    };
    show();
  }

  #stopSound() {
    if (!this.#source) return;
    const source = this.#source;
    this.#source = null;
    cancelAnimationFrame(this.#frame);
    source.stop();
    this.#showControls();
  }

  /** Stops playing and recording. */
  stop() {
    if (this.#state === 'recording') {
      this.#halt();
    } else if (this.#state === 'starting') {
      this.#recorder.stop();
      this.#state = 'still';
      this.#showControls();
    }
    this.#stopSound();
    this.#transport.stop();
  }

  /** Shows which moment is heard, and the column that is played. */
  #follow(moment, column) {
    this.#clearMarks();
    if (column === undefined) return;
    const line = this.#lines.find(({ from, to }) => column >= from && column <= to);
    if (!line) return;
    this.#marks.push(markPlace(line, column));
    line.box.scrollIntoView({ block: 'nearest' });
    this.#showFrets(moment);
  }

  // ---------- Editing ----------

  #change(moments) {
    const take = this.#take;
    if (moments === take.moments) return;
    this.stop();
    take.done.push({ moments: take.moments, at: take.at });
    take.undone = [];
    take.moments = moments;
    this.#draw();
  }

  #undo() {
    this.#swap(this.#take.done, this.#take.undone);
  }

  #redo() {
    this.#swap(this.#take.undone, this.#take.done);
  }

  #swap(from, to) {
    const take = this.#take;
    if (!from.length || this.#state !== 'still') return;
    this.stop();
    to.push({ moments: take.moments, at: take.at });
    Object.assign(take, from.pop());
    this.#typing = false;
    this.#draw();
  }

  /** The moment that the cursor is on, or -1. */
  get #chosen() {
    return this.#take.at ? this.#shown.columns.indexOf(this.#take.at.column) : -1;
  }

  /** Where a moment is: its column, and its lowest string that is played. */
  #placeOf(moment) {
    return { column: this.#shown.columns[moment], string: this.#take.moments[moment].frets.findLastIndex((fret) => fret !== null) };
  }

  #choose(at) {
    this.stop();
    this.#take.at = at;
    this.#typing = false;
    this.#showCursor();
    this.#showControls();
  }

  /** Changes a fret where the cursor is, and names the chord again. */
  #setFret(string, fret) {
    const { at, moments } = this.#take;
    this.#change(this.#named(withFret(moments, this.#shown, at.column, string, fret), moments));
  }

  #named(moments, before) {
    const { ready } = this.#take;
    return moments.map((moment) => (before.includes(moment) ? moment : { ...moment, midis: midisOf(moment, ready), chord: chordOf(moment, ready) }));
  }

  #remove() {
    if (this.#chosen < 0 || this.#take.moments[this.#chosen].frets[this.#take.at.string] === null) return;
    this.#setFret(this.#take.at.string, null);
  }

  /** Moves what is at the cursor, and all after it, a column earlier or later. */
  #move(by) {
    const chosen = this.#chosen;
    if (chosen < 0) return;
    const { moments, at } = this.#take;
    const { columns, step } = this.#shown;
    const before = chosen ? columns[chosen - 1] : -1;
    if (by < 0 && columns[chosen] - 1 <= before) return;
    this.#take.at = null;
    this.#change(withSpace(moments, chosen, by * step));
    this.#choose({ column: this.#shown.columns[chosen], string: at.string });
  }

  /** Plays the note at the cursor on the string above or below, where it sounds the same. */
  #toString(by) {
    const chosen = this.#chosen;
    if (chosen < 0) return;
    const { moments, at: { column, string }, ready } = this.#take;
    const { frets } = moments[chosen];
    const to = string + by;
    if (frets[string] === null || ready.strings[to] === undefined || frets[to] !== null) return;
    const fret = frets[string] + ready.strings[string].midi - ready.strings[to].midi;
    if (fret < 0 || fret > ready.frets - ready.capo) return;
    this.#change(moments.with(chosen, { ...moments[chosen], frets: frets.with(string, null).with(to, fret) }));
    this.#choose({ column, string: to });
  }

  #key(event) {
    const { key, shiftKey, ctrlKey, altKey } = event;
    if (altKey || this.#state !== 'still') return;
    const { at, ready } = this.#take;
    const take = (action) => {
      event.preventDefault();
      action();
    };
    if (ctrlKey) {
      if (key === 'z') take(() => this.#undo());
      else if (key === 'y' || key === 'Z') take(() => this.#redo());
      return;
    }
    if (!at) return;
    const { columns } = this.#shown.tab;
    const beside = (by) => {
      let column = at.column + by;
      while (columns[column]?.bar) column += by;
      return columns[column] ? { ...at, column } : at;
    };
    const along = { ArrowLeft: -1, ArrowRight: 1 }[key];
    const across = { ArrowUp: -1, ArrowDown: 1 }[key];
    if (along) take(() => (shiftKey ? this.#move(along) : this.#choose(beside(along))));
    else if (across && shiftKey) take(() => this.#toString(across));
    else if (across) take(() => this.#choose({ ...at, string: Math.max(0, Math.min(ready.strings.length - 1, at.string + across)) }));
    else if (key === 'Delete' || key === 'Backspace') take(() => this.#remove());
    else if (/^\d$/.test(key)) {
      take(() => {
        const last = ready.frets - ready.capo;
        const before = this.#typing ? columns[at.column].cells[at.string]?.fret : null;
        const both = Number(`${before ?? ''}${key}`);
        this.#setFret(at.string, both <= last ? both : Number(key));
        this.#typing = true;
      });
    }
  }

  // ---------- Display ----------

  #say(message) {
    $('transcriber-message').textContent = message ?? READY;
  }

  /** Writes it out again after a change to how, with the cursor on the same thing. */
  #relay() {
    const chosen = this.#chosen;
    this.stop();
    this.#draw();
    if (chosen >= 0) this.#choose({ ...this.#take.at, column: this.#shown.columns[chosen] });
  }

  #draw() {
    const { moments, ready, signature, bpm, at } = this.#take;
    const going = !moments.length || this.#state !== 'still'; // So that there is always somewhere to write
    const { score, labels } = this.#store.look();
    const { timed } = this.#store.options();
    this.#shown = written(moments, { instrument: ready.id, tuning: ready.tuning, capo: ready.capo, frets: ready.frets, key: '', signature, bpm }, timed, going ? EMPTY_BARS : 1);
    const { tab } = this.#shown;
    this.#lines = drawTabLines(tab, {
      width: Math.max(320, $('transcriber-sheet').clientWidth - PADDING) / this.#store.zoom(), scored: score,
      labelOf: (cell, string) => (labels === 'notes' ? spelled(pitchOf(tab, cell, string), '', ready.flats) : cell.fret),
    });
    $('transcriber-sheet').replaceChildren(...this.#lines.map(({ box }) => box));
    this.#marks = [];
    // It may be shorter now
    if (at && !tab.columns[at.column]?.cells) this.#take.at = moments.length ? this.#placeOf(moments.length - 1) : null;
    if (moments.length && $('transcriber-message').textContent === READY) this.#say('');
    this.#transport.signature = signature;
    this.#transport.bpm = bpm;
    this.#showControls();
    this.#showCursor();
    if (this.#state === 'still') this.#keep();
  }

  /** While recording, shows what was heard last. */
  #showLast() {
    this.#lines.at(-1)?.box.scrollIntoView({ block: 'nearest' });
    this.#showFrets(this.#take.moments.length - 1);
  }

  #clearMarks() {
    for (const mark of this.#marks) mark.remove();
    this.#marks = [];
  }

  #showCursor() {
    this.#clearMarks();
    const { at } = this.#take;
    if (this.#state !== 'still' || this.#source || this.#transport.playing) return;
    if (!at) {
      this.#fretboard.mark([]);
      return;
    }
    const line = this.#lines.find(({ from, to }) => at.column >= from && at.column <= to);
    if (!line) return;
    this.#marks.push(markPlace(line, at.column, at.string));
    line.box.scrollIntoView({ block: 'nearest' });
    this.#showFrets(this.#chosen);
  }

  #showFrets(moment) {
    const { moments, ready } = this.#take;
    this.#fretboard.mark((moments[moment]?.frets ?? []).flatMap((fret, string) => (fret === null ? [] : [{ string, fret: fret + ready.capo }])));
  }

  #showControls() {
    const { moments, sound, signature, bpm, name } = this.#take;
    const [recording, still] = [this.#state === 'recording', this.#state === 'still'];
    const some = moments.length > 0 && still;
    const record = $('transcriber-record');
    record.disabled = !recording && !still;
    record.querySelector('path').setAttribute('d', recording ? STOP : RECORD);
    record.querySelector('span').textContent = recording ? 'Stop' : 'Record';
    $('transcriber-player').disabled = !still;
    this.#hear.textContent = this.#source ? 'Stop My Recording' : 'Play My Recording';
    this.#hear.disabled = !sound || !still;
    $('transcriber-timing').value = this.#store.options().timed ? 'timed' : 'steps';
    $('transcriber-signature').value = signature;
    $('transcriber-bpm').value = bpm;
    $('transcriber-insert').disabled = !some;
    $('transcriber-open').disabled = !still || !this.#saved.some((tab) => tab.name !== name);
    $('transcriber-new').disabled = !still || (!moments.length && name === null);
    $('transcriber-save').disabled = !some || !this.#changed;
    $('transcriber-clear').disabled = !some;
    $('transcriber-remove').disabled = !still || (!moments.length && name === null);
    for (const id of ['instrument', 'tuning', 'capo', 'signature', 'timing', 'bpm', 'name']) $(`transcriber-${id}`).disabled = !still;
    const { capo, frets } = this.#take.ready ?? this.#store.current();
    $('transcriber-capo-down').disabled = !still || capo === 0;
    $('transcriber-capo-up').disabled = !still || capo === frets;
  }
}

const midisOf = ({ frets }, { strings, capo }) => frets.flatMap((fret, string) => (fret === null ? [] : [strings[string].midi + capo + fret])).sort((a, b) => a - b);

/** The name of the chord that a moment is, called by its shape, or ''. */
function chordOf(moment, ready) {
  const midis = midisOf(moment, { ...ready, capo: 0 });
  return midis.length >= 3 ? nameNotes(midis)?.name ?? '' : '';
}
