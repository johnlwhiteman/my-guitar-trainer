import { fullNoteName, midiToFrequency, noteName, noteOctave } from './notes.js';
import { INSTRUMENTS, findInstrument, groupTunings, setUp } from './instruments.js';
import { openHelp } from './help.js';
import { inputProblem, listDevices, openInput, resolveDevice } from './devices.js';
import { hearStream, setInputLevel } from './input-level.js';
import { useBook } from './book-file.js';
import { ChordView } from './chord-view.js';
import { TRACKS } from './ear-tracks.js';
import { EarTrainingView } from './ear-training-view.js';
import { Fretboard, SKINS, findSkin } from './fretboard.js';
import { LevelMeter } from './level-meter.js';
import { makeMaterialChoice } from './material-choice.js';
import { MetronomeView } from './metronome-view.js';
import { Microphone } from './microphone.js';
import { setUpMute } from './mute.js';
import { Own } from './own.js';
import { Player } from './player.js';
import { wayTo } from './lessons.js';
import { makePicking, makeStrumming } from './lesson-view.js';
import { ScalePractice } from './scale-practice.js';
import { ScaleView } from './scale-view.js';
import { StrumView } from './strum-view.js';
import { SongView } from './song-view.js';
import { SOUNDS, findSound } from './sounds.js';
import { fromText, isEmpty } from './tab.js';
import { firstShape, isTuned } from './chord-ways.js';
import { chordsIn, findChords } from './chords.js';
import { StringCycle } from './string-cycle.js';
import { makeStepper } from './stepper.js';
import { TabLibrary } from './tab-library.js';
import { TAB_FONTS, TabsView } from './tabs-view.js';
import { TuningMeter } from './tuning-meter.js';
import { TuningView } from './tuning-view.js';

const $ = (id) => document.getElementById(id);

const microphone = new Microphone();
const player = new Player();
const fretboard = new Fretboard($('fretboard'), { onPlay: togglePlace });
const previewFretboard = new Fretboard($('skin-preview'), { frets: 7 });

let settings = await window.guitar.loadSettings();
const library = new TabLibrary(await window.guitar.loadLibrary(), window.guitar.saveLibrary);
const own = new Own(await window.guitar.loadOwn(), window.guitar.saveOwn);
// Tabs also know tunings that were made elsewhere, or have been deleted
for (const text of [...Object.values(settings.tabs), ...library.tabs.map((tab) => tab.text)]) {
  try {
    if (text.includes('\nNotes: ')) fromText(text);
  } catch { /* Reported when it is opened */ }
}
if (settings.transcriber) { // What was in the transcriber that there used to be
  const { text } = settings.transcriber;
  const names = ['Transcription', ...Array.from({ length: 99 }, (_, i) => `Transcription ${i + 2}`)];
  await library.save(names.find((name) => !library.find(name)), text);
  delete settings.transcriber;
  await window.guitar.saveSettings(settings);
}
let view = 'home'; // 'home', 'tuner', 'metronome', 'tabs', 'chords', 'tunings', 'songs', or a track of ear training
let live = false; // Whether the tuner listens. Otherwise its fretboard can be played
let instrument = null; // The chosen instrument, tuned and strung

const metronome = new MetronomeView(player, {
  load: () => settings.metronome,
  save: (metronome) => changeSettings({ metronome }),
  input: () => settings.input,
});

const earTraining = new EarTrainingView(player, { level: () => settings.earLevel, setLevel: (earLevel) => changeSettings({ earLevel }), openTrack: (id) => show(id) });

// What can be hidden in the editors, by the name of the part
const playerWait = { load: () => settings.playerWait, save: (wait) => changeSettings({ playerWait: wait }) };

async function changeSettings(changes) {
  settings = { ...settings, ...changes };
  await window.guitar.saveSettings(settings);
}

// ---------- Views ----------

const TITLES = {
  tuner: 'Guitar: Tuner', metronome: 'Guitar: Metronome', 'ear-training': 'Guitar: Ear Training Practice',
  tabs: 'Guitar: Tab Editor', chords: 'Guitar: Chord Editor', tunings: 'Guitar: Tuning Editor', songs: 'Guitar: Song Practice', scales: 'Guitar: Scale Editor', strumming: 'Guitar: Strum Editor', 'scale-practice': 'Guitar: Scale Practice', fingerpicking: 'Guitar: Fingerpicking Practice', 'strumming-practice': 'Guitar: Strumming Practice',
};

/** Tells the menu which view is shown. Under a dialog none is, so that all of them can be chosen to go back from there. */
function showsView() {
  window.guitar.showsView(document.querySelector('dialog[open]') ? '' : view in TRACKS ? 'ear-training' : view);
}
document.addEventListener('toggle', ({ target }) => { if (target.localName === 'dialog') showsView(); }, { capture: true });

