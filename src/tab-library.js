const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** The tabs saved in the book, each with a name of its own. */
export class TabLibrary {
  #tabs;
  #write;

  /** tabs is a list of { name, text }. write(tabs) keeps it, and may fail. */
  constructor(tabs, write) {
    this.#tabs = tabs;
    this.#write = write;
  }

  /** All of them, by name. */
  get tabs() {
    return this.#tabs.toSorted((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }

  /** The tab with a name, in capitals or not, or null. */
  find(name) {
    return this.#tabs.find((tab) => same(tab.name, name)) ?? null;
  }

  /** Saves a tab, in place of any that has the name already. */
  save(name, text) {
    return this.#change([...this.#without(name), { name, text }]);
  }

  rename(from, to) {
    const { text } = this.find(from);
    return this.#change([...this.#tabs.filter((tab) => !same(tab.name, from) && !same(tab.name, to)), { name: to, text }]);
  }

  remove(name) {
    return this.#change(this.#without(name));
  }

  #without = (name) => this.#tabs.filter((tab) => !same(tab.name, name));

  async #change(tabs) {
    await this.#write(tabs);
    this.#tabs = tabs;
  }
}
