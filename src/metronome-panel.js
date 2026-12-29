// The metronome in the player: whether it plays along, how it sounds and counts, and a
// small picture of it.

import { DEFAULT_FACE, FACES } from './faces.js';
import { ACCENTS, METERS, PARTS, defaultAccents, meterFor } from './metronome.js';

const AS_TAB = 'tab'; // Counts as the tab's signature says, or as 4/4 if it has none

export class MetronomePanel {
  #clicker;
  #store;
  #parts = {};
  #settings; // { on, face, meter, accents, parts, volume }. accents is kept for each meter
  #signature = '';
  #beat = null; // The one being heard
  #now;
  #fieldsets;
  #picture = null; // One of FACES
  #bpm = 100;
  #running = false;
  #onShow = () => {};
  #frame = null; // { window, id } of the next one to be drawn

  /** store has load() and save(settings). now() is where the metronome is, as TabPlayer has it. */
  constructor(container, clicker, store, now) {
    this.#now = now;
    this.#clicker = clicker;
    this.#store = store;
    this.#settings = MetronomePanel.#clean(store.load());
    container.innerHTML = `
      <div class="small-face" data-part="picture"></div>
      <div class="with-face-controls">
        <div>
          <label class="tick"><input type="checkbox" data-part="on"> Metronome</label>
          <fieldset>
            <label>Style <select data-part="face"></select></label>
            <label>Volume <input type="range" data-part="volume" min="0" max="100" step="1"></label>
          </fieldset>
        </div>
        <fieldset>
          <label>Signature <select data-part="meter"></select></label>
          <label>Subdivisions <select data-part="parts"></select></label>
        </fieldset>
        <fieldset><div class="beats" data-part="beats" role="group" aria-label="Beats in the bar"></div></fieldset>
      </div>`;
    this.#fieldsets = container.querySelectorAll('fieldset');
    for (const part of container.querySelectorAll('[data-part]')) this.#parts[part.dataset.part] = part;
    const { on, face, meter, parts, beats, volume } = this.#parts;
    face.append(...FACES.map(({ id, name }) => new Option(name, id)));
    meter.append(new Option('Same as Tab', AS_TAB), ...METERS.map(({ id }) => new Option(id, id)));
    parts.append(...PARTS.map(([value, name]) => new Option(name, value)));
    on.addEventListener('change', () => this.#change({ on: on.checked }));
    face.addEventListener('change', () => this.#change({ face: face.value }));
    meter.addEventListener('change', () => this.#change({ meter: meter.value }));
    parts.addEventListener('change', () => this.#change({ parts: Number(parts.value) }));
    volume.addEventListener('input', () => this.#change({ volume: Number(volume.value) }));
    beats.addEventListener('click', ({ target }) => {
      const beat = [...beats.children].indexOf(target);
      if (beat >= 0) this.#nextAccent(beat);
    });
    this.#show();
  }

  /** Fills in anything missing or no longer known. */
  static #clean(saved) {
    const { on, face, meter, accents, parts, volume } = saved ?? {};
    return {
      on: on === true,
      face: FACES.some((f) => f.id === face) ? face : DEFAULT_FACE,
      meter: METERS.some(({ id }) => id === meter) ? meter : AS_TAB,
      accents: accents && typeof accents === 'object' ? accents : {},
      parts: PARTS.some(([value]) => value === parts) ? parts : 1,
      volume: volume >= 0 && volume <= 100 ? volume : 80, // Percent
    };
  }

  /** Has onShow(on) called now, and whenever it may have been turned on or off. */
  watch(onShow) {
    this.#onShow = onShow;
    onShow(this.#settings.on);
  }

  toggle() {
    this.#change({ on: !this.#settings.on });
  }

  /** Takes over what was changed in another player, which has the same. */
  follow() {
    const settings = MetronomePanel.#clean(this.#store.load());
    if (JSON.stringify(settings) === JSON.stringify(this.#settings)) return;
    this.#settings = settings;
    this.#show();
  }

  /** The signature of the tab, or '' if it has none. */
  set signature(signature) {
    if (signature === this.#signature) return;
    this.#signature = signature;
    this.#show();
  }

  /** The speed to show, in beats per minute. */
  set bpm(bpm) {
    this.#bpm = bpm;
    if (!this.#running) this.#draw();
  }

  /** Whether the tab is being played, which the picture then moves to. */
  set running(running) {
    this.#running = running;
    this.#draw();
  }

  /** Draws the picture at this moment, and goes on for as long as it moves. */
  #draw = () => {
    this.#frame?.window.cancelAnimationFrame(this.#frame.id);
    this.#frame = null;
    const { on, parts } = this.#settings;
    const moment = on && this.#running ? this.#now() : null;
    const accents = this.#accents;
    const beat = moment && moment.beat % accents.length; // The signature may have just changed
    const nextBeat = moment && (beat + 1) % accents.length;
    this.#picture.show(moment && { ...moment, beat, parts, accent: accents[beat], nextBeat, nextAccent: accents[nextBeat] }, this.#bpm);
    if (!on || !this.#running) return;
    const window = this.#parts.picture.ownerDocument.defaultView; // The player's own, while it is open
    this.#frame = { window, id: window.requestAnimationFrame(this.#draw) };
  };

  /** How to play along, as TabPlayer needs it, or null if it is off. */
  get pattern() {
    if (!this.#settings.on) return null;
    const [, unit] = this.#meter.id.split('/').map(Number);
    return { unit: 4 / unit, parts: this.#settings.parts, accents: this.#accents };
  }

  /** Shows the beat being heard, or none if beat is null. */
  showBeat(beat) {
    this.#beat = beat;
    [...this.#parts.beats.children].forEach((button, i) => button.classList.toggle('now', i === beat));
  }

  get #meter() {
    const { meter } = this.#settings;
    return meterFor(meter === AS_TAB ? this.#signature || '4/4' : meter);
  }

  get #accents() {
    const { id, beats } = this.#meter;
    const kept = this.#settings.accents[id];
    const good = Array.isArray(kept) && kept.length === beats && kept.every((accent) => ACCENTS.includes(accent));
    return good ? kept : defaultAccents(this.#meter);
  }

  #nextAccent(beat) {
    const accents = [...this.#accents];
    accents[beat] = ACCENTS[(ACCENTS.indexOf(accents[beat]) + 1) % ACCENTS.length];
    this.#change({ accents: { ...this.#settings.accents, [this.#meter.id]: accents } });
  }

  #change(changes) {
    this.#settings = { ...this.#settings, ...changes };
    this.#store.save(this.#settings);
    if (!this.#settings.on) {
      this.#clicker.stop();
      this.#beat = null;
    }
    this.#show();
  }

  #show() {
    const { on, face, meter, parts, volume } = this.#settings;
    const { Face } = FACES.find((f) => f.id === face);
    this.#clicker.setSound(Face.sound).catch(() => {}); // Then it is only silent
    this.#clicker.volume = volume / 100;
    this.#parts.on.checked = on;
    this.#onShow(on);
    for (const fieldset of this.#fieldsets) fieldset.disabled = !on;
    this.#parts.picture.classList.toggle('off', !on);
    if (!(this.#picture instanceof Face)) {
      this.#parts.picture.replaceChildren();
      this.#picture = new Face(this.#parts.picture);
    }
    this.#parts.face.value = face;
    this.#parts.meter.value = meter;
    this.#parts.parts.value = parts;
    this.#parts.volume.value = volume;
    this.#parts.beats.replaceChildren(...this.#accents.map((accent, i) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'beat', textContent: i + 1, title: accent[0].toUpperCase() + accent.slice(1) });
      button.dataset.accent = accent;
      button.setAttribute('aria-label', `Beat ${i + 1}, ${accent}`);
      return button;
    }));
    this.showBeat(this.#beat);
    this.#draw();
  }
}