function show(name) {
  if (name === 'ear-training') name = settings.earTrack in TRACKS ? settings.earTrack : Object.keys(TRACKS)[0];
  view = name;
  showsView();
  setLive(false);
  const training = name in TRACKS;
  const section = training ? 'ear-training' : name;
  for (const id of ['home', 'tuner', 'metronome', 'tabs', 'chords', 'tunings', 'songs', 'scales', 'strumming', 'scale-practice', 'fingerpicking', 'strumming-practice', 'ear-training']) $(`view-${id}`).hidden = section !== id;
  if (name === 'metronome') metronome.open();
  else metronome.close();
  if (training) {
    changeSettings({ earTrack: name });
    earTraining.open(name, settings.input);
  } else earTraining.close();
  if (name === 'tabs') tabs.open();
  else tabs.close();
  if (name === 'chords') chords.open();
  else chords.close();
  if (name === 'tunings') tuningEditor.open();
  else tuningEditor.close();
  if (name === 'songs') songs.open();
  else songs.close();
  if (name === 'scales') scaleEditor.open();
  else scaleEditor.close();
  if (name === 'strumming') strumEditor.open();
  else strumEditor.close();
  if (name === 'scale-practice') scalePractice.open();
  else scalePractice.close();
  if (name === 'fingerpicking') pickingPractice.open();
  else pickingPractice.close();
  if (name === 'strumming-practice') strummingPractice.open();
  else strummingPractice.close();
  document.title = TITLES[section] ?? 'Guitar';
  if (name !== 'home') prepareOutput();
}

/** How large what is in a view is shown, 1 being as usual. The tab editor has its own way. */
const zoomOf = (name) => (settings.zooms[name] ?? 100) / 100;

const showZoom = (name) => $(`view-${name}`).style.setProperty('--zoom', zoomOf(name));

/** Makes what is in the view larger or smaller: how is 'in' or 'out'. */
function zoom(how) {
  const now = settings.zooms[view] ?? 100;
  changeSettings({ zooms: { ...settings.zooms, [view]: Math.max(50, Math.min(200, now + (how === 'in' ? 10 : -10))) } });
  showZoom(view);
  if (view === 'songs') songs.redraw();
  else if (view === 'scales') scaleEditor.redraw();
  else if (view === 'scale-practice') scalePractice.redraw();
  else if (view === 'fingerpicking') pickingPractice.draw();
}

/** Does what a button or something in the menu is for. Some come with a value. */
function run(command, value) {
  if (command.startsWith('book-')) {
    document.querySelector('dialog[open]')?.close('cancel');
    sessionStorage.setItem('view', view); // To come back to, if the page starts again
    useBook(command.slice('book-'.length), () => {
      if (view !== 'tabs') show('tabs');
      return tabs;
    });
  } else if (command === 'zoom') {
    if (view === 'tabs') {
      changeSettings({ tabSize: tabs.zoomTo(value) });
      tabs.redraw();
    } else zoom(value);
  } else if (command === 'settings') openSettings(value);
  else if (command === 'help') {
    document.querySelector('dialog[open]')?.close('cancel');
    openHelp();
  } else {
    const dialog = document.querySelector('dialog[open]');
    dialog?.close('cancel');
    if (!dialog || command !== (view in TRACKS ? 'ear-training' : view)) show(command);
  }
}

window.guitar.onCommand(run);
for (const button of document.querySelectorAll('[data-command]')) {
  button.addEventListener('click', () => run(button.dataset.command, button.dataset.page));
}

function setMessage(text, problem = false) {
  const element = $('tuner-message');
  if (element.textContent !== text) element.textContent = text; // Screen readers re-read on every write
  element.classList.toggle('problem', problem);
}

// ---------- Instrument, tuning and fretboard ----------

$('tuning').addEventListener('change', () => {
  change({ tunings: { ...settings.tunings, [instrument.id]: $('tuning').value } });
});

function change(changes) {
  changeSettings(changes);
  stopSound();
  lastPlayed = null;
  showInstrument();
  if (view === 'chords') chords.refresh();
  if (live) startMicrophone();
}

/** Changes things about the instrument in use. Whatever is sounding goes on, at its new pitch. */
function adjust(changes) {
  const before = instrument.capo;
  const { capo = before } = changes;
  // An open string moves with the capo, and so does a fret that ends up behind it
  const moved = (place) => place && { ...place, fret: place.fret === before ? capo : Math.max(capo, place.fret) };
  const sounding = moved(playing);
  lastPlayed = moved(lastPlayed);
  changeSettings(changes);
  showInstrument();
  if (view === 'chords') chords.refresh();
  if (sounding) play(sounding);
  if (live) startMicrophone();
}

/** How many frets the user's own has. */
function fretsOf({ id, frets, fretRange: [fewest, most] }) {
  return Math.max(fewest, Math.min(most, settings.frets[id] ?? frets));
}

function showInstrument() {
  const base = findInstrument(settings.instrument);
  instrument = setUp(base, settings.tunings[base.id], settings.materials[base.id], settings.capo, fretsOf(base));
  $('tuning').replaceChildren(...tuningOptions(instrument));
  $('tuning').value = instrument.tuning;
  fretboard.show(instrument, settings.skin, { reversed: settings.reversed, flipped: settings.leftHanded });
  player.prepare(sound()).catch(() => {}); // Reported if it still fails when played
}

