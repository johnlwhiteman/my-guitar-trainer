// The song book: a list of songs, and the one chosen with its chords, tab, score and words. It can be played in
// other versions, keys and places on the neck, a part of it over and over, and changed and saved as the user's own.
// Songs can be added too: see my-songs.js.

import { LAST_POSITION, VERSIONS, arrange, chordsOf, chosenWay, firstKey, inKey, keyAt, keysOf, rangeOf, shapeKey, tiedNotes, waysOf } from './arrange.js';
import { ask } from './ask.js';
import { drawShape } from './chord-shape.js';
import { ChordSound, playButton } from './chord-sound.js';
import { firstShape, neckOf } from './chord-ways.js';
import { findChords, movedName } from './chords.js';
import { findKey, keyLabel } from './key.js';
import { makeSong, mineAt, mineRange, movedTab, takeName, takeOf, versionsOf, withBar, withSettings, withTake } from './my-songs.js';
import { say } from './notice.js';
import { SONG_NAME, cleanName } from './own.js';
import { showPreview } from './print-preview.js';
import { askSong } from './song-details.js';
import { GENRE_NAMES } from './song-genres.js';
import { SONGS, findSong, plain, searchSongs } from './songs.js';
import { makeStepper } from './stepper.js';
import { findStyle } from './styles.js';
import { strummedSteps } from './strumming.js';
import { drawTextLines } from './tab-as-text.js';
import { fromText, lastFret, newNote, tabInstrument, toText, withoutFingers } from './tab.js';
import { drawTabHead } from './tab-head.js';
import { drawTabLines, markPlace } from './tab-picture.js';
import { tabSteps } from './tab-steps.js';
import { columnBeats, placeInBar } from './tab-time.js';
import { buttonGroup, fillList, fillPicks, labelItems, makeTicks, picture, setUpIcons, setUpMenu, setUpName } from './toolbar.js';
import { refretted, transposed } from './transpose.js';
import { Transport } from './transport.js';

const $ = (id) => document.getElementById(id);

const PADDING = 24; // Beside the tab, at both sides together
const PAPER = 690; // The width of a page inside its margins
const PRINT = 'M7 9V3H17V9M7 17H4V9H20V17H17M7 14H17V21H7Z';
const SHOWS = { beats: 'Beats', chords: 'Chords', info: 'Info', lyrics: 'Lyrics', pima: 'PIMA', score: 'Score', tab: 'Tabs', text: 'Text' }; // In the menu of the song
const MOST_NAMES = 6; // Of chords in a list
const PLACES = [['usual', 0], ['usual', 5], ['usual', 7], ['usual', 9], ['barre', 0], ['small', 0]]; // Shapes and positions to choose from
const CLOSE = { '(': ')', '<': '>' };
const [PUBLIC, MINE] = ['public', 'mine']; // Which songs to list
const NARROW = 22; // Columns of the hard version, of which there are many
const DOUBLE_MS = 800; // Between the two clicks that play a song
const LINGER = 350; // Milliseconds that a chord stays after it is no longer pointed at, to get to it
const FASTER = 5; // Beats a minute, for each press

export class SongView {
  #player;
  #store;
  #transport;
  #strums;
  #followed = null; // The line that was played last
  #level = null; // Where lines are while they play, from the top of the sheet, if it stays the same
  #song; // One of SONGS, or one that was added
  #saved = null; // The one of the user's own that it is, if it is
  #chordSound;
  #leaving = 0; // The timer that hides the chord
  #choice; // { version, position, transpose, tuning, capo, style, shapes }. See arrange()
  #showCapo;
  #showTranspose;
  #tab;
  #kept; // What it was when it was opened or saved, to tell whether it has changed
  #edited = false; // Whether any note has been changed by hand
  #done = []; // Tabs to go back to, and forward to
  #undone = [];
  #lines = [];
  #mark = null; // Where it is being played
  #marks = []; // The cursor, and what is highlighted
  #at = null; // Where the cursor is: { column, string }
  #typing = false; // Whether the next digit belongs to the number there
  #part = null; // The columns highlighted: { from, to }
  #clicked = { name: null, time: 0 }; // The song in the list that was clicked last
  #press = null; // The column where the pointer went down
  #loopedBefore = false; // As it was before anything was highlighted

