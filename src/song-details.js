// The box where the user adds a song, or changes what is known about one: its name, author, genre, words, and the tab
// for each of its versions.

import { VERSIONS } from './arrange.js';
import { SONG_NAME, cleanName } from './own.js';

const $ = (id) => document.getElementById(id);

const KEEP = 'keep'; // A version that stays as it is

/**
 * Asks for the details of a song. added is the one to change, as from own.added, or null for a new one; genres are those
 * to suggest; and tabs, as { name, text }, those that a version can be. Resolves with the song, or null if it was closed.
 */
export function askSong({ added, genres, tabs }) {
  const dialog = $('song-details');
  $('details-title').textContent = added ? 'Edit Song' : 'New Song';
  $('details-name').value = added?.name ?? '';
  $('details-by').value = added?.by ?? '';
  $('details-genre').value = added?.genre ?? '';
  $('details-lyrics').value = added?.lyrics ?? '';
  $('details-genres').replaceChildren(...genres.map((name) => new Option(name)));
  const none = !tabs.length && !added;
  $('details-message').textContent = none ? 'Make a tab in the Tab Editor first. A song needs one for each version.' : '';
  const selects = VERSIONS.map(({ id }) => {
    const select = $(`details-${id}`);
    select.replaceChildren(new Option('None', ''), ...(added?.tabs[id] ? [new Option('As It Is', KEEP)] : []), ...tabs.map(({ name }, i) => new Option(name, i)));
    select.value = added?.tabs[id] ? KEEP : '';
    return [id, select];
  });
  const update = () => { $('details-save').disabled = !cleanName($('details-name').value, SONG_NAME) || selects.every(([, select]) => !select.value); };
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
      resolve({
        name: cleanName($('details-name').value, SONG_NAME), by: cleanName($('details-by').value, SONG_NAME),
        genre: cleanName($('details-genre').value, SONG_NAME) || 'Other', lyrics: $('details-lyrics').value,
        tabs: Object.fromEntries(selects.flatMap(([id, { value }]) => (value ? [[id, value === KEEP ? added.tabs[id] : tabs[value].text]] : []))),
      });
    }, { once: true });
  });
}