/** The choices of tuning for an instrument, under their headings. */
const tuningOptions = (ready) => groupTunings(findInstrument(ready.id), ready.tuning).map((group) => {
  const element = Object.assign(document.createElement('optgroup'), { label: group.name });
  element.append(...group.tunings.map((t) => new Option(`${t.name}: ${spell(t.notes)}`, t.id)));
  return element;
});

/** 'Eb2 Ab2' becomes 'E♭ A♭'. */
const spell = (notes) => notes.replace(/\d/g, '').replaceAll('#', '♯').replaceAll('b', '♭');

// ---------- Microphone ----------

const IN_TUNE = 3; // Cents either side that count as in tune...
const OUT_OF_TUNE = 5; // ...and how far it must drift to stop counting
const NUMBERS_MS = 300; // Time between changes to the figures, so they can be read
let currentNote = null;
let inTune = false;
let numbersShown = 0;

const tuningMeter = new TuningMeter($('tuning-meter'), IN_TUNE);
const tunerMeter = new LevelMeter($('tuner-level')); // For the input or the output, like the name above it

/** Turns the microphone on, leaving the fretboard only to show notes, or off. */
function setLive(on) {
  live = on;
  $('listen').setAttribute('aria-pressed', String(on));
  $('tuner-mute').hidden = !on;
  $('sound').disabled = on;
  $('cycle').disabled = on;
  fretboard.enabled = !on;
  stopSound();
  microphone.stop();
  tunerMeter.stop();
  showReading(null);
  showDevice();
  if (on) startMicrophone();
  else {
    setMessage(PLAY_A_FRET);
    if (view === 'tuner') tunerMeter.start(player.heard);
  }
}

/**
 * Names the device in use below the fretboard: the input while listening, and
 * otherwise the output. If it is missing, or could not be opened, there is a
 * link to Settings instead.
 */
async function showDevice(failed = false) {
  const wasLive = live;
  const [kind, word, saved] = live
    ? ['audioinput', 'input', settings.input]
    : ['audiooutput', 'output', settings.output];
  const [devices, { label, missing }] = await Promise.all([listDevices(kind), resolveDevice(kind, saved)]);
  if (live !== wasLive) return;
  let problem = null;
  if (devices.length === 0) problem = `No ${word} device detected`;
  else if (missing) problem = `${saved.label} not detected`;
  else if (failed) problem = `The ${word} device could not be opened`;
  $('tuner-device').textContent = problem
    ? `${problem}. Choose an ${word} device in Settings`
    : `${live ? 'Input' : 'Output'}: ${label}`;
  $('tuner-device').classList.toggle('link', problem !== null);
}

$('listen').addEventListener('click', () => setLive(!live));

function showReading(reading) {
  if (!reading) {
    showNote(null);
    tuningMeter.show(null);
    inTune = false;
    numbersShown = 0;
    $('tuner-detail').textContent = '';
    setMessage(playYours());
  } else {
    // Only change note once clearly past the halfway point, to avoid flicker
    if (currentNote === null || Math.abs(reading.midi - currentNote) > 0.55) {
      showNote(Math.round(reading.midi));
      inTune = false;
      numbersShown = 0;
    }
    const cents = (reading.midi - currentNote) * 100;
    inTune = Math.abs(cents) <= (inTune ? OUT_OF_TUNE : IN_TUNE);
    tuningMeter.show(cents);
    setMessage(inTune ? 'In tune' : cents < 0 ? 'Tune up' : 'Tune down');

    const now = performance.now();
    if (now - numbersShown >= NUMBERS_MS) {
      numbersShown = now;
      const rounded = Math.round(cents);
      const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
      $('tuner-detail').textContent = `${sign}${Math.abs(rounded)} cents, ${reading.frequency.toFixed(1)} Hz`;
    }
  }
  $('note').classList.toggle('in-tune', inTune);
}

function showNote(midi) {
  currentNote = midi;
  $('note-name').textContent = midi === null ? '–' : noteName(midi, instrument.flats);
  $('note-octave').textContent = midi === null ? '' : noteOctave(midi);
  fretboard.mark(midi === null ? [] : whereIs(midi));
}

/** Every place on the fretboard that plays a note. */
function whereIs(midi) {
  return instrument.strings
    .map((s, string) => ({ string, fret: midi - s.midi }))
    .filter(({ fret }) => fret >= instrument.capo && fret <= instrument.frets);
}

const playYours = () => `Play a note on your ${instrument.name.toLowerCase()}`;

async function startMicrophone() {
  tunerMeter.stop();
  showReading(null);
  setMessage('Starting…');
  try {
    const device = await microphone.start(settings.input, instrument, {
      onReading: showReading,
      onLost: startMicrophone,
    });
    if (!device) return;
    showDevice();
    tunerMeter.start(microphone.input);
    setMessage(playYours());
  } catch (error) {
    if (!live) return;
    setMessage(inputProblem(error), true);
    showDevice(true);
  }
}

// ---------- Playing notes ----------

const PLAY_A_FRET = 'Play a note on the fretboard below';
let playing = null; // The { string, fret } being played
let lastPlayed = null; // What the space bar starts again

const sound = () => findSound(settings.sound, instrument);

