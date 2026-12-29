import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, session } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Book } from './book.js';

const root = import.meta.dirname;
const { author } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const indexFile = path.join(root, 'src', 'index.html');
const isDev = process.argv.includes('--dev');

let win = null;
let player = null; // Its own window, if it is open

// ---------- Settings (a small JSON file in the user's app data folder) ----------

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

// Before version 2, the default skin and metronome were saved as if they had been
// chosen, so those are passed over in favour of the new defaults.
// Before version 3, notes could have been chosen for the strings of a tab without a way to see where, so it goes back to numbers.
const SETTINGS_VERSION = 3;

// Fills in anything missing or damaged.
function cleanSettings(value) {
  const { input, output, inputLevel, outputLevel, instrument, tunings, materials, frets, capo, reversed, leftHanded, skin, sound, metronome, tab, tabs, tabNames, tabTools, playerMetronome, chordEditor, transcriber, earLevel, earTrack, playerWait, songBook, scales, strumming, zooms, score, beats, tabInfo, tabPictures, tabLyrics, tabPima, picking, strumLessons, tabStrings, tabFormat, labels, tabSize, tabFont, tabFontName, version } = value ?? {};
  return {
    version: SETTINGS_VERSION,
    // A device is stored as { id, label }, or null for the system default
    input: cleanDevice(input),
    output: cleanDevice(output),
    instrument: typeof instrument === 'string' ? instrument : 'guitar',
    // The tuning and strings last used on each instrument, as { guitar: 'drop-d' }
    tunings: cleanChoices(tunings),
    materials: cleanChoices(materials),
    frets: Object.fromEntries(Object.entries(frets ?? {}).filter(([, number]) => Number.isInteger(number))),
    reversed: reversed === true,
    leftHanded: leftHanded === true,
    tabs: cleanTabs(tabs, tab),
    tabNames: cleanChoices(tabNames), // What those are saved as in the book, if they are
    tabTools: tabTools !== false, // Whether the controls for editing are shown
    // How tabs are drawn
    score: score !== false,
    beats: beats !== false,
    tabInfo: tabInfo !== false,
    tabPictures: tabPictures !== false, // Small ones of the chords, over them
    tabLyrics: tabLyrics !== false,
    tabPima: tabPima !== false, // The fingers of the picking hand
    tabStrings: tabStrings !== false, // The tab itself. Without it there is only the score
    tabFormat: tabFormat === 'text' ? 'text' : 'tab',
    labels: version >= 3 && ['notes', 'both'].includes(labels) ? labels : 'frets',
    tabSize: Number.isInteger(tabSize) && tabSize >= 50 && tabSize <= 200 ? tabSize : 100,
    tabFont: Number.isInteger(tabFont) && tabFont >= 8 && tabFont <= 24 ? tabFont : 14,
    tabFontName: typeof tabFontName === 'string' ? tabFontName : 'Roboto',
    skin: typeof skin !== 'string' || !(version >= 2) ? 'maple' : skin === 'plain' ? 'black-and-white' : skin, // Which there once was
    inputLevel: Number.isFinite(inputLevel) && inputLevel >= 0 && inputLevel <= 200 ? inputLevel : 100,
    outputLevel: Number.isFinite(outputLevel) && outputLevel >= 0 && outputLevel <= 100 ? outputLevel : 100,
    capo: Number.isInteger(capo) && capo >= 0 && capo <= 24 ? capo : 0,
    sound: typeof sound === 'string' ? sound : 'string',
    chordEditor: { // Has an instrument, tunings and a capo to itself, as it is for looking around
      instrument: typeof chordEditor?.instrument === 'string' ? chordEditor.instrument : null,
      tunings: cleanChoices(chordEditor?.tunings),
      capo: Number.isInteger(chordEditor?.capo) && chordEditor.capo >= 0 && chordEditor.capo <= 24 ? chordEditor.capo : 0,
    },
    // There used to be a transcriber. What was in it is put in the book, once
    ...(typeof transcriber?.text === 'string' && transcriber.text && !transcriber.name ? { transcriber: { text: transcriber.text } } : {}),
    earLevel: Number.isInteger(earLevel) && earLevel >= 1 && earLevel <= 10 ? earLevel : 1,
    earTrack: typeof earTrack === 'string' ? earTrack : 'ear-notes', // The one opened last
    songBook: { // What is shown of a song
      version: ['simple', 'intermediate', 'hard'].includes(songBook?.version) ? songBook.version : 'simple',
      info: songBook?.info !== false, // Who wrote it, and how it is set up
      beats: songBook?.beats === true,
      text: songBook?.text === true, // The tab in text format
      tab: songBook?.tab !== false,
      score: songBook?.score !== false,
      lyrics: songBook?.lyrics !== false,
      pima: songBook?.pima !== false,
      hearChords: songBook?.hearChords === true, // Strummed
      chords: songBook?.chords !== false, // Small pictures of them, under their names
      labels: ['notes', 'both'].includes(songBook?.labels) ? songBook.labels : 'frets', // On the strings
      scoreFirst: songBook?.scoreFirst !== false, // The score over the tab
      scroll: ![false, 'off'].includes(songBook?.scroll), // While it plays. It used to have a name
    },
    scales: { // For the scale editor, and practice with scales
      instrument: typeof scales?.instrument === 'string' ? scales.instrument : null, // As in use, unless another is chosen there
      tunings: cleanChoices(scales?.tunings),
      scale: typeof scales?.scale === 'string' ? scales.scale : 'pentatonic-minor-pentatonic',
      root: Number.isInteger(scales?.root) && scales.root >= 0 && scales.root < 12 ? scales.root : 9,
      position: typeof scales?.position === 'string' ? scales.position : 'all',
      label: scales?.label === 'degrees' ? 'degrees' : 'notes',
      capo: Number.isInteger(scales?.capo) && scales.capo >= 0 && scales.capo <= 12 ? scales.capo : 0,
      rhythm: ['1', '2', '3', '4'].includes(scales?.rhythm) ? scales.rhythm : '2',
      strings: typeof scales?.strings === 'string' ? scales.strings : 'all', // Which to practice on, such as '0-1'
      each: Number.isInteger(scales?.each) && scales.each >= 0 && scales.each <= 24 ? scales.each : 0, // Notes on each string, or 0 for any
      bpm: Number.isInteger(scales?.bpm) && scales.bpm >= 30 && scales.bpm <= 250 ? scales.bpm : 80,
      show: {
        ...Object.fromEntries(['info', 'board', 'tab', 'score'].map((part) => [part, scales?.show?.[part] !== false])),
        beats: scales?.show?.beats === true, text: scales?.show?.text === true,
      },
      labels: ['notes', 'both'].includes(scales?.labels) ? scales.labels : 'frets', // On the strings of the tab
    },
    strumming: { // For the strum editor, and practice with strumming
      pattern: typeof strumming?.pattern === 'string' ? strumming.pattern : '',
      notation: strumming?.notation === 'signs' ? 'signs' : 'arrows',
      voice: typeof strumming?.voice === 'string' ? strumming.voice : '', // That says the strokes. It used to be '' for none
      speaks: typeof strumming?.speaks === 'boolean' ? strumming.speaks : Boolean(strumming?.voice), // Whether it does
      instrument: typeof strumming?.instrument === 'string' ? strumming.instrument : '', // To hear it on, as 'guitar:nylon', or '' for the one in use
      and: strumming?.and === true, // Whether it also says it where there is no stroke
      count: strumming?.count !== false, // The beats under it
      chord: typeof strumming?.chord === 'string' ? strumming.chord : '', // To hear it on, or '' for the usual one
    },
    picking: { // Practice with fingerpicking
      lesson: typeof picking?.lesson === 'string' ? picking.lesson : '',
      path: typeof picking?.path === 'string' ? picking.path : '', // How many fingers, or '' for all lessons
      show: {
        ...Object.fromEntries(['chords', 'info', 'pima', 'score', 'tab'].map((part) => [part, picking?.show?.[part] !== false])),
        beats: picking?.show?.beats === true, text: picking?.show?.text === true,
      },
      labels: ['notes', 'both'].includes(picking?.labels) ? picking.labels : 'frets',
    },
    strumLessons: { // Practice with strumming. How it is written and said is as in the strum editor
      lesson: typeof strumLessons?.lesson === 'string' ? strumLessons.lesson : '',
      show: { chords: strumLessons?.show?.chords !== false, info: strumLessons?.show?.info !== false },
    },
    zooms: Object.fromEntries(Object.entries(zooms ?? {}).filter(([, zoom]) => Number.isInteger(zoom) && zoom >= 50 && zoom <= 200)), // In percent, by view
    playerWait: { // Before the player starts
      count: Number.isInteger(playerWait?.count) && playerWait.count >= 0 && playerWait.count <= 60 ? playerWait.count : 0,
      unit: playerWait?.unit === 'seconds' ? 'seconds' : 'beats',
    },
    playerMetronome, // Checked in metronome-panel.js
    metronome: cleanMetronome(metronome, version), // Checked further in metronome-view.js
  };
}

