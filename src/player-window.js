/**
 * A small window for the player. Its controls are part of this page and only move
 * there while it is open, so they go on working the same whether it is or not.
 */
export class PlayerWindow {
  #controls;
  #home;
  #events;
  #window = null;

  /** events has onSpace(), for the space bar pressed there, and onClose(). */
  constructor(controls, events) {
    this.#controls = controls;
    this.#home = controls.parentNode;
    this.#events = events;
  }

  /** Opens it, or brings it to the front. */
  open() {
    if (this.#window) {
      this.#window.focus();
      return;
    }
    this.#window = window.open('', 'player');
    const { document: page } = this.#window;
    page.title = 'Player';
    page.documentElement.lang = 'en';
    page.head.append(Object.assign(page.createElement('link'), { rel: 'stylesheet', href: new URL('style.css', document.baseURI).href }));
    page.body.className = 'player';
    page.body.append(this.#controls);
    // As in the main window, the space bar must not also press a button
    for (const type of ['keydown', 'keyup']) {
      this.#window.addEventListener(type, (event) => {
        if (event.code !== 'Space') return;
        event.preventDefault();
        if (type === 'keydown' && !event.repeat) this.#events.onSpace();
      }, { capture: true });
    }
    this.#window.addEventListener('pagehide', () => this.#closed());
  }

  close() {
    this.#window?.close();
  }

  #closed() {
    if (!this.#window) return;
    this.#window = null;
    this.#home.append(this.#controls);
    this.#events.onClose();
  }
}