$('sound').append(...SOUNDS.map(({ id, name }) => new Option(name, id)));
$('sound').addEventListener('change', () => { // Choosing a sound plays it
  changeSettings({ sound: $('sound').value });
  start();
});

// The space bar works whatever was clicked last, so it must not also press a
// focused button or open a list. Enter still does both.
for (const type of ['keydown', 'keyup']) {
  window.addEventListener(type, (event) => {
    if (event.code !== 'Space' || event.target.matches?.('input[type="text"], textarea, [contenteditable]') || !['tuner', 'metronome', 'tabs', 'chords', 'songs', 'scales', 'strumming', 'scale-practice', 'fingerpicking', 'strumming-practice'].includes(view) || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    event.stopPropagation();
    if (type !== 'keydown' || event.repeat) return;
    if (view === 'metronome') metronome.pressSpace(event);
    else if (view === 'tabs') tabs.pressSpace();
    else if (view === 'chords') chords.pressSpace();
    else if (view === 'songs') songs.pressSpace();
    else if (view === 'scales') scaleEditor.pressSpace();
    else if (view === 'strumming') strumEditor.pressSpace();
    else if (view === 'scale-practice') scalePractice.pressSpace();
    else if (view === 'fingerpicking') pickingPractice.pressSpace();
    else if (view === 'strumming-practice') strummingPractice.pressSpace();
    else if (!live) startOrStop();
  }, { capture: true });
}

function startOrStop() {
  if (playing) stopSound();
  else start();
}

/** Plays whatever was played last, or the lowest string. */
const start = () => play(lastPlayed ?? { string: instrument.strings.length - 1, fret: instrument.capo });

function togglePlace(place) {
  if (playing?.string === place.string && playing.fret === place.fret) stopSound();
  else {
    cycle.stop();
    play(place);
  }
}

function showPlace(place) {
  const midi = instrument.strings[place.string].midi + place.fret;
  lastPlayed = place;
  showPlaying(place, `${fullNoteName(midi, instrument.flats)}, ${midiToFrequency(midi).toFixed(1)} Hz`);
}

function play(place) {
  const midi = instrument.strings[place.string].midi + place.fret;
  showPlace(place);
  if (settings.sound === 'none') player.stop();
  else player.play(place.string, midi, sound()).catch(playingFailed);
}

function playingFailed(error) {
  stopSound();
  setMessage(`The recording could not be played: ${error.message}`, true);
}

function stopSound() {
  cycle.stop();
  player.stop();
  showPlaying(null, PLAY_A_FRET);
}

function showPlaying(place, message) {
  playing = place;
  fretboard.sound(place);
  $('cycle-stop').disabled = place === null;
  if (!live) setMessage(message);
}

// ---------- Going through the strings ----------

const cycle = new StringCycle({
  onString: (string, first) => {
    const place = { string, fret: instrument.capo };
    // One that is held goes on by itself. Others are plucked once each time, rather than over and over
    if (settings.sound === 'none' || sound().held) {
      if (first) play(place);
      return;
    }
    if (first) {
      player.stop();
      showPlace(place);
    }
    player.playOnce(string, instrument.strings[string].midi + instrument.capo, sound()).catch(playingFailed);
  },
  onEnd: stopSound,
  onChange: showCycle,
});

$('cycle-start').addEventListener('click', () => (cycle.state === 'stopped' ? cycle.start(instrument.strings.length) : stopSound()));
$('cycle-pause').addEventListener('click', () => (cycle.state === 'paused' ? cycle.resume() : cycle.pause()));
$('cycle-stop').addEventListener('click', stopSound);
$('cycle-loop').addEventListener('click', () => {
  cycle.loop = !cycle.loop;
  showCycle();
});
const showSeconds = makeStepper('cycle-seconds', (seconds) => {
  cycle.seconds = seconds;
  showSeconds(seconds);
});
showSeconds(cycle.seconds);
showCycle();

function showCycle() {
  $('cycle-start').setAttribute('aria-pressed', String(cycle.state !== 'stopped'));
  $('cycle-pause').setAttribute('aria-pressed', String(cycle.state === 'paused'));
  $('cycle-pause').disabled = cycle.state === 'stopped';
  $('cycle-loop').setAttribute('aria-pressed', String(cycle.loop));
}

async function prepareOutput() {
  try {
    await player.setOutput(settings.output);
    if (!live) showDevice();
  } catch (error) {
    if (live) return;
    setMessage(outputProblem(error), true);
    showDevice(true);
  }
}

const outputProblem = (error) => `The output device could not be opened: ${error.message}`;

// ---------- Settings ----------

const inputMeter = new LevelMeter($('input-level'));
const outputMeter = new LevelMeter($('output-level'));
let listening = null; // The input being metered: { stream, context }
let listenRun = 0;

// Each page of settings has a tab of its own
let page = 'instrument';
for (const radio of document.getElementsByName('page')) radio.addEventListener('change', () => showPage(radio.value));

const SONG_PARTS = ['beats', 'chords', 'info', 'lyrics', 'pima', 'score', 'tab', 'text'];
for (const [part, other] of [['score', 'tab'], ['tab', 'score']]) { // One of the two is always there
  $(`show-song-${part}`).addEventListener('change', ({ target }) => { if (!target.checked) $(`show-song-${other}`).checked = true; });
}

function showPage(name) {
  page = name;
  chooseRadio('page', name);
  for (const element of document.querySelectorAll('.page')) element.hidden = element.id !== `page-${name}`;
  // The microphone is only on while its level can be seen
  if (name === 'io') listenToChosenInput();
  else stopListening();
}

let chosenCapo = 0;
let chosenFrets = 0;
const chooseFrets = makeStepper('frets', showFrets);

function showFrets(frets) {
  chosenFrets = frets;
  chooseFrets(frets);
  $('capo').max = frets;
  showCapo(Math.min(chosenCapo, frets));
}

/** Shows how many frets the instrument chosen has, out of those it can have. */
function showFretChoice() {
  const chosen = findInstrument($('instrument').value);
  [$('frets').min, $('frets').max] = chosen.fretRange;
  showFrets(fretsOf(chosen));
}

const chooseCapo = makeStepper('capo', showCapo);

function showCapo(capo) {
  chosenCapo = capo;
  chooseCapo(capo);
  showPreview();
}

// The look of tabs
const showTabFont = makeStepper('tab-font', (size) => showTabFont(size));
$('tab-font-name').append(...TAB_FONTS.map(({ name, mono }) => new Option(mono ? `${name} (monospace)` : name, name)));

function showTabLook() {
  $('tab-font-name').value = TAB_FONTS.some(({ name }) => name === settings.tabFontName) ? settings.tabFontName : 'Roboto';
  showTabFont(settings.tabFont);
  $('show-score').checked = settings.score;
  $('show-beats').checked = settings.beats;
  $('show-chords').checked = settings.tabPictures;
  $('show-lyrics').checked = settings.tabLyrics;
  $('show-pima').checked = settings.tabPima;
  $('show-tabs').checked = settings.tabStrings;
  $('show-info').checked = settings.tabInfo;
  chooseRadio('labels', settings.labels);
  $('show-text').checked = settings.tabFormat === 'text';
}

$('skin').append(...SKINS.map(({ id, name }) => new Option(name, id)));
$('skin').addEventListener('change', showPreview);
$('skin-preview').addEventListener('click', () => {
  $('skin').selectedIndex = ($('skin').selectedIndex + 1) % SKINS.length;
  showPreview();
});
$('instrument').append(...INSTRUMENTS.map(({ id, name }) => new Option(name, id)));
$('instrument').addEventListener('change', () => {
  showMaterials(settings.materials[$('instrument').value]);
  showFretChoice();
});
for (const name of ['hand', 'reversed']) {
  for (const radio of document.getElementsByName(name)) radio.addEventListener('change', showPreview);
}
$('input').addEventListener('change', listenToChosenInput);
$('output').addEventListener('change', useChosenOutput);
// The levels are heard, and seen, as they are moved
function showLevels() {
  for (const kind of ['input', 'output']) $(`${kind}-percent`).textContent = `${$(`${kind}-volume`).value}%`;
}
function useLevels(input, output) {
  setInputLevel(input);
  player.level = output;
}
for (const kind of ['input', 'output']) {
  $(`${kind}-volume`).addEventListener('input', () => {
    showLevels();
    useLevels(Number($('input-volume').value), Number($('output-volume').value));
  });
}
$('test-output').addEventListener('click', () => {
  const { strings } = instrument;
  player.playOnce('test', strings[Math.floor(strings.length / 2)].midi, findSound('string', instrument)).catch((error) => {
    $('output-problem').textContent = `The test sound could not be played: ${error.message}`;
  });
});

const chosenRadio = (name) => [...document.getElementsByName(name)].find((radio) => radio.checked).value;
const chooseRadio = (name, value) => {
  for (const radio of document.getElementsByName(name)) radio.checked = radio.value === value;
};

let chosenMaterial = '';
const chooseMaterial = makeMaterialChoice('type', 'material', (material) => {
  showMaterials(material);
  showPreview();
});

/** Shows the kinds that the instrument chosen comes in, and their strings. */
function showMaterials(material) {
  chosenMaterial = material;
  chooseMaterial(findInstrument($('instrument').value), material);
}

function showPreview() {
  const id = $('instrument').value;
  previewFretboard.show(setUp(findInstrument(id), settings.tunings[id], chosenMaterial, chosenCapo, chosenFrets), $('skin').value, {
    reversed: chosenRadio('reversed') === 'on',
    flipped: chosenRadio('hand') === 'left',
  });
}

const chosenInput = () => chosenDevice($('input'), settings.input);
const chosenOutput = () => chosenDevice($('output'), settings.output);

function chosenDevice(select, saved) {
  if (!select.value) return null;
  if (select.value === saved?.id) return saved;
  return { id: select.value, label: select.selectedOptions[0].text };
}

async function fillDevices(select, kind, saved) {
  const devices = await listDevices(kind);
  const current = await resolveDevice(kind, saved);
  const options = [new Option('System default', '')];
  for (const { id, label } of devices) options.push(new Option(label, id));
  // Keep an unplugged choice in the list so that saving does not lose it
  if (current.missing) options.push(new Option(`${saved.label} (not connected)`, saved.id));
  select.replaceChildren(...options);
  select.value = current.missing ? saved.id : current.id;
}

async function openSettings(first = page) {
  document.querySelector('#question[open]')?.close('cancel');
  const dialog = $('settings');
  if (dialog.open) return;
  await fillDevices($('input'), 'audioinput', settings.input);
  await fillDevices($('output'), 'audiooutput', settings.output);
  if (dialog.open) return;
  $('skin').value = findSkin(settings.skin).id;
  $('instrument').value = instrument.id;
  showMaterials(instrument.material);
  chooseRadio('hand', settings.leftHanded ? 'left' : 'right');
  chooseRadio('reversed', settings.reversed ? 'on' : 'off');
  $('capo').max = instrument.frets;
  showCapo(instrument.capo);
  showFretChoice();
  showTabLook();
  chooseRadio('song-labels', settings.songBook.labels);
  chooseRadio('song-first', settings.songBook.scoreFirst ? 'score' : 'tab');
  $('song-scroll').checked = settings.songBook.scroll;
  for (const part of SONG_PARTS) $(`show-song-${part}`).checked = settings.songBook[part];
  $('input-volume').value = settings.inputLevel;
  $('output-volume').value = settings.outputLevel;
  showLevels();
  dialog.returnValue = 'cancel'; // What Esc leaves behind
  dialog.showModal();
  outputMeter.start(player.heard);
  showPage(first);
  useChosenOutput();
}

async function listenToChosenInput() {
  stopListening();
  const run = listenRun;
  $('input-problem').textContent = '';
  try {
    const { stream } = await openInput(chosenInput());
    if (run !== listenRun) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const context = new AudioContext();
    const analyser = new AnalyserNode(context, { fftSize: 2048 });
    hearStream(context, stream).connect(analyser);
    listening = { stream, context };
    inputMeter.start(analyser);
  } catch (error) {
    if (run === listenRun) $('input-problem').textContent = inputProblem(error);
  }
}

function stopListening() {
  listenRun++;
  inputMeter.stop();
  listening?.stream.getTracks().forEach((t) => t.stop());
  listening?.context.close();
  listening = null;
}

async function useChosenOutput() {
  $('output-problem').textContent = '';
  try {
    await player.setOutput(chosenOutput());
  } catch (error) {
    $('output-problem').textContent = outputProblem(error);
  }
}

$('settings').addEventListener('close', async () => {
  stopListening();
  outputMeter.stop();
  if ($('settings').returnValue === 'save') {
    const id = $('instrument').value;
    const changes = {
      input: chosenInput(),
      output: chosenOutput(),
      inputLevel: Number($('input-volume').value),
      outputLevel: Number($('output-volume').value),
      skin: $('skin').value,
      instrument: id,
      capo: chosenCapo,
      materials: { ...settings.materials, [id]: chosenMaterial },
      frets: { ...settings.frets, [id]: chosenFrets },
      leftHanded: chosenRadio('hand') === 'left',
      reversed: chosenRadio('reversed') === 'on',
      tabFontName: $('tab-font-name').value,
      tabFont: Number($('tab-font').value),
      score: $('show-score').checked,
      beats: $('show-beats').checked,
      tabPictures: $('show-chords').checked,
      tabLyrics: $('show-lyrics').checked,
      tabPima: $('show-pima').checked,
      tabStrings: $('show-tabs').checked || !$('show-score').checked, // One of the two is always there
      tabInfo: $('show-info').checked,
      labels: chosenRadio('labels'),
      tabFormat: $('show-text').checked ? 'text' : 'tab',
      songBook: { ...settings.songBook, labels: chosenRadio('song-labels'), scoreFirst: chosenRadio('song-first') === 'score', scroll: $('song-scroll').checked, ...Object.fromEntries(SONG_PARTS.map((part) => [part, $(`show-song-${part}`).checked])) },
    };
    if (id === instrument.id) adjust(changes);
    else change(changes);
    if (view === 'tabs') tabs.open();
    if (view === 'chords') chords.open();
    if (view === 'tunings') tuningEditor.open();
    if (view === 'songs') songs.open();
    if (view === 'scales') scaleEditor.open();
    if (view === 'strumming') strumEditor.open();
    if (view === 'scale-practice') scalePractice.open();
    if (view === 'tabs') tabs.inputChanged();
  if (view === 'metronome') metronome.inputChanged();
    if (view in TRACKS) earTraining.listen(settings.input);
  }
  useLevels(settings.inputLevel, settings.outputLevel); // Also puts them back after Cancel, like the output
  prepareOutput();
});

// A device was plugged in or removed
navigator.mediaDevices.addEventListener('devicechange', async () => {
  if ($('settings').open) {
    const [input, output] = [chosenInput(), chosenOutput()];
    await fillDevices($('input'), 'audioinput', input);
    await fillDevices($('output'), 'audiooutput', output);
    if (page === 'io') listenToChosenInput();
    useChosenOutput();
  } else {
    prepareOutput();
  }
  if (live) startMicrophone();
  if (view === 'tabs') tabs.inputChanged();
  if (view === 'metronome') metronome.inputChanged();
  if (view in TRACKS) earTraining.listen(settings.input);
});

setUpMute();
useLevels(settings.inputLevel, settings.outputLevel);
showInstrument();
$('sound').value = sound().id;
setLive(false);

const tabs = new TabsView(player, {
  load: (id) => settings.tabs[id],
  nameOf: (id) => settings.tabNames[id],
  save: (id, text, name) => changeSettings({
    tabs: { ...settings.tabs, [id]: text }, tabNames: { ...settings.tabNames, [id]: name ?? undefined },
  }),
  library,
  wait: playerWait,
  metronome: {
    load: () => settings.playerMetronome,
    save: (playerMetronome) => changeSettings({ playerMetronome }),
  },
  toolsShown: () => settings.tabTools,
  showTools: (tabTools) => changeSettings({ tabTools }),
  current: () => instrument,
  choose: ({ instrument: id = instrument.id, tuning, capo = settings.capo }) => change({
    capo,
    instrument: id,
    tunings: tuning ? { ...settings.tunings, [id]: tuning } : settings.tunings,
  }),
  tuningOptions,
  setLook: (changes) => changeSettings(changes),
  sound: () => findSound('string', instrument),
  look: () => ({
    beats: settings.beats, chords: settings.tabPictures, info: settings.tabInfo, lyrics: settings.tabLyrics, pima: settings.tabPima, score: settings.score, strings: settings.tabStrings, leftHanded: settings.leftHanded, labels: settings.labels, format: settings.tabFormat, size: settings.tabSize, font: settings.tabFont, fontName: settings.tabFontName,
  }),
  setCapo: (capo) => adjust({ capo }),
  ownChords: () => own.chords(instrument.id).map(({ name }) => name),
  input: () => settings.input,
  shapeOf: (name) => firstShape(name, instrument, own),
});

/** What the chord editor is set to. It has an instrument, tuning and capo to itself, which start as those in use. */
function chordBoard() {
  const { instrument: id, tunings, capo } = settings.chordEditor;
  const base = findInstrument(id ?? instrument.id);
  const tuning = tunings[base.id] ?? settings.tunings[base.id];
  return { ready: setUp(base, tuning, settings.materials[base.id], capo, fretsOf(base)) };
}

const chords = new ChordView(player, {
  own,
  board: chordBoard,
  choose: ({ instrument: id = chordBoard().ready.id, tuning, capo = settings.chordEditor.capo }) => changeSettings({
    chordEditor: { ...settings.chordEditor, instrument: id, capo, tunings: tuning ? { ...settings.chordEditor.tunings, [id]: tuning } : settings.chordEditor.tunings },
  }),
  tuningOptions,
  sound: () => findSound('string', chordBoard().ready),
  look: () => ({ leftHanded: settings.leftHanded }),
});

const tuningEditor = new TuningView(player, {
  own,
  current: () => instrument,
  ready: (id) => setUp(findInstrument(id), 'standard', settings.materials[id], 0, fretsOf(findInstrument(id))),
  setMaterial: (id, material) => change({ materials: { ...settings.materials, [id]: material } }),
  sound: (ready) => findSound('string', ready),
  look: () => ({ skin: settings.skin, reversed: settings.reversed, leftHanded: settings.leftHanded }),
  changed: (renamed) => {
    if (renamed) { // Whatever is tuned to it still is
      const follow = (tunings) => (tunings[renamed.instrument] === renamed.from ? { ...tunings, [renamed.instrument]: renamed.to } : tunings);
      changeSettings({ tunings: follow(settings.tunings), chordEditor: { ...settings.chordEditor, tunings: follow(settings.chordEditor.tunings) } });
    }
    showInstrument();
  },
});

/** What an instrument is strung with for a song. Classical ones are for nylon strings. */
const songMaterial = (id, genre) => (id === 'guitar' && genre === 'Classical' ? 'nylon' : settings.materials[id]);

/** The guitar that the songs are for, with the user's own strings and frets. */
const songGuitar = (genre, tuning = 'standard', capo = 0) => {
  const guitar = findInstrument('guitar');
  return setUp(guitar, tuning, songMaterial('guitar', genre), capo, fretsOf(guitar));
};

const songs = new SongView(player, {
  own,
  showing: () => settings.songBook,
  choose: (changes) => changeSettings({ songBook: { ...settings.songBook, ...changes } }),
  instrument: songGuitar,
  sound: (genre, tuning) => findSound('string', songGuitar(genre, tuning)),
  tuningOptions,
  soundOf: ({ instrument: id, tuning }, genre) => findSound('string', setUp(findInstrument(id), tuning, songMaterial(id, genre))),
  tabs: () => [
    ...(settings.tabs[instrument.id] && !isEmpty(fromText(settings.tabs[instrument.id])) ? [{ name: `In the Tab Editor Now: ${settings.tabNames[instrument.id] ?? 'Untitled'}`, label: settings.tabNames[instrument.id] ?? '', text: settings.tabs[instrument.id] }] : []),
    ...library.tabs,
  ],
  look: () => ({ leftHanded: settings.leftHanded, labels: settings.labels, skin: settings.skin, reversed: settings.reversed, fontName: settings.tabFontName }),
  metronome: {
    load: () => settings.playerMetronome,
    save: (playerMetronome) => changeSettings({ playerMetronome }),
  },
  wait: playerWait,
  zoom: () => zoomOf('songs'),
});

/** What scales are shown on. Like the chord editor, they have an instrument, tuning and capo to themselves. */
function scaleBoard() {
  const { instrument: id, tunings, capo } = settings.scales;
  const base = findInstrument(id ?? instrument.id);
  return setUp(base, tunings[base.id] ?? settings.tunings[base.id], settings.materials[base.id], capo, fretsOf(base));
}

const scaleStore = {
  own,
  board: scaleBoard,
  chosen: () => settings.scales,
  choose: ({ tuning, ...changes }) => changeSettings({
    scales: { ...settings.scales, ...changes, tunings: tuning ? { ...settings.scales.tunings, [scaleBoard().id]: tuning } : settings.scales.tunings },
  }),
  tuningOptions,
  sound: () => findSound('string', scaleBoard()),
  look: () => ({ leftHanded: settings.leftHanded, labels: settings.labels, skin: settings.skin, reversed: settings.reversed }),
};

const scaleEditor = new ScaleView(player, { ...scaleStore, zoom: () => zoomOf('scales') });

const scalePractice = new ScalePractice(player, {
  ...scaleStore,
  metronome: {
    load: () => settings.playerMetronome,
    save: (playerMetronome) => changeSettings({ playerMetronome }),
  },
  wait: playerWait,
  zoom: () => zoomOf('scale-practice'),
});

const USUAL_CHORD = 'G'; // To hear strums on
const NONE_OWN = { chords: () => [] }; // For lessons, which have the usual chords
const strumming = {
  chosen: () => settings.strumming,
  choose: (changes) => changeSettings({ strumming: { ...settings.strumming, ...changes } }),
  /** Lists the instruments, each kind of guitar by itself, and shows which is chosen. */
  showInstruments: (list) => {
    $(list).replaceChildren(...INSTRUMENTS.flatMap(({ id, name, materials }) => materials.map(({ id: material, type }) => new Option(type ? `${type} ${name}` : name, `${id}:${material}`))));
    const { id, material } = strumBoard();
    $(list).value = `${id}:${material}`;
  },
};

/** What strums are played on: the instrument chosen for them, or else the one in use. In standard tuning for the lessons, and otherwise as it is tuned. */
function strumBoard(isLesson = false) {
  const [id, material] = settings.strumming.instrument.split(':');
  const base = findInstrument(id || instrument.id);
  return setUp(base, isLesson ? 'standard' : settings.tunings[base.id], material ?? settings.materials[base.id], isLesson ? 0 : settings.capo, fretsOf(base));
}

const strumEditor = new StrumView(player, {
  own,
  ...strumming,
  chords: () => ({ own: own.chords(strumBoard().id).filter((saved) => isTuned(saved, strumBoard())).map(({ name }) => name), basic: chordsIn('basic').map(({ name }) => name), usual: USUAL_CHORD }),
  find: (text) => {
    const [chord] = text ? findChords(text) : [];
    return chord && firstShape(chord.name, strumBoard(), own) ? chord.name : null;
  },
  midisOf: (name) => (firstShape(name, strumBoard(), own) ?? firstShape(USUAL_CHORD, strumBoard(), own)).way.midis,
  sound: () => findSound('string', strumBoard()),
  metronome: {
    load: () => settings.playerMetronome,
    save: (playerMetronome) => changeSettings({ playerMetronome }),
  },
  wait: playerWait,
});

/** What the lessons have in common, kept in the settings under name. They are for a guitar in standard tuning. */
const lessonStore = (name) => ({
  chosen: () => settings[name],
  choose: (changes) => changeSettings({ [name]: { ...settings[name], ...changes } }),
  sound: () => findSound('string', songGuitar()),
  metronome: {
    load: () => settings.playerMetronome,
    save: (playerMetronome) => changeSettings({ playerMetronome }),
  },
  wait: playerWait,
});

const pickingPractice = makePicking(player, { ...lessonStore('picking'), zoom: () => zoomOf('fingerpicking') });
const strummingPractice = makeStrumming(player, {
  ...lessonStore('strumLessons'),
  strumming,
  sound: () => findSound('string', strumBoard(true)),
  wayOf: (name) => {
    const ready = strumBoard(true);
    if (ready.id !== 'guitar') return firstShape(name, ready, NONE_OWN).way;
    const way = wayTo(name);
    return { ...way, midis: way.frets.map((fret, string) => (fret === null ? null : ready.strings[string].midi + fret)) };
  },
});

for (const name of ['chords', 'tunings', 'songs', 'scales', 'strumming', 'scale-practice', 'fingerpicking', 'strumming-practice']) showZoom(name);

// Back to where it was, if another book has been opened
const before = sessionStorage.getItem('view');
sessionStorage.removeItem('view');
if (before && before !== 'home') show(before);
