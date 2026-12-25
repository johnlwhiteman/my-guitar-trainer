// The menu at the top of the window. While the tabs editor is open it also has
// menus for the tab, which show how things are set.

import { Menu } from 'electron';

const SIZES = Array.from({ length: 16 }, (_, i) => 50 + i * 10);
const FONTS = Array.from({ length: 17 }, (_, i) => 8 + i);
const CAPOS = Array.from({ length: 13 }, (_, i) => i);
const LABELS = [['frets', 'Numbers'], ['notes', 'Notes'], ['both', 'Both']];
const separator = { type: 'separator' };

/**
 * send(command, value) tells the page what was chosen. tab is how the tab being
 * edited is set, from TabsView, or null if none is.
 */
export function buildMenu(send, tab, { about, exit }) {
  const item = (id, label, value) => ({ id, label, click: () => send(id, value) });
  // One of several to choose from, or something that is on or off. The page says
  // when that has changed, so until then the tick stays as it was
  const option = (command, label, value, checked) => ({
    id: `${command}:${value}`,
    label,
    type: 'checkbox',
    checked,
    click: (clicked) => {
      clicked.checked = checked;
      send(command, value);
    },
  });
  const choice = (command, label, chosen, values, name = String) => ({
    label,
    submenu: values.map((value) => option(command, name(value), value, value === chosen)),
  });
  // The page sees to these keys itself, as they do something else in a field
  const edit = (does, label, accelerator) => ({
    ...item(`tab-${does}`, label), ...(accelerator && { accelerator, registerAccelerator: false }),
  });

  const forTab = tab ? [
    {
      label: '&Edit',
      submenu: [
        edit('undo', '&Undo', 'CmdOrCtrl+Z'),
        edit('redo', '&Redo', 'CmdOrCtrl+Y'),
        separator,
        edit('cut', 'Cu&t', 'CmdOrCtrl+X'),
        edit('copy', '&Copy', 'CmdOrCtrl+C'),
        edit('paste', '&Paste', 'CmdOrCtrl+V'),
        separator,
        edit('insertStart', 'Insert Space at the &Start of the Tab'),
        edit('insertHere', 'Insert Space &after the Selection', 'Insert'),
        edit('insertEnd', 'Insert Space at the &End of the Tab'),
        edit('insertLine', 'Insert Tab &Below', 'Enter'),
      ],
    },
    {
      label: '&View',
      submenu: [
        ...LABELS.map(([value, label]) => option('tab-labels', label, value, value === tab.labels)),
        separator,
        option('tab-stems', '&Stems', !tab.stems, tab.stems),
        option('tab-score', 'S&core', !tab.score, tab.score),
        option('tab-tempo', '&BPM', !tab.tempo, tab.tempo),
        separator,
        choice('tab-size', '&Zoom', tab.size, SIZES, (size) => `${size}%`),
        choice('tab-font', '&Font Size', tab.font, FONTS),
      ],
    },
    {
      label: 'T&ab',
      submenu: [
        {
          label: '&Tuning',
          submenu: tab.tunings.map(({ name, tunings }) => ({
            label: name,
            submenu: tunings.map(({ id, label }) => option('tab-tuning', label, id, id === tab.tuning)),
          })),
        },
        choice('tab-capo', '&Capo', tab.capo, CAPOS, (capo) => (capo ? String(capo) : 'None')),
        choice('tab-signature', '&Signature', tab.signature, ['', ...tab.signatures], (signature) => signature || 'None'),
        separator,
        { ...item('settings', 'S&ettings', 'instrument'), id: 'tab-settings' },
      ],
    },
  ] : [];

  return Menu.buildFromTemplate([
    {
      label: '&File',
      submenu: [
        {
          label: '&Tab',
          submenu: [
            item('tab-new', '&New'),
            item('tab-open', '&Open…'),
            item('tab-save', '&Save'),
            item('tab-saveAs', 'Save &As…'),
            { ...item('tab-rename', '&Rename…'), enabled: Boolean(tab?.name) },
            separator,
            item('tab-import', '&Import from File…'),
            item('tab-export', '&Export to File…'),
          ],
        },
        separator,
        item('settings', '&Settings'),
        separator,
        { id: 'exit', label: 'E&xit', click: exit },
      ],
    },
    ...forTab,
    {
      label: '&Tools',
      submenu: [item('tuner', '&Tuner'), item('metronome', '&Metronome'), item('tabs', 'Tabs &Editor')],
    },
    {
      label: '&Practice',
      submenu: [{ label: '&Ear Training', submenu: [item('ear-training', '&Live')] }],
    },
    { label: '&Help', submenu: [{ id: 'about', label: '&About', click: about }] },
  ]);
}