  /**
   * store has instrument(genre, tuning, capo), the guitar that songs are for, from setUp(); sound(genre, tuning); tuningOptions(ready); look(), which is
   * { leftHanded, labels, skin, reversed, fontName }; soundOf(tab, genre), for one that was added; tabs(), as { name, text }, that a song can be made of; own, an Own; showing(), which is { version, beats, info, lyrics, score, tab, text, hearChords, chords, scoreFirst, scroll }, and
   * choose(changes) for it; metronome and
   * wait, for the player; and zoom(), how large to draw, 1 being as usual.
   */
  constructor(player, store) {
    this.#player = player;
    this.#store = store;
    this.#chordSound = new ChordSound(player, () => this.#sound, say);
    const items = (names, id) => Object.entries(names).map(([part, name]) => ({ id: `${id}-${part}`, name, on: () => store.showing()[part], act: () => this.#toggle(part) }));
    this.#transport = new Transport($('song-transport'), 'song', player, {
      steps: (backwards) => this.#steps(backwards),
      start: (backwards) => (backwards ? 0 : this.#start), // It may begin within a bar
      metronome: store.metronome,
      wait: store.wait,
      sound: () => this.#sound,
      onStep: (column) => {
        if (column !== null) this.#chordSound.forget();
        this.#follow(column);
      },
      onBpm: (bpm) => this.#setSpeed(bpm),
      onRange: () => this.#showInfo(),
      onProblem: say,
    }, { row: true });
    this.#strums = makeTicks(items({ hearChords: 'Strum the Chords' }, 'song'));
    const strums = Object.assign(document.createElement('div'), { className: 'rise' });
    strums.append(...this.#strums.elements);
    $('song-options').append(strums);

    const inTurn = (action) => async () => {
      try {
        await action();
      } catch (error) {
        say(`That could not be done: ${error.message}`);
      }
    };
    setUpIcons('song', 'Song', { list: 'song-saved', onOpen: () => this.#listSaved(), todo: { new: inTurn(() => this.#add()), save: inTurn(() => this.#save()), edit: inTurn(() => this.#editDetails()), remove: inTurn(() => this.#remove()) } });
    const print = Object.assign(document.createElement('button'), { id: 'song-print', title: 'Print or Export' });
    print.setAttribute('aria-label', print.title);
    print.append(picture(PRINT));
    print.addEventListener('click', () => this.#print());
    $('song-files').append(buttonGroup([print]));
    setUpName('song-name', {
      typed: () => this.#showBook(),
      take: inTurn(() => this.#rename()),
      restore: () => this.#showName(),
      enter: inTurn(async () => { if (!this.#saved && !this.#song.mine && this.#typedName && this.#typedName !== this.#song.name) await this.#save(); }),
    });

    $('song-take').addEventListener('change', () => this.#rewrite({ take: Number($('song-take').value) }));
    $('song-position').append(new Option('Open', 0), ...Array.from({ length: LAST_POSITION }, (_, i) => new Option(`Fret ${i + 1}`, i + 1)));
    $('song-tuning').addEventListener('change', () => this.#rewrite({ tuning: $('song-tuning').value, shapes: {} })); // Those are for the old one
    $('song-position').addEventListener('change', () => this.#rewrite({ position: Number($('song-position').value) }));
    $('song-key').addEventListener('change', () => this.#transposeTo(this.#nearest($('song-key').value)));
    $('song-style').addEventListener('change', () => {
      const [style, position] = $('song-style').value.split(' ');
      this.#rewrite({ style, position: Number(position), shapes: {} });
    });
    this.#showCapo = makeStepper('song-capo', (capo) => this.#rewrite({ capo, shapes: {} }));
    this.#showTranspose = makeStepper('song-transpose', (transpose) => this.#transposeTo(transpose));
    $('song-lines').addEventListener('pointerover', ({ target }) => {
      if (target.matches('.chord-place')) this.#showCard(target);
      else this.#leaveCard();
    });
    $('song-lines').addEventListener('pointerleave', () => this.#leaveCard());
    $('song-lines').addEventListener('click', ({ target }) => this.#showWays(target));
    $('song-card').addEventListener('pointerenter', () => clearTimeout(this.#leaving));
    $('song-card').addEventListener('pointerleave', () => this.#leaveCard());
    setUpMenu('song-menu', $('view-songs'), items(SHOWS, 'song-show'), [{
      items: [{
        id: 'song-show-scroll', name: 'Scroll', on: () => store.showing().scroll, act: () => {
          store.choose({ scroll: !store.showing().scroll });
          this.#level = null;
          this.#makeRoom();
        },
      }],
    }, {
      title: 'On the Strings',
      items: labelItems('song-labels', () => store.showing().labels, (labels) => {
        store.choose({ labels });
        this.#draw();
      }),
    }]);

    $('song-kind').append(new Option('All Songs', ''), new Option('Public Domain', PUBLIC), new Option('My Songs', MINE));
    $('song-kind').addEventListener('change', () => this.#listSongs());
    $('song-genre').addEventListener('change', () => this.#listSongs());
    $('song-search').addEventListener('input', () => this.#listSongs());
    $('song-search').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { // Goes to the first, which only plays if it is clicked there
        const first = $('song-list').querySelector('button');
        if (first?.ariaPressed === 'false') first.click();
      }
      else if (event.key === 'Escape' && $('song-search').value) {
        $('song-search').value = '';
        this.#listSongs();
      } else return;
      event.preventDefault();
    });

    const lines = $('song-lines');
    lines.addEventListener('pointerdown', (event) => this.#pointerDown(event));
    lines.addEventListener('pointermove', (event) => this.#pointerMove(event));
    lines.addEventListener('pointerup', () => { this.#press = null; });
    lines.addEventListener('pointercancel', () => { this.#press = null; });
    window.addEventListener('keydown', (event) => { if (!$('view-songs').hidden) this.#pressKey(event); });
    let width = 0;
    new ResizeObserver(() => {
      const now = $('song-sheet').clientWidth;
      if (now > 0 && now !== width) this.#draw();
      width = now;
    }).observe($('song-sheet'));
    this.#take(SONGS[0]);
  }

  open() {
    this.#player.prepare(this.#sound).catch(() => {}); // Reported if it still fails when played
    this.#draw();
    $('song-sheet').focus();
  }

  /** Draws it again, as large as it is to be now. It plays on. */
  redraw() {
    this.#draw();
    this.#transport.refresh();
  }

  close() {
    this.#transport.stop();
    this.#chordSound.stop();
    this.#showCard(null);
  }

  /** Plays or pauses. */
  pressSpace() {
    this.#transport.toggle();
  }

  // ---------- Songs ----------

  /** Takes up a song, or one of the user's own that was made from it. version is the one to show, if it has that. */
  #take(song, saved = null, { version, take = 0 } = {}) {
    this.#transport.stop();
    this.#song = song;
    this.#saved = saved;
    if (saved) {
      const { version, position, transpose, tuning = 'standard', capo = 0, style, shapes, key, text } = saved;
      this.#choice = { version, position, transpose: transpose ?? 0, tuning, capo, style: findStyle(style).id, shapes };
      const tab = fromText(text); // Which may bring its tuning with it
      if (transpose === undefined) this.#choice.transpose = this.#nearest(key);
      this.#tab = this.#read(tab);
    } else {
      const has = versionsOf(song);
      const last = this.#store.showing().version;
      // One without any tabs yet is in the version that it was begun in
      const id = (song.mine && version) || (has.find((one) => one.id === (version ?? last)) ?? has[0])?.id || song.added.version;
      const { tuning = 'standard', capo = 0 } = song.mine ? takeOf(song, { version: id, take }).tab : {}; // One that was added starts as it was written
      this.#choice = { version: id, ...(song.mine ? { take: song.mine[id][take] ? take : 0 } : {}), position: 0, transpose: 0, tuning, capo, style: 'usual', shapes: {} };
      this.#tab = this.#arranged;
    }
    this.#edited = saved !== null && this.#notes(this.#tab) !== this.#notes(this.#arranged);
    this.#kept = this.#now;
    this.#transport.signature = this.#tab.signature;
    this.#transport.bpm = this.#tab.bpm;
    $('song-versions').replaceChildren(...VERSIONS.map(({ id, name }) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name, value: id });
      button.classList.toggle('empty', !versionsOf(song).some((one) => one.id === id)); // Which can be written
      button.addEventListener('click', () => { if (id !== this.#choice.version) this.#rewrite({ version: id }); });
      return button;
    }));
    // A version of one that was added can have several tabs
    const takes = song.mine?.[this.#choice.version] ?? [];
    $('song-take').hidden = takes.length < 2;
    $('song-take').replaceChildren(...takes.map((one, i) => new Option(takeName(one, i), i)));
    $('song-take').value = this.#choice.take ?? '';
    // One that was added is where it was written, and may have no key
    for (const id of ['song-position', 'song-style']) $(id).closest('label').hidden = Boolean(song.mine);
    $('song-key').closest('label').hidden = !this.#key;
    if (this.#key) $('song-key').replaceChildren(...keysOf({ key: this.#key }).map(({ id }) => new Option(keyLabel(id), id)));
    this.#highlight(null);
    this.#showName();
    this.#listSongs();
    this.#fresh();
    $('song-sheet').scrollTop = 0;
  }

  get #arranged() {
    return this.#song.mine ? mineAt(this.#song, this.#choice) : arrange(this.#song, this.#choice, this.#ready);
  }

  /** The guitar, in the tuning and with the capo chosen. */
  get #ready() {
    return this.#song.mine ? tabInstrument(this.#tab) : this.#store.instrument(this.#song.genre, this.#choice.tuning, this.#choice.capo);
  }

  get #sound() {
    return this.#song.mine ? this.#store.soundOf(this.#tab, this.#song.genre) : this.#store.sound(this.#song.genre, this.#choice.tuning);
  }

  #notes = (tab) => toText({ ...tab, bpm: 100 });

  /** Puts the words back into a tab that was saved. */
  #read(saved) {
    const tab = { ...saved, frets: this.#ready.frets };
    const like = this.#arranged.columns;
    const { capo } = this.#choice;
    // Chords used to be called by their shapes with a capo
    const isSame = (name, now) => Boolean(capo && name && now && inKey(movedName(name, capo), this.#key) === now);
    if (tab.columns.length !== like.length) return tab;
    return {
      ...tab,
      columns: tab.columns.map((column, i) => (column.bar ? column : {
        ...column, ...(isSame(column.chord, like[i].chord) ? { chord: like[i].chord } : {}), word: like[i].word, ...(like[i].way && (like[i].chord === column.chord || isSame(column.chord, like[i].chord)) ? { way: like[i].way } : {}), cells: column.cells.map((cell, string) => cell && { ...cell, level: like[i].cells?.[string]?.level ?? 1 }),
      })),
    };
  }

  /** All that would be saved, as text. */
  get #now() {
    return JSON.stringify([this.#choice, toText(this.#tab)]);
  }

  /** Whether notes that were changed can be left, asking if there are any. */
  async #mayLeave() {
    if (!this.#edited || this.#now === this.#kept) return true;
    const { answer } = await ask(`Save Song ${this.#nameToSave}?`, { answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']] });
    return answer === 'save' ? this.#save() : answer === 'no';
  }

  /** Goes to a song. If it is there already, it is played, or stopped if it is playing. again is whether it is the second click of two, which always plays it. */
  async #choose(song, saved = null, again = false) {
    if (document.querySelector('dialog[open]')) return; // The first click has asked something
    const isHere = saved ? saved.name === this.#saved?.name : !this.#saved && song.id === this.#song.id;
    if (!isHere) {
      if (await this.#mayLeave()) this.#take(song, saved);
    } else if (!this.#transport.playing) this.#transport.toggle();
    else if (!again) this.#transport.stop();
  }

  #listSongs() {
    const added = this.#added;
    const genres = this.#genres;
    const chosen = $('song-genre').value;
    $('song-genre').replaceChildren(new Option('All', ''), ...genres.map((name) => new Option(name)));
    $('song-genre').value = genres.includes(chosen) ? chosen : '';
    const [typed, kind] = [$('song-search').value.trim(), $('song-kind').value];
    const fits = (...texts) => plain(texts.join(' ')).includes(plain(typed));
    const mine = [
      ...added.filter(({ name, by, genre }) => fits(name, by, genre)).map((song) => ({ name: song.name, genre: song.genre, on: song.id === this.#song.id, act: (again) => this.#choose(song, null, again) })),
      ...this.#own.map((saved) => ({ saved, song: findSong(saved.song) })).filter(({ saved, song }) => fits(saved.name, song.name, song.genre))
        .map(({ saved, song }) => ({ name: saved.name, genre: song.genre, on: saved.name === this.#saved?.name, act: (again) => this.#choose(song, saved, again) })),
    ];
    const known = (typed ? searchSongs(typed) : SONGS).map((song) => ({ name: song.name, genre: song.genre, on: !this.#saved && song === this.#song, act: (again) => this.#choose(song, null, again) }));
    const listed = [[MINE, 'My Songs', mine], [PUBLIC, 'Public Domain', known]].filter(([id]) => !kind || kind === id).flatMap(([, title, songs]) => {
      const inside = genres.filter((genre) => !$('song-genre').value || genre === $('song-genre').value).flatMap((genre) => {
        const here = songs.filter((song) => song.genre === genre);
        return here.length ? [{ tag: 'h4', text: genre }, ...here.map(({ name, on, act }) => ({ tag: 'button', text: name, on, act: (event) => act(this.#isSecond(event, name)) }))] : [];
      });
      return inside.length ? [{ tag: 'h3', text: title }, ...inside] : [];
    });
    fillPicks($('song-list'), listed.length ? listed : [{ tag: 'p', text: kind === MINE && !mine.length && !typed ? 'You have not added any songs yet' : 'No song like that' }]);
    this.#showBook();
  }

  /** Whether a click on a song is the second of two. It is even if the hand moved a little or was slow, which the browser would not allow. */
  #isSecond({ detail, timeStamp }, name) {
    const { name: before, time } = this.#clicked;
    const again = detail > 0 && before === name && timeStamp - time < DOUBLE_MS;
    this.#clicked = again || !detail ? { name: null, time: 0 } : { name, time: timeStamp };
    return again;
  }

  /** The songs that the user has added. */
  get #added() {
    return this.#store.own.added.map(makeSong);
  }

  get #genres() {
    return [...new Set([...GENRE_NAMES, ...this.#store.own.added.map(({ genre }) => genre)])].sort((a, b) => a.localeCompare(b));
  }

  /** The user's own, of songs that there are. */
  get #own() {
    return this.#store.own.songs.filter(({ song }) => findSong(song)).map((saved) => (
      // There used to be other versions. The notes are as they were saved, whichever it is
      VERSIONS.some(({ id }) => id === saved.version) ? saved : { ...saved, version: 'hard', transpose: undefined }));
  }

  #listSaved() {
    fillList('song-saved', [...this.#added.map((song) => ({
      name: song.name, about: versionsOf(song).map(({ name }) => name).join(', ') || 'No Tabs Yet', disabled: song.id === this.#song.id, open: () => this.#choose(song),
    })), ...this.#own.map((saved) => ({
      name: saved.name, about: VERSIONS.find(({ id }) => id === saved.version).name, disabled: saved.name === this.#saved?.name,
      open: () => this.#choose(findSong(saved.song), saved),
    }))]);
  }

  get #typedName() {
    return cleanName($('song-name').value, SONG_NAME);
  }

  /** What to save it as: the name typed, or one that leaves the song in the book as it is. */
  get #nameToSave() {
    const typed = this.#typedName;
    if (this.#saved || this.#song.mine) return typed || (this.#saved ?? this.#song).name;
    if (typed && typed !== this.#song.name) return typed;
    for (let n = 1; ; n++) {
      const name = `My ${this.#song.name}${n > 1 ? ` ${n}` : ''}`;
      if (!this.#store.own.hasSong(name)) return name;
    }
  }

  #showName() {
    $('song-name').value = this.#saved?.name ?? this.#song.name;
    this.#showBook();
  }

  /** Who wrote it and how it is set up, or nothing if that is not to be seen. */
  #drawInfo() {
    if (!this.#store.showing().info) return [];
    const { by, genre } = this.#song;
    const head = drawTabHead(this.#tab, {
      range: this.#transport?.pace, moved: this.#choice.transpose, before: [...(by ? [by] : []), `Genre: ${genre}`],
    });
    return [head];
  }

  #showInfo() {
    $('song-info').replaceChildren(...this.#drawInfo());
  }

  #showBook() {
    $('song-open').disabled = !this.#own.some(({ name }) => name !== this.#saved?.name) && !this.#store.own.added.some(({ name }) => name !== this.#song.added?.name);
    $('song-edit').disabled = !this.#song.mine;
    $('song-save').disabled = this.#now === this.#kept && this.#typedName === (this.#saved?.name ?? this.#song.name);
    $('song-remove').disabled = !this.#saved && !this.#song.mine;
  }

  async #mayReplace(name) {
    const { own } = this.#store;
    const now = (this.#saved ?? this.#song.added)?.name.toLowerCase();
    if (name.toLowerCase() === now || !(this.#song.mine ? own.hasAdded(name) : own.hasSong(name))) return true;
    const { answer } = await ask(`Replace Song ${name}?`, { answers: [['replace', 'Replace'], ['', 'Cancel']] });
    return answer === 'replace';
  }

  /** Asks for a song to add. */
  async #add() {
    if (!await this.#mayLeave()) return;
    const added = await askSong({ added: null, tunings: this.#store.tuningOptions(this.#store.instrument('Other')), version: this.#store.showing().version });
    if (!added) return;
    const { own } = this.#store;
    if (own.hasAdded(added.name)) {
      const { answer } = await ask(`Replace Song ${added.name}?`, { answers: [['replace', 'Replace'], ['', 'Cancel']] });
      if (!answer) return;
    }
    await own.saveAdded(added);
    this.#take(makeSong(added), null, { version: added.version });
    this.#at = { column: 0, string: 0 }; // Ready to be written in
    this.#showMarks();
    $('song-sheet').focus();
    say('Saved');
  }

  /** Changes what is known about one that was added, and which versions it has. */
  async #editDetails() {
    if (!await this.#mayLeave()) return;
    const { added } = this.#song;
    const { key, signature, tuning, instrument } = takeOf(this.#song, this.#choice).tab;
    const { version } = this.#choice;
    const changed = await askSong({
      added: { ...added, key, signature, tuning }, genres: this.#genres, tabs: this.#store.tabs(), version, tunings: this.#store.tuningOptions(tabInstrument(this.#tab)), tuned: instrument === 'guitar',
    });
    if (!changed || !await this.#mayReplace(changed.name)) return;
    const { changes, ...details } = changed;
    const { added: made, failed } = withSettings({ ...added, ...details }, changes);
    await this.#keep(made);
    if (failed) say(failed === 1 ? 'A tab cannot be played in that tuning, and stays as it was' : `${failed} tabs cannot be played in that tuning, and stay as they were`);
  }

  /** Saves the song that was added and is shown now, as it has been changed. */
  async #keep(added) {
    await this.#store.own.saveAdded(added, this.#song.name);
    const { version, take } = this.#choice;
    this.#take(makeSong(added), null, { version, take });
    say('Saved');
  }

  /** Returns whether it was saved. */
  async #save() {
    const name = this.#nameToSave;
    if (!await this.#mayReplace(name)) return false;
    if (this.#song.mine) {
      await this.#keep({ ...withTake(this.#song, this.#choice, this.#tab), name });
      return true;
    }
    const saved = { name, song: this.#song.id, ...this.#choice, key: this.#key, text: toText(this.#tab) };
    await this.#store.own.saveSong(saved, this.#saved?.name);
    this.#saved = saved;
    this.#kept = this.#now;
    this.#showName();
    this.#listSongs();
    say('Saved');
    return true;
  }

  /** Renames one of the user's own to what was typed. For others, that is only what it will be saved as. */
  async #rename() {
    const name = this.#typedName;
    const { mine } = this.#song;
    if ((!this.#saved && !mine) || name === (this.#saved ?? this.#song).name) return;
    if (!name || !await this.#mayReplace(name)) {
      this.#showName();
      return;
    }
    if (mine) {
      const { added } = this.#song;
      await this.#store.own.saveAdded({ ...added, name }, added.name);
      this.#song = { ...this.#song, id: `mine:${name}`, name, added: { ...added, name } };
      this.#showName();
      this.#listSongs();
      return;
    }
    const saved = { ...this.#saved, name };
    await this.#store.own.saveSong(saved, this.#saved.name);
    this.#saved = saved;
    this.#showName();
    this.#listSongs();
  }

  async #remove() {
    const { name } = this.#saved ?? this.#song;
    const { answer } = await ask(`Delete Song ${name}?`, { answers: [['delete', 'Delete'], ['', 'Cancel']] });
    if (answer !== 'delete') return;
    if (this.#song.mine) await this.#store.own.removeAdded(name);
    else await this.#store.own.removeSong(name);
    this.#take(this.#song.mine ? SONGS[0] : this.#song);
  }

  // ---------- Versions, keys and places ----------

  /** Writes the song out again in another version, or somewhere else on the neck. */
  async #rewrite(changes) {
    if (this.#song.mine && !changes.version && !('take' in changes)) {
      await this.#playWith(changes);
      return;
    }
    if (this.#song.mine) { // Each version is a tab by itself
      if (await this.#mayLeave()) this.#take(this.#song, null, { version: this.#choice.version, ...changes });
      else this.#showChoice();
      if (this.#choice.version === changes.version) this.#store.choose({ version: changes.version });
      return;
    }
    if (this.#edited) {
      const { answer } = await ask('Write the song out again, without the notes that you changed?', { answers: [['yes', 'Continue'], ['', 'Cancel']] });
      if (!answer) {
        this.#showChoice();
        return;
      }
    }
    const key = this.#key;
    this.#choice = { ...this.#choice, ...changes };
    // Each version starts in a key that it lies well in. Another that has been chosen stays
    if (changes.version && this.#choice.transpose) this.#choice.transpose = this.#nearest(key);
    const { min, max } = this.#range;
    this.#choice.transpose = Math.max(min, Math.min(max, this.#choice.transpose));
    if (changes.version && !this.#saved) this.#store.choose({ version: changes.version });
    this.#edited = false;
    this.#renew(this.#written);
  }

  /** Writes one that was added for another tuning or capo. */
  async #playWith(changes) {
    const choice = { ...this.#choice, ...changes };
    const tab = this.#edited ? refretted(this.#tab, choice) : mineAt(this.#song, choice);
    if (!tab) {
      say('It cannot be played like that');
      this.#showChoice();
      return;
    }
    this.#choice = choice;
    this.#renew({ ...tab, bpm: this.#tab.bpm });
  }

  /** The song as it is chosen now, at the speed that it was. */
  get #written() {
    return { ...this.#arranged, bpm: this.#tab.bpm };
  }

  get #key() {
    return this.#song.mine ? this.#arranged.key : keyAt(this.#song, this.#choice);
  }

  get #range() {
    return this.#song.mine ? mineRange(this.#song, this.#choice) : rangeOf(this.#song, this.#choice, this.#ready);
  }

  /** How far to transpose to get to a key, up or down, whichever is nearer and can be played. */
  #nearest(key) {
    const start = findKey(this.#song.mine ? takeOf(this.#song, this.#choice).tab.key : firstKey(this.#song, this.#choice.version));
    const up = (findKey(key).tonic - start.tonic + 12) % 12;
    const nearest = up > 6 ? up - 12 : up;
    const { min, max } = this.#range;
    return nearest < min ? nearest + 12 : nearest > max ? nearest - 12 : nearest;
  }

  #transposeTo(transpose) {
    const semitones = transpose - this.#choice.transpose;
    // What has been changed by hand is moved as it is
    const moved = this.#edited ? (this.#song.mine ? movedTab : transposed)(this.#tab, semitones) : null;
    if (this.#edited && !moved) {
      say(semitones > 0 ? 'It cannot go any higher on this guitar' : 'It cannot go any lower on this guitar');
      this.#showChoice();
      return;
    }
    // Shapes that were chosen move along the neck, where they can
    const shapes = this.#movedShapes(semitones, this.#song.mine ? mineAt(this.#song, { ...this.#choice, transpose })?.key : keyAt(this.#song, { ...this.#choice, transpose }));
    this.#choice = { ...this.#choice, transpose, shapes };
    const written = this.#written;
    if (!moved || this.#song.mine) this.#renew(moved ?? written);
    else {
      this.#renew({
        ...moved, key: written.key,
        columns: moved.columns.map((column, i) => (column.chord ? { ...column, chord: inKey(column.chord, written.key), way: written.columns[i]?.way } : column)),
      });
    }
  }

  #movedShapes(semitones, key) {
    return Object.fromEntries(Object.entries(this.#choice.shapes).flatMap(([name, shape]) => {
      const to = key ? inKey(movedName(name, semitones), key) : movedName(name, semitones);
      const frets = shape.split(' ').map((fret) => (fret === 'x' ? 'x' : Number(fret) + semitones)).join(' ');
      return this.#waysOf(to).some((way) => shapeKey(way) === frets) ? [[to, frets]] : [];
    }));
  }

  /** Goes over to another tab of the same song. If it is playing, it plays on. */
  #renew(tab) {
    const before = this.#tab;
    this.#tab = tab;
    if (this.#part) this.#part = this.#samePart(before, tab);
    this.#fresh();
    this.#transport.refresh();
  }

  /** The columns that are played when those highlighted were in another tab. */
  #samePart(before, after) {
    const times = (tab) => {
      let time = 0;
      return columnBeats(tab).map((beats) => {
        time += beats;
        return { start: time - beats, end: time };
      });
    };
    const [was, now] = [times(before), times(after)];
    const [start, end] = [was[this.#part.from].start, was[this.#part.to].end];
    const inside = now.flatMap((time, i) => (time.end > time.start && time.end > start + 1e-6 && time.start < end - 1e-6 ? [i] : []));
    return { from: inside[0], to: inside.at(-1) };
  }

  /** Shows a tab that nothing has been done in yet. */
  #fresh() {
    this.#done = [];
    this.#undone = [];
    this.#at = null;
    this.#showChoice();
    this.#draw();
  }

  #setSpeed(bpm) {
    this.#tab = { ...this.#tab, bpm };
    this.#showInfo();
    this.#showBook();
  }

  /** Lists the shapes to choose from, with what the chords are called there with the capo as it is. */
  #listStyles() {
    const { style, position } = this.#choice;
    const isListed = PLACES.some(([id, place]) => id === style && place === position);
    const names = chordsOf(this.#tab);
    const chords = `${names.slice(0, MOST_NAMES).join(' ')}${names.length > MOST_NAMES ? ' …' : ''}`;
    $('song-style').replaceChildren(...[...(isListed ? [] : [[style, position]]), ...PLACES].map(([id, place]) => {
      const where = [id === 'usual' && place ? '' : findStyle(id).name, place ? `Fret ${place}` : ''].filter(Boolean).join(', ');
      return new Option(`${where}: ${chords}`, `${id} ${place}`);
    }));
    $('song-style').value = `${style} ${position}`;
  }

  #showChoice() {
    const { version, position, transpose, tuning, capo } = this.#choice;
    if (this.#song.mine) $('song-take').value = this.#choice.take;
    for (const button of $('song-versions').children) button.setAttribute('aria-pressed', String(button.value === version));
    $('song-tuning').replaceChildren(...this.#store.tuningOptions(this.#ready));
    $('song-tuning').value = tuning;
    $('song-position').value = position;
    this.#showCapo(capo);
    if (!this.#song.mine) this.#listStyles();
    $('song-key').value = this.#key;
    const { min, max } = this.#range;
    Object.assign($('song-transpose'), { min, max });
    this.#showTranspose(transpose);
  }

  // ---------- Playing ----------

  #steps(backwards) {
    if (backwards) return tabSteps(this.#tab, this.#part, backwards);
    if (!this.#store.showing().hearChords) return tabSteps(this.#tab, this.#part);
    return strummedSteps(this.#tab, this.#part, (chord) => this.#wayOf(chord), this.#song.feel, true);
  }

  /** How far into its bar it begins, in beats. */
  get #start() {
    return placeInBar(this.#tab, tabSteps(this.#tab, this.#part)[0].column);
  }

  /** How a chord is played: as it is chosen, or else as it is first in the song. */
  #wayOf(name) {
    const { shapes, position, style } = this.#choice;
    const first = shapes[name] ? null : this.#tab.columns.find((column) => column.chord === name && column.way);
    if (first) return first.way;
    if (!this.#song.mine) return chosenWay(name, position, shapes, neckOf(this.#ready), style);
    const ways = this.#waysOf(name);
    return ways.find((way) => shapeKey(way) === shapes[name]) ?? ways[0] ?? null;
  }

  /** Every way to play a chord, which in a song that was added may be one that nobody knows, or one of the user's own. */
  #waysOf(name) {
    if (this.#song.mine) {
      const first = this.#shapeOf(name);
      if (!first || first.chord.saved) return first ? [first.way] : [];
    }
    return waysOf(name, neckOf(this.#ready), this.#choice.style);
  }

  /** The first way to play a chord in a song that was added. It is called as it sounds, but the user's own as they are saved. */
  #shapeOf(name) {
    const ready = tabInstrument(this.#tab);
    return firstShape(ready.capo ? movedName(name, -ready.capo) : name, ready, this.#store.own);
  }

  /** Shows the column that is played, or none for null. */
  #follow(column) {
    this.#mark?.remove();
    this.#mark = null;
    if (column === null) this.#followed = this.#level = null;
    if (column === null) return;
    const line = this.#lines.find(({ from, to }) => column >= from && column <= to);
    if (!line) return;
    this.#mark = this.#cover(line, column, column, 'played-column');
    if (line === this.#followed) return; // It may have been scrolled by hand
    this.#followed = line;
    this.#scrollTo(line);
  }

  /** Scrolls to a line that begins to play: so that it takes the place of the one before. The first stays where it is, if all of it can be seen. */
  #scrollTo(line) {
    const sheet = $('song-sheet');
    if (!this.#store.showing().scroll) return;
    const { top, bottom } = sheet.getBoundingClientRect();
    const here = line.box.getBoundingClientRect();
    if (this.#level === null) {
      this.#level = here.top >= top - 1 && here.bottom <= bottom + 1 ? here.top - top : this.#stillAt;
      this.#makeRoom();
    }
    sheet.scrollBy({ top: here.top - top - this.#level, behavior: 'instant' });
  }

  /** Where a line stays while it plays, from the top of the sheet: where the first is before anything has moved, if there is room below it. */
  get #stillAt() {
    const sheet = $('song-sheet');
    const [first] = this.#lines;
    const box = first.box.getBoundingClientRect();
    return Math.max(0, Math.min(box.top - sheet.getBoundingClientRect().top + sheet.scrollTop, (sheet.clientHeight - box.height) / 2));
  }

  /** Leaves room under the song, so that its last line can come up as far as the others. */
  #makeRoom() {
    const last = $('song-lines').lastElementChild;
    const still = last && this.#store.showing().scroll;
    $('song-verses').style.minHeight = still ? `${Math.max(0, $('song-sheet').clientHeight - (this.#level ?? this.#stillAt) - last.getBoundingClientRect().height) / this.#store.zoom()}px` : '';
  }

  /** Highlights columns, which are then played over and over, or none for null. */
  #highlight(part) {
    if (part && !this.#part) this.#loopedBefore = this.#transport.looping;
    if (part) this.#transport.looping = true;
    else if (this.#part) this.#transport.looping = this.#loopedBefore;
    this.#part = part;
  }

  // ---------- Changing it ----------

  /** The nearest column to the pointer, and the nearest string if there is a tab. */
  #placeAt({ clientX, clientY }) {
    const away = ({ box }) => {
      const { top, bottom } = box.getBoundingClientRect();
      return Math.max(top - clientY, clientY - bottom, 0);
    };
    const line = this.#lines.reduce((a, b) => (away(b) < away(a) ? b : a));
    const { left, top } = line.picture.getBoundingClientRect();
    const zoom = this.#store.zoom();
    const [across, down] = [(clientX - left) / zoom, (clientY - top) / zoom];
    const columns = Array.from({ length: line.to - line.from + 1 }, (_, i) => line.from + i).filter((column) => !this.#tab.columns[column].bar);
    const column = columns.reduce((a, b) => (Math.abs(line.x(b) - across) < Math.abs(line.x(a) - across) ? b : a));
    const strings = this.#tab.columns[column].cells.map((_, string) => string);
    return { column, string: strings.reduce((a, b) => (Math.abs(line.y(b) - down) < Math.abs(line.y(a) - down) ? b : a)) };
  }

  #pointerDown(event) {
    if (event.button !== 0 || event.target.matches('.chord-place')) return;
    const place = this.#placeAt(event);
    this.#press = place.column;
    this.#at = this.#store.showing().tab && !this.#store.showing().text ? place : null;
    this.#typing = false;
    if (this.#part) {
      this.#transport.stop();
      this.#highlight(null);
    }
    this.#showMarks();
    $('song-lines').setPointerCapture(event.pointerId);
  }

  #pointerMove(event) {
    if (this.#press === null) return;
    const { column } = this.#placeAt(event);
    if (column === this.#press && !this.#part) return;
    const part = { from: Math.min(column, this.#press), to: Math.max(column, this.#press) };
    if (part.from === this.#part?.from && part.to === this.#part.to) return;
    if (!this.#part) this.#transport.stop();
    this.#at = null;
    this.#highlight(part);
    this.#showMarks();
  }

  #edit(tab) {
    this.#done.push(this.#tab);
    this.#undone = [];
    this.#tab = tab;
    this.#settle();
  }

  #settle() {
    this.#edited = this.#notes(this.#tab) !== this.#notes(this.#arranged);
    this.#draw();
    this.#transport.refresh();
  }

  #goBack(from, to) {
    if (!from.length) return;
    to.push(this.#tab);
    this.#tab = { ...from.pop(), bpm: this.#tab.bpm };
    this.#typing = false;
    this.#settle();
  }

  #setFret(fret) {
    const { column, string } = this.#at;
    this.#edit({
      ...this.#tab,
      columns: this.#tab.columns.map((old, i) => (i === column ? { ...old, cells: old.cells.with(string, fret === null ? null : newNote(fret)) } : old)),
    });
  }

  #pressKey(event) {
    const { key, ctrlKey, altKey } = event;
    if (altKey || event.target.matches('input, select') || document.querySelector('dialog[open]')) return;
    if (key === 'Escape' && document.querySelector(':popover-open')) return; // Which that closes
    const take = (action) => {
      event.preventDefault();
      action();
    };
    if (ctrlKey) {
      if (key === 'z') take(() => this.#goBack(this.#done, this.#undone));
      else if (key === 'y' || key === 'Z') take(() => this.#goBack(this.#undone, this.#done));
      return;
    }
    if (key === 'l' || key === 'L') take(() => { this.#transport.looping = !this.#transport.looping; });
    else if (key === '-') take(() => this.#faster(-FASTER));
    else if (key === '+' || key === '=') take(() => this.#faster(FASTER));
    else if (key === 'Escape') {
      take(() => {
        this.#transport.stop();
        this.#highlight(null);
        this.#at = null;
        this.#showMarks();
      });
    } else if (this.#at) this.#editKey(key, take);
  }

  #editKey(key, take) {
    const { columns } = this.#tab;
    const { column, string } = this.#at;
    const go = (at) => {
      this.#at = at;
      this.#typing = false;
      this.#showMarks();
    };
    const [along, across] = [{ ArrowLeft: -1, ArrowRight: 1 }[key], { ArrowUp: -1, ArrowDown: 1 }[key]];
    if (along) {
      let to = column + along;
      while (columns[to]?.bar) to += along;
      take(() => {
        if (!columns[to] && along > 0 && this.#song.mine) this.#edit(withBar(this.#tab)); // There is always room to go on
        if (this.#tab.columns[to]) go({ column: this.#tab.columns[to].bar ? to + 1 : to, string });
      });
    } else if (across) take(() => go({ column, string: Math.max(0, Math.min(columns[column].cells.length - 1, string + across)) }));
    else if (key === 'Delete' || key === 'Backspace') take(() => { if (columns[column].cells[string]) this.#setFret(null); });
    else if (/^\d$/.test(key)) {
      take(() => {
        const both = Number(`${this.#typing ? columns[column].cells[string]?.fret ?? '' : ''}${key}`);
        this.#setFret(both <= lastFret(this.#tab) ? both : Number(key));
        this.#typing = true;
      });
    }
  }

  #faster(by) {
    this.#transport.faster(by);
    this.#setSpeed(this.#transport.bpm);
  }

  // ---------- Chords ----------

  /** The chord that an element on the page is for, as { name, way, place }, or null. place is what to put something beside. */
  #chordAt(target) {
    if (!target?.matches?.('.chord-place')) return null;
    const { chord, way } = this.#tab.columns[target.dataset.column];
    const known = way ?? this.#wayOf(chord);
    return known && { name: chord, way: known, place: target };
  }

  /** What is known about a chord. */
  #known(name) {
    return this.#song.mine ? this.#shapeOf(name).chord : findChords(name)[0];
  }

  /** Its name, short and in full. */
  #nameChord(tag, name) {
    const heading = Object.assign(document.createElement(tag), { className: 'chord-names', textContent: name });
    heading.append(Object.assign(document.createElement('small'), { textContent: this.#known(name).full }));
    return heading;
  }

  #playChord(way) {
    this.#transport.stop();
    this.#chordSound.play(way.midis);
  }

  #drawWay(name, way) {
    return drawShape(this.#known(name), way, this.#store.look().leftHanded);
  }

  /** Hides the chord, unless the pointer is on its way to it. */
  #leaveCard() {
    clearTimeout(this.#leaving);
    this.#leaving = setTimeout(() => this.#showCard(null), LINGER);
  }

  /** Shows how a chord over the tab is played, while it is pointed at. */
  #showCard(target) {
    clearTimeout(this.#leaving);
    const chord = target?.matches?.('.chord-place') && !$('song-ways').matches(':popover-open') ? this.#chordAt(target) : null;
    $('song-card').hidden = !chord;
    if (!chord) return;
    $('song-card').replaceChildren(this.#nameChord('b', chord.name), this.#drawWay(chord.name, chord.way), playButton(chord.name, () => this.#playChord(chord.way)));
    this.#putBy($('song-card'), chord.place);
  }

  /** Shows every way to play a chord, to choose one. */
  #showWays(target) {
    const chord = this.#chordAt(target);
    if (!chord) return;
    this.#showCard(null);
    const list = $('song-ways');
    list.replaceChildren(this.#nameChord('h3', chord.name), ...this.#waysOf(chord.name).map((way) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.setAttribute('aria-label', `${chord.name}, ${[...way.frets].reverse().map((fret) => fret ?? 'x').join(' ')}`);
      button.setAttribute('aria-pressed', String(shapeKey(way) === shapeKey(chord.way)));
      button.append(this.#drawWay(chord.name, way));
      button.addEventListener('click', () => {
        list.hidePopover();
        this.#chooseWay(chord.name, way);
      });
      return button;
    }));
    list.showPopover();
    this.#putBy(list, chord.place);
  }

  #putBy(element, place) {
    const { left, top, bottom } = place.getBoundingClientRect();
    const { offsetWidth: wide, offsetHeight: high } = element;
    element.style.left = `${Math.max(8, Math.min(left, innerWidth - wide - 8))}px`;
    element.style.top = `${bottom + high + 8 < innerHeight ? bottom + 4 : Math.max(8, top - high - 4)}px`;
  }

  /** Plays a chord another way, wherever it is in the song. */
  #chooseWay(name, way) {
    this.#choice = { ...this.#choice, shapes: { ...this.#choice.shapes, [name]: shapeKey(way) } };
    // Notes that were changed by hand stay as they are
    if (!this.#edited) this.#renew(this.#written);
    else this.#renew({ ...this.#tab, columns: this.#tab.columns.map((column) => (column.chord === name ? { ...column, way } : column)) });
  }

  // ---------- Display ----------

  #toggle(part) {
    const showing = this.#store.showing();
    const changes = { [part]: !showing[part] };
    // One of the two is always there
    if (part === 'tab' && showing.tab) changes.score = true;
    if (part === 'score' && showing.score) changes.tab = true;
    this.#store.choose(changes);
    if (changes.tab === false || changes.text) this.#at = null;
    this.#draw();
    if (part === 'hearChords') this.#transport.refresh();
  }

  /** level is whether all lines are to be as high as each other, so that one can take the place of another. */
  #drawLines(width, level = false) {
    const { beats: counted, tab: tabbed, score: scored, lyrics: worded, chords, scoreFirst, text, labels, pima } = this.#store.showing();
    const shown = pima ? this.#tab : withoutFingers(this.#tab);
    if (text) return drawTextLines(shown, { width, scored, counted, worded, level }); // There is nothing to edit in them
    const tied = tiedNotes(this.#tab);
    return drawTabLines(shown, {
      width, level, labels, tabbed, scored, scoreFirst, worded, counted, fingered: true, even: true, wayOf: chords ? (chord) => this.#wayOf(chord) : null,
      column: this.#choice.version === 'hard' && !this.#song.mine ? NARROW : undefined,
      labelOf: ({ fret }, cell) => {
        if (tied.has(cell)) return `(${fret})`;
        return `${cell.wrap}${fret}${CLOSE[cell.wrap] ?? ''}${cell.marks.filter((mark) => mark !== '_').join('')}`;
      },
    });
  }

  /** The rest of the words, or nothing if they are not to be seen. */
  #drawVerses() {
    if (!this.#store.showing().lyrics) return [];
    return this.#song.verses.map((lines) => Object.assign(document.createElement('p'), { className: 'verse', textContent: lines.join('\n') }));
  }

  #draw() {
    this.#strums.show();
    this.#mark = null;
    this.#showCard(null);
    this.#lines = this.#drawLines(Math.max(320, $('song-sheet').clientWidth - PADDING) / this.#store.zoom(), true);
    this.#showInfo();
    $('song-lines').replaceChildren(...this.#lines.map(({ box }) => box));
    $('song-verses').replaceChildren(...this.#drawVerses());
    this.#makeRoom();
    this.#showMarks();
    this.#showBook();
    this.#transport.measure();
  }

  /** Covers some columns of a line, over all that there is of it. */
  #cover({ box, edges, from, x }, first, last, className) {
    const cover = Object.assign(document.createElement('div'), { className });
    const left = Math.max(edges[first - from], x(first) - 14);
    cover.style.left = `${left}px`;
    cover.style.width = `${(first === last ? Math.min(edges[last - from + 1], x(last) + 14) : edges[last - from + 1]) - left}px`;
    box.append(cover);
    return cover;
  }

  #showMarks() {
    for (const mark of this.#marks) mark.remove();
    this.#marks = [];
    for (const line of this.#lines) {
      if (this.#at && this.#at.column >= line.from && this.#at.column <= line.to) this.#marks.push(markPlace(line, this.#at.column, this.#at.string));
      if (!this.#part || this.#part.to < line.from || this.#part.from > line.to) continue;
      this.#marks.push(this.#cover(line, Math.max(line.from, this.#part.from), Math.min(line.to, this.#part.to), 'chosen-columns'));
    }
  }

  // ---------- Printing ----------

  #print() {
    this.#transport.stop();
    const verses = Object.assign(document.createElement('div'), { className: 'song-verses', lines: this.#song.verses.flatMap((lines, i) => (i ? ['', ...lines] : lines)) });
    verses.append(...this.#drawVerses());
    return showPreview({
      title: this.#saved?.name ?? this.#song.name,
      blocks: [...this.#drawInfo(), ...this.#drawLines(PAPER).map(({ box }) => box), ...(verses.children.length ? [verses] : [])],
      holder: Object.assign(document.createElement('div'), { className: 'song-sheet' }),
    });
  }
}
