// Shows a tab as the pages it will be printed on. What is printed is these same pages, and they can also be
// exported as a PDF or a Word file.

import { say } from './notice.js';
import { takePicture } from './snapshot.js';
import { wordDocument } from './word.js';

const $ = (id) => document.getElementById(id);

// In pixels, 96 to the inch. The margins of half an inch are in style.css
const PAPERS = { Letter: [816, 1056], A4: [794, 1123] };

let shown = null; // What is on the pages: { title, blocks, holder }
let settled = null; // Tells whoever showed it that it is closed

/**
 * Shows pages with a title and blocks, elements which are not broken over two pages.
 * holder is an empty element that the blocks of each page go in. A block that is only text has it in lines as
 * well, a list, for Word; the rest are pictures there. Resolves once the
 * preview is closed.
 */
export function showPreview(what) {
  shown = what;
  $('preview').showModal();
  layOut();
  $('preview-pages').scrollTop = 0;
  $('preview-pages').focus();
  return new Promise((resolve) => { settled = resolve; });
}

/** Fills pages, each with as many blocks as go on it. */
function layOut() {
  const { title, blocks, holder } = shown;
  const [wide, high] = PAPERS[$('preview-paper').value];
  const pages = $('preview-pages');
  pages.replaceChildren();
  pages.style.setProperty('--wide', `${wide}px`);
  pages.style.setProperty('--high', `${high}px`);
  let body;
  let held;
  const turn = () => {
    const leaf = Object.assign(document.createElement('div'), { className: 'leaf' });
    body = document.createElement('div');
    held = holder.cloneNode(false);
    body.append(held);
    leaf.append(body);
    pages.append(leaf);
  };
  turn();
  if (title) body.prepend(Object.assign(document.createElement('h1'), { textContent: title }));
  for (const block of blocks) {
    held.append(block);
    if (body.scrollHeight <= body.clientHeight || held.children.length === 1) continue;
    // Moved on, along with what is above the first line of all, if that is all there is
    turn();
    held.append(block);
  }
  const count = pages.children.length;
  $('preview-count').textContent = count === 1 ? '1 page' : `${count} pages`;
  fit();
}

/** Makes pages narrower than they are, if the window is. */
function fit() {
  const pages = $('preview-pages');
  const room = pages.clientWidth - 48;
  const zoom = Math.min(1, room / PAPERS[$('preview-paper').value][0]);
  for (const leaf of pages.children) leaf.style.zoom = zoom;
}

/** Does something with the pages, as they are to be on paper. Closes the preview if it says that it is done. */
async function use(act) {
  const buttons = [...document.querySelectorAll('.preview-bar button.primary')];
  for (const button of buttons) button.disabled = true;
  $('paper').replaceChildren(...[...$('preview-pages').children].map((leaf) => {
    const copy = leaf.cloneNode(true);
    copy.style.zoom = 1;
    return copy;
  }));
  try {
    if (await act($('preview-paper').value)) $('preview').close();
  } catch (error) {
    $('preview').close();
    say(`That could not be done: ${error.message}`);
  } finally {
    $('paper').replaceChildren();
    for (const button of buttons) button.disabled = false;
  }
}

const nameOf = () => shown.title || 'Untitled';

async function exportWord(paper) {
  const { title, blocks, holder } = shown;
  const wide = PAPERS[paper][0] - 96;
  const parts = title ? [{ lines: [title], heading: true, middle: true }] : [];
  for (const block of blocks) {
    // Each verse may go on a page of its own
    if (block.lines) parts.push(...block.lines.join('\n').split('\n\n').map((verse) => ({ lines: verse.split('\n'), middle: block.middle })));
    else parts.push(await takePicture(block, holder, wide));
  }
  return window.guitar.exportFile('docx', nameOf(), wordDocument(parts, paper));
}

$('preview-paper').addEventListener('change', layOut);
$('preview-print').addEventListener('click', () => use(window.guitar.print));
$('preview-pdf').addEventListener('click', () => use((paper) => window.guitar.exportFile('pdf', nameOf(), paper)));
$('preview-word').addEventListener('click', () => use(exportWord));
$('preview-close').addEventListener('click', () => $('preview').close());
$('preview').addEventListener('close', () => {
  $('preview-pages').replaceChildren();
  shown = null;
  settled?.();
});
window.addEventListener('resize', () => { if (shown) fit(); });