function cleanMetronome(value, version) {
  const metronome = value && typeof value === 'object' ? value : {};
  return version >= 2 ? metronome : { ...metronome, face: undefined };
}

/** The tab being worked on for each instrument, as text. There used to be only one, old. */
function cleanTabs(value, old) {
  const instrument = /^Instrument: (\w+)/.exec(old)?.[1].toLowerCase();
  return { ...(instrument && { [instrument]: old }), ...cleanChoices(value) };
}

function cleanChoices(value) {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([, id]) => typeof id === 'string'));
}

function cleanDevice(value) {
  if (!value || typeof value.id !== 'string' || !value.id) return null;
  return { id: value.id, label: String(value.label ?? '') };
}

function loadSettings() {
  try {
    return cleanSettings(JSON.parse(fs.readFileSync(settingsFile(), 'utf8')));
  } catch {
    return cleanSettings(null); // First run, or an unreadable file
  }
}

function saveSettings(settings) {
  fs.writeFileSync(settingsFile(), JSON.stringify(cleanSettings(settings), null, 2));
}

// ---------- The book (another file beside the settings) ----------

const libraryFile = () => path.join(app.getPath('userData'), 'tabs.json');

/** The tabs saved in the book, as a list of { name, text }. */
function loadLibrary() {
  if (!fs.existsSync(libraryFile())) return [];
  try {
    return JSON.parse(fs.readFileSync(libraryFile(), 'utf8'))
      .filter((tab) => typeof tab?.name === 'string' && typeof tab.text === 'string');
  } catch {
    // Kept, rather than written over by the next tab saved
    fs.renameSync(libraryFile(), `${libraryFile()}.${Date.now()}.damaged`);
    return [];
  }
}

