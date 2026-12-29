const $ = (id) => document.getElementById(id);

/**
 * Asks a question. answers are [value, label], and the first, which goes after the other if there are two, is the one that Enter
 * gives. name is what to start a name with, if one is needed for the first answer.
 * number, { min, max, value }, asks for a number like that instead of a name.
 * Resolves with { answer, name }, where answer is '' if it was closed some other way.
 */
export function ask(text, { answers, name = null, number = null }) {
  const dialog = $('question');
  $('question-text').textContent = text;
  const field = $('question-name');
  Object.assign(field, { type: number ? 'number' : 'text', min: number?.min ?? '', max: number?.max ?? '', placeholder: number ? '' : 'Name', ariaLabel: number ? 'Number' : 'Name' });
  if (number) name = String(number.value);
  field.hidden = name === null;
  field.required = name !== null;
  field.pattern = '.*\\S.*'; // Something other than spaces
  field.value = name ?? '';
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
      resolve({ answer: dialog.returnValue === 'cancel' ? '' : dialog.returnValue, name: field.value.trim() });
    }, { once: true });
  });
}
