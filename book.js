// The book as a file: every tab, and everything else that is remembered, as JSON.
// The app keeps the book it is working on by itself. A file is a copy of it.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fromText, isEmpty } from './src/tab.js';

const FORMAT = 'guitar-book';

const read = (text) => {
  try {
    return fromText(text);
  } catch {
    return null;
  }
};
const summary = (content) => crypto.createHash('sha256').update(content).digest('hex');

export class Book {
  #keeper;
  #stateFile;

  /**
   * keeper has loadSettings(), saveSettings(settings), loadLibrary() and
   * saveLibrary(tabs). stateFile is where to remember which file is in use.
   */
  constructor(keeper, stateFile) {
    this.#keeper = keeper;
    this.#stateFile = stateFile;
  }

  /** The file in use, as { file, summary } with what was in it, or nothing. */
  get #state() {
    try {
      return JSON.parse(fs.readFileSync(this.#stateFile, 'utf8'));
    } catch {
      return {};
    }
  }

  set #state(state) {
    fs.writeFileSync(this.#stateFile, JSON.stringify(state));
  }

  get file() {
    return this.#state.file ?? null;
  }

  get name() {
    return this.file ? path.basename(this.file, path.extname(this.file)) : null;
  }

  /** Everything, as the text of a file. The sound devices belong to the computer, so they stay out. */
  get #content() {
    const { input, output, ...settings } = this.#keeper.loadSettings();
    return JSON.stringify({ format: FORMAT, version: 1, tabs: this.#keeper.loadLibrary(), settings }, null, 2);
  }

  /** Whether anything would be lost by going on to another. */
  get changed() {
    const { file, summary: saved } = this.#state;
    if (file) return summary(this.#content) !== saved;
    if (this.#keeper.loadLibrary().length) return true;
    const { tabs, transcriber } = this.#keeper.loadSettings();
    return [...Object.values(tabs), transcriber?.text].some((text) => {
      const tab = read(text);
      return tab && !isEmpty(tab);
    });
  }

  save(file) {
    const content = this.#content;
    fs.writeFileSync(`${file}.new`, content);
    fs.renameSync(`${file}.new`, file);
    this.#state = { file, summary: summary(content) };
  }

  /** Takes up a book from a file. Throws if it is something else. */
  open(file) {
    const { format, tabs, settings } = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (format !== FORMAT || !Array.isArray(tabs)) throw new Error('Not a book');
    const { input, output } = this.#keeper.loadSettings();
    this.#keeper.saveSettings({ ...settings, input, output });
    this.#keeper.saveLibrary(tabs.filter((tab) => typeof tab?.name === 'string' && typeof tab.text === 'string' && read(tab.text)));
    this.#state = { file, summary: summary(this.#content) };
  }

  /** Starts an empty book. How things are set stays. */
  close() {
    const settings = this.#keeper.loadSettings();
    this.#keeper.saveSettings({ ...settings, tabs: {}, tabNames: {}, transcriber: { ...settings.transcriber, text: '', name: null } });
    this.#keeper.saveLibrary([]);
    this.#state = {};
  }
}