/** Written beside the old file first, so that nothing is lost if it is cut short. */
function saveLibrary(tabs) {
  const file = `${libraryFile()}.new`;
  fs.writeFileSync(file, JSON.stringify(tabs, null, 2));
  fs.renameSync(file, libraryFile());
}

// ---------- What the user has made ----------

const ownFile = () => path.join(app.getPath('userData'), 'custom.json');

/** As { tunings, chords, songs, added, scales, progressions, strums }, checked further in own.js. */
function loadOwn() {
  if (!fs.existsSync(ownFile())) return {};
  try {
    return JSON.parse(fs.readFileSync(ownFile(), 'utf8'));
  } catch {
    fs.renameSync(ownFile(), `${ownFile()}.${Date.now()}.damaged`);
    return {};
  }
}

function saveOwn(own) {
  const file = `${ownFile()}.new`;
  fs.writeFileSync(file, JSON.stringify(own, null, 2));
  fs.renameSync(file, ownFile());
}

// ---------- The book as a file ----------

const book = () => new Book({ loadSettings, saveSettings, loadLibrary, saveLibrary }, path.join(app.getPath('userData'), 'book.json'));
const BOOKS = [{ name: 'Guitar Book', extensions: ['json'] }];

/** Shows the page afresh, as everything in it may be different. */
function startAgain() {
  player?.close();
  win.webContents.reload();
}

