const $ = (id) => document.getElementById(id);

/**
 * Asks a question. answers are [value, label], and the first, which goes after the other if there are two, is the one that Enter
 * gives. name is what to start a name with, if one is needed for the first answer.
 * Resolves with { answer, name }, where answer is '' if it was closed some other way.
 */
export function ask(text, { answers, name = null }) {
  const dialog = $('question');
  $('question-text').textContent = text;
  $('question-name').hidden = name === null;
  $('question-name').required = name !== null;
  $('question-name').pattern = '.*\\S.*'; // Something other than spaces
  $('question-name').value = name ?? '';
  const buttons = answers.map(([value, label], i) => {
    const button = Object.assign(document.createElement('button'), { type: i ? 'button' : 'submit', value, textContent: label });
    if (i) button.addEventListener('click', () => dialog.close(value));
    return button;
  });
  buttons[0].autofocus = name === null;
  $('question-answers').replaceChildren(...(buttons.length === 2 ? buttons.reverse() : buttons));
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      resolve({ answer: dialog.returnValue === 'cancel' ? '' : dialog.returnValue, name: $('question-name').value.trim() });
    }, { once: true });
  });
}
