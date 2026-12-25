// Shows a tab as the pages it will be printed on. What is printed is these same pages.

const $ = (id) => document.getElementById(id);

// In pixels, 96 to the inch. The margins of half an inch are in style.css
const PAPERS = { Letter: [816, 1056], A4: [794, 1123] };

let shown = null; // What is on the pages: { title, blocks, holder }
let settled = null; // Tells whoever showed it that it is closed

/**
 * Shows pages with a title and blocks, elements which are not broken over two pages.
 * holder is an empty element that the blocks of each page go in. Resolves once the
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

async function print() {
  $('preview-print').disabled = true;
  $('paper').replaceChildren(...[...$('preview-pages').children].map((leaf) => {
    const copy = leaf.cloneNode(true);
    copy.style.zoom = 1;
    return copy;
  }));
  try {
    if (await window.guitar.print($('preview-paper').value)) $('preview').close();
  } finally {
    $('paper').replaceChildren();
    $('preview-print').disabled = false;
  }
}

$('preview-paper').addEventListener('change', layOut);
$('preview-print').addEventListener('click', print);
$('preview-close').addEventListener('click', () => $('preview').close());
$('preview').addEventListener('close', () => {
  $('preview-pages').replaceChildren();
  shown = null;
  settled?.();
});
window.addEventListener('resize', () => { if (shown) fit(); });