let chosen = null; // The file to open next

/**
 * Lets the user choose a file to open: a book, or a tab as text. Returns null if
 * cancelled, or { name, text }, text being null for a book. That is then for openBook().
 */
async function chooseFile() {
  const filters = [{ name: 'Guitar Book or Text Format', extensions: ['json', 'txt'] }];
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters, properties: ['openFile'] });
  if (canceled) return null;
  [chosen] = filePaths;
  const { name, ext } = path.parse(chosen);
  return { name, text: ext.toLowerCase() === '.json' ? null : fs.readFileSync(chosen, 'utf8') };
}

/** Opens the book chosen. Returns false if the file is something else. */
function openBook() {
  try {
    book().open(chosen);
  } catch {
    return false;
  }
  startAgain();
  return true;
}

/** Saves to the book's file, asking for one if there is none or as is true. Returns whether it was, rather than cancelled. */
async function saveBook(as) {
  let { file } = book();
  if (as || !file) {
    const { canceled, filePath } = await dialog.showSaveDialog(win, { filters: BOOKS, defaultPath: file ?? 'my-guitar-book.json' });
    if (canceled) return false;
    file = path.extname(filePath).toLowerCase() === '.json' ? filePath : `${filePath}.json`;
  }
  book().save(file);
  return true;
}

/** Shows the print dialog, for a size of paper. Resolves with whether it was printed. */
const print = (_event, paper) => new Promise((resolve) => {
  win.webContents.print({ printBackground: true, pageSize: paper === 'A4' ? 'A4' : 'Letter' }, (printed) => resolve(printed));
});

const EXPORTS = { pdf: 'PDF', docx: 'Word Document' };

/**
 * Asks for a file, and writes what is on the paper to it: content is the size of paper for a PDF, and otherwise
 * the bytes of the file. Resolves with whether it was written.
 */
async function exportFile(_event, kind, name, content) {
  if (!Object.hasOwn(EXPORTS, kind)) return false;
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: `${String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim() || 'Untitled'}.${kind}`, filters: [{ name: EXPORTS[kind], extensions: [kind] }],
  });
  if (canceled) return false;
  const bytes = kind === 'pdf' ? await win.webContents.printToPDF({ printBackground: true, pageSize: content === 'A4' ? 'A4' : 'Letter', margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 } }) : content;
  fs.writeFileSync(filePath, bytes);
  return true;
}

// ---------- Menu ----------

const send = (command, value) => win?.webContents.send('command', command, value);

function showAbout() {
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'About',
    message: app.getName(),
    detail: `Version ${app.getVersion()}\nCreated by ${author}`,
    buttons: ['OK'],
  });
}

const ZOOMED = ['tabs', 'chords', 'tunings', 'scales', 'strumming', 'songs', 'scale-practice', 'fingerpicking', 'strumming-practice']; // Views that can be made larger and smaller

/** The menu while one of the views is shown, or none of those in it. */
function buildMenu(shown = 'home') {
  const zoom = (id, label, how) => ({ id, label, enabled: ZOOMED.includes(shown), click: () => send('zoom', how) });
  const view = (id, label) => ({ id, label, enabled: shown !== id, click: () => send(id) });
  return Menu.buildFromTemplate([
    {
      label: '&File',
      submenu: [
        { id: 'book-open', label: '&Open', click: () => send('book-open') },
        { id: 'book-close', label: '&Close', click: () => send('book-close') },
        { id: 'book-save', label: '&Save', click: () => send('book-save') },
        { id: 'book-save-as', label: 'Save &As', click: () => send('book-save-as') },
        { type: 'separator' },
        { id: 'settings', label: 'Se&ttings', click: () => send('settings') },
        { type: 'separator' },
        { id: 'exit', label: 'E&xit', click: () => app.quit() },
      ],
    },
    {
      label: '&View',
      submenu: [
        zoom('zoom-in', 'Zoom &In +', 'in'),
        zoom('zoom-out', 'Zoom &Out −', 'out'),
      ],
    },
    {
      label: '&Tools',
      submenu: [
        view('tabs', 'Tab &Editor'),
        view('chords', '&Chord Editor'),
        view('scales', '&Scale Editor'),
        view('strumming', 'St&rum Editor'),
        view('tunings', 'T&uning Editor'),
        { type: 'separator' },
        view('tuner', '&Tuner'),
        view('metronome', '&Metronome'),
      ],
    },
    {
      label: '&Practice',
      submenu: [
        view('songs', '&Songs'),
        view('scale-practice', 'S&cales'),
        view('fingerpicking', '&Fingerpicking'),
        view('strumming-practice', 'St&rumming'),
        view('ear-training', '&Ear Training'),
      ],
    },
    {
      label: '&Help',
      submenu: [
        { id: 'help', label: '&How to Read Tabs', click: () => send('help') },
        { type: 'separator' },
        { id: 'about', label: '&About', click: showAbout },
      ],
    },
  ]);
}

