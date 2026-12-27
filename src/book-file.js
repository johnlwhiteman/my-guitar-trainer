// Opens, closes and saves the book, for the File menu.

import { ask } from './ask.js';
import { say } from './notice.js';

const { guitar } = window;

/** Asks whether to save the book before it goes, if it has changed. Returns whether to go on. */
async function mayLeave() {
  if (!await guitar.bookChanged()) return true;
  const name = await guitar.bookName();
  const { answer } = await ask(`Save Book${name ? ` ${name}` : ''}?`, { answers: [['save', 'Save'], ['no', 'Don’t Save'], ['', 'Cancel']] });
  if (answer === 'save') return guitar.saveBook(false);
  return answer === 'no';
}

/**
 * command is 'open', 'close', 'save' or 'save-as'. The page starts again if there is
 * another book after it. A file may also be a tab as text, which showTabs(), giving
 * the tab editor, is for.
 */
export async function useBook(command, showTabs) {
  try {
    if (command === 'save' || command === 'save-as') {
      if (await guitar.saveBook(command === 'save-as')) say('Book saved');
    } else if (command === 'close') {
      if (await mayLeave()) await guitar.closeBook();
    } else {
      const file = await guitar.chooseFile();
      if (file && file.text !== null) await showTabs().openFile(file.text, file.name);
      else if (file && await mayLeave() && !await guitar.openBook()) say('That file is not a book saved by this app');
    }
  } catch (error) {
    say(`That could not be done: ${error.message}`);
  }
}
