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
const SETTINGS_VERSION = 2;

// Fills in anything missing or damaged.
function cleanSettings(value) {
  const { input, output, instrument, tunings, materials, frets, capo, reversed, leftHanded, skin, sound, metronome, tab, tabs, tabNames, tabTools, playerMetronome, stems, score, beats, tabInfo, tabFormat, labels, tabSize, tabFont, tabFontName, version } = value ?? {};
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
    stems: stems === true,
    score: score !== false,
    beats: beats !== false,
    tabInfo: tabInfo !== false,
    tabFormat: tabFormat === 'text' ? 'text' : 'tab',
    labels: ['notes', 'both'].includes(labels) ? labels : 'frets',
    tabSize: Number.isInteger(tabSize) && tabSize >= 50 && tabSize <= 200 ? tabSize : 100,
    tabFont: Number.isInteger(tabFont) && tabFont >= 8 && tabFont <= 24 ? tabFont : 14,
    tabFontName: typeof tabFontName === 'string' ? tabFontName : 'Roboto',
    skin: typeof skin === 'string' && version >= 2 ? skin : 'maple',
    capo: Number.isInteger(capo) && capo >= 0 && capo <= 12 ? capo : 0,
    sound: typeof sound === 'string' ? sound : 'string',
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

// ---------- The book as a file ----------

const book = () => new Book({ loadSettings, saveSettings, loadLibrary, saveLibrary }, path.join(app.getPath('userData'), 'book.json'));
const BOOKS = [{ name: 'Guitar Book', extensions: ['json'] }];
const TEXT = { name: 'Text Format, Current Tab Only', extensions: ['txt'] };

/** Shows the page afresh, as everything in it may be different. */
function startAgain() {
  player?.close();
  win.webContents.reload();
}

let chosen = null; // The file to open or write next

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

/**
 * Saves to the book's file, asking for one if there is none or as is true. As a tab
 * can be saved as text there too, that only gets a file for writeText(). Returns
 * 'book', 'text', or null if cancelled.
 */
async function saveBook(as) {
  let { file } = book();
  if (as || !file) {
    const filters = as ? [...BOOKS, TEXT] : BOOKS;
    const { canceled, filePath } = await dialog.showSaveDialog(win, { filters, defaultPath: file ?? 'my-guitar-book.json' });
    if (canceled) return null;
    if (as && path.extname(filePath).toLowerCase() === '.txt') {
      chosen = filePath;
      return 'text';
    }
    file = filePath;
  }
  book().save(file);
  return 'book';
}

/** Shows the print dialog, for a size of paper. Resolves with whether it was printed. */
const print = (_event, paper) => new Promise((resolve) => {
  win.webContents.print({ printBackground: true, pageSize: paper === 'A4' ? 'A4' : 'Letter' }, (printed) => resolve(printed));
});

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

/** The menu while one of the views is shown, or none of those in it. */
function buildMenu(shown = 'home') {
  // Only tabs can be zoomed, so these wait until there is one to be seen
  const zoom = (id, label, how) => ({ id, label, enabled: shown === 'tabs', click: () => send('zoom', how) });
  // The one being shown has a checkmark after it. Menus with checkboxes keep a wide margin on the left for theirs
  const view = (id, label) => ({ id, label: shown === id ? `${label}   ✓` : label, click: () => send(id) });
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
        { type: 'separator' },
        view('tuner', '&Tuner'),
        view('metronome', '&Metronome'),
      ],
    },
    {
      label: '&Practice',
      submenu: [
        {
          label: '&Ear Training',
          submenu: [view('ear-training', '&Live')],
        },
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
        height: 460,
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

    ipcMain.handle('book:name', () => book().name);
    ipcMain.handle('book:changed', () => book().changed);
    ipcMain.handle('book:choose', chooseFile);
    ipcMain.handle('book:open', openBook);
    ipcMain.handle('book:save', (_event, as) => saveBook(as));
    ipcMain.handle('book:close', () => {
      book().close();
      startAgain();
    });

    ipcMain.handle('book:write-text', (_event, text) => fs.writeFileSync(chosen, String(text)));
    ipcMain.handle('clipboard:read', () => clipboard.readText());
    ipcMain.handle('clipboard:write', (_event, text) => clipboard.writeText(String(text)));
    ipcMain.handle('print', print);

    ipcMain.on('view', (_event, name) => Menu.setApplicationMenu(buildMenu(name)));

    Menu.setApplicationMenu(buildMenu());
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