// ---------- Window ----------

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 760,
    minHeight: 560,
    useContentSize: true,
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      preload: path.join(root, 'preload.cjs'),
      backgroundThrottling: false, // Keeps the metronome going while minimised
      spellcheck: false, // Would download dictionaries
      // The tuner is opened from the native menu, which Chromium does not
      // count as a click in the page, so audio must be allowed to start.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.once('ready-to-show', () => win.show());
  // A click with the right button on anything that is typed in, such as a name
  win.webContents.on('context-menu', (_event, { isEditable, editFlags }) => {
    if (!isEditable) return;
    Menu.buildFromTemplate([
      { role: 'cut', enabled: editFlags.canCut }, { role: 'copy', enabled: editFlags.canCopy }, { role: 'paste', enabled: editFlags.canPaste },
    ]).popup({ window: win });
  });
  win.on('closed', () => { win = null; });
  // The page opens one window of its own, for the player. See player-window.js
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url !== 'about:blank' || frameName !== 'player') return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        parent: win, // Stays in front of it
        title: 'Player',
        width: 700,
        height: 510,
        useContentSize: true,
        resizable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        backgroundColor: '#ffffff',
      },
    };
  });
  win.webContents.on('did-create-window', (window) => {
    player = window;
    window.removeMenu();
    window.on('closed', () => { player = null; });
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.loadURL(pathToFileURL(indexFile).href);
  if (isDev) win.webContents.openDevTools({ mode: 'detach' });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });

  app.whenReady().then(() => {
    // Only audio is ever needed: the microphone, and choosing an output.
    const allowed = new Set(['media', 'speaker-selection']);
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
    session.defaultSession.setPermissionRequestHandler((_wc, permission, done, details) => {
      done(allowed.has(permission) && !details.mediaTypes?.includes('video'));
    });

    ipcMain.handle('settings:load', loadSettings);
    ipcMain.handle('settings:save', (_event, settings) => saveSettings(settings));

    ipcMain.handle('library:load', loadLibrary);
    ipcMain.handle('library:save', (_event, tabs) => saveLibrary(tabs));

    ipcMain.handle('own:load', loadOwn);
    ipcMain.handle('own:save', (_event, own) => saveOwn(own));

    ipcMain.handle('book:name', () => book().name);
    ipcMain.handle('book:changed', () => book().changed);
    ipcMain.handle('book:choose', chooseFile);
    ipcMain.handle('book:open', openBook);
    ipcMain.handle('book:save', (_event, as) => saveBook(as));
    ipcMain.handle('book:close', () => {
      book().close();
      startAgain();
    });

    ipcMain.handle('clipboard:read', () => clipboard.readText());
    ipcMain.handle('clipboard:write', (_event, text) => clipboard.writeText(String(text)));
    ipcMain.handle('print', print);
    ipcMain.handle('export', exportFile);

    ipcMain.on('view', (_event, name) => Menu.setApplicationMenu(buildMenu(name)));

    Menu.setApplicationMenu(buildMenu());
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
