// The box where the user begins a song, or changes what is known about one: its name, author, genre, words, key, time
// signature and tuning, and the tabs that each of its versions has.

import { VERSIONS } from './arrange.js';
import { KEYS, keyName } from './key.js';
import { blankTab, textOf } from './my-songs.js';
import { SONG_NAME, cleanName } from './own.js';
import { SIGNATURES } from './tab.js';
import { ICONS, picture } from './toolbar.js';

const $ = (id) => document.getElementById(id);

const EMPTY = 'empty'; // To add, rather than one from the tab editor

/** A row for a tab of the song: what it is called, which version it is of, and a button that takes it out. */
function makeRow({ version, name, text }, onChange) {
  const row = Object.assign(document.createElement('div'), { className: 'details-tab' });
  const field = Object.assign(document.createElement('input'), { type: 'text', value: name, maxLength: SONG_NAME, spellcheck: false, autocomplete: 'off', ariaLabel: 'Tab Name' });
  const select = Object.assign(document.createElement('select'), { ariaLabel: 'Version' });
  select.append(...VERSIONS.map(({ id, name: called }) => new Option(called, id)));
  select.value = version;
  const remove = Object.assign(document.createElement('button'), { type: 'button', title: 'Remove Tab', ariaLabel: 'Remove Tab' });
  remove.append(picture(ICONS.remove[1]));
  remove.addEventListener('click', () => {
    row.remove();
    onChange();
  });
  select.addEventListener('change', onChange);
  row.append(field, select, remove);
  return { row, read: () => ({ version: select.value, name: cleanName(field.value, SONG_NAME), text }) };
}

/**
 * Asks for the details of a song. added is the one to change, as from own.added, or null for a new one; genres are those
 * to suggest; tabs, as { name, text }, those that can be added to it; version the one to start with; tunings the options for that, and
 * tuned whether it can be changed. Resolves with a new song, or what is another than before, with changes, { key, signature, tuning }, those
 * of them that were changed, or with null if it was closed.
 */
export function askSong({ added, genres = [], tabs = [], version, tunings, tuned = true }) {
  const dialog = $('song-details');
  $('details-title').textContent = added ? 'Edit Song' : 'New Song';
  $('details-name').value = added?.name ?? '';
  $('details-by').value = added?.by ?? '';
  $('details-genre').value = added?.genre ?? '';
  $('details-lyrics').value = added?.lyrics ?? '';
  $('details-genres').replaceChildren(...genres.map((name) => new Option(name)));
  $('details-genre-field').hidden = $('details-more').hidden = !added;
  $('details-versions').hidden = Boolean(added);
  for (const radio of document.getElementsByName('details-version')) radio.checked = radio.value === version;
  $('details-key').replaceChildren(new Option('None', ''), ...KEYS.map(({ id }) => new Option(keyName(id), id)));
  $('details-signature').replaceChildren(new Option('None', ''), ...SIGNATURES.map((id) => new Option(id)));
  $('details-tuning').replaceChildren(...tunings);
  $('details-tuning').disabled = !tuned;
  const settings = { key: added?.key ?? '', signature: added?.signature ?? '4/4', tuning: added?.tuning ?? 'standard' };
  for (const [part, value] of Object.entries(settings)) $(`details-${part}`).value = value;

  const update = () => { $('details-save').disabled = !cleanName($('details-name').value, SONG_NAME); };
  const list = $('details-tabs');
  let rows = [];
  // Tabs that have no name are called by their number in their version
  const showNames = () => {
    rows = rows.filter(({ row }) => row.isConnected);
    const counts = {};
    for (const { row, read } of rows) {
      const { version: of } = read();
      counts[of] = (counts[of] ?? 0) + 1;
      row.querySelector('input').placeholder = `Tab ${counts[of]}`;
    }
  };
  const add = (tab) => {
    const made = makeRow(tab, showNames);
    rows.push(made);
    list.append(made.row);
    return made.row;
  };
  list.replaceChildren();
  for (const tab of added?.tabs ?? []) add(tab);
  showNames();
  const adding = $('details-add');
  adding.replaceChildren(new Option('', ''), new Option('Empty Tab', EMPTY), ...tabs.map(({ name }, i) => new Option(name, i)));
  adding.onchange = () => {
    const chosen = adding.value;
    adding.value = '';
    if (!chosen) return;
    const now = { key: $('details-key').value, signature: $('details-signature').value, tuning: $('details-tuning').value };
    const row = add({ version, name: '', ...(chosen === EMPTY ? { text: textOf(blankTab(now)) } : { name: tabs[chosen].label ?? tabs[chosen].name, text: tabs[chosen].text }) });
    showNames();
    row.querySelector('select').focus();
    row.scrollIntoView({ block: 'nearest' });
  };
  dialog.oninput = update;
  update();
  dialog.returnValue = '';
  dialog.showModal();
  $('details-name').focus();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      if (dialog.returnValue !== 'save') {
        resolve(null);
        return;
      }
      const details = { name: cleanName($('details-name').value, SONG_NAME), by: cleanName($('details-by').value, SONG_NAME) };
      const chosen = Object.fromEntries(Object.keys(settings).map((part) => [part, $(`details-${part}`).value]));
      if (!added) {
        resolve({ ...details, genre: 'Other', lyrics: '', ...chosen, version: document.querySelector('[name="details-version"]:checked')?.value ?? version, tabs: [] });
        return;
      }
      resolve({
        ...details, genre: cleanName($('details-genre').value, SONG_NAME) || 'Other', lyrics: $('details-lyrics').value, tabs: rows.map(({ read }) => read()),
        changes: Object.fromEntries(Object.entries(chosen).filter(([part, value]) => value !== settings[part])),
      });
    }, { once: true });
  });
}
