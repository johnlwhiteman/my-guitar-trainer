// What comes up when something in the line over a tab is clicked, to change it there. It stands in for the field in
// the toolbar for the same thing, which may be hidden, and works by changing that.

const $ = (id) => document.getElementById(id);

const put = (field, value, type) => {
  field.value = value;
  field.dispatchEvent(new Event(type, { bubbles: true }));
};

function drawList(menu, select) {
  const option = ({ value, text }) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
    button.setAttribute('role', 'menuitemradio');
    button.setAttribute('aria-checked', String(value === select.value));
    button.addEventListener('click', () => {
      menu.hidePopover();
      if (value !== select.value) put(select, value, 'change');
    });
    return button;
  };
  menu.append(...[...select.children].flatMap((child) => (child.localName === 'optgroup'
    ? [Object.assign(document.createElement('h4'), { textContent: child.label }), ...[...child.children].map(option)]
    : [option(child)])));
}

function drawNumber(menu, field) {
  const box = Object.assign(document.createElement('div'), { className: 'stepper' });
  const input = Object.assign(document.createElement('input'), { type: 'number', min: field.min, max: field.max, step: field.step });
  input.setAttribute('aria-label', field.getAttribute('aria-label') ?? 'BPM');
  const button = (text, label, by) => {
    const element = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
    element.setAttribute('aria-label', label);
    element.addEventListener('click', () => change(Number(field.value) + by * Number(field.step)));
    return element;
  };
  const [down, up] = [button('−', 'Less', -1), button('+', 'More', 1)];
  const show = () => {
    input.value = field.value;
    down.disabled = Number(field.value) <= Number(field.min);
    up.disabled = Number(field.value) >= Number(field.max);
  };
  const change = (value) => {
    put(field, Math.max(Number(field.min), Math.min(Number(field.max), value)), 'input');
    field.dispatchEvent(new Event('blur')); // It goes back if that could not be done
    show();
  };
  input.addEventListener('change', () => { if (/^-?\d+$/.test(input.value)) change(Number(input.value)); else show(); });
  input.addEventListener('keydown', ({ key }) => {
    if (key !== 'Enter') return;
    input.blur();
    menu.hidePopover();
  });
  box.append(down, input, up);
  menu.append(box);
  if (field.id.endsWith('-bpm')) {
    const slider = Object.assign(document.createElement('input'), { type: 'range', min: field.min, max: field.max, step: field.step, value: field.value });
    slider.setAttribute('aria-label', 'BPM');
    slider.addEventListener('input', () => change(Number(slider.value)));
    box.addEventListener('click', () => { slider.value = field.value; });
    input.addEventListener('change', () => { slider.value = field.value; });
    menu.append(slider);
  }
  show();
}

/** Opens it at an element, for the field with an id. title is what that is. */
export function openHeadMenu(place, id, title) {
  const menu = $('head-menu');
  const field = $(id);
  menu.replaceChildren(Object.assign(document.createElement('h3'), { textContent: title }));
  if (field.localName === 'select') drawList(menu, field);
  else drawNumber(menu, field);
  const { left, bottom } = place.getBoundingClientRect();
  menu.showPopover();
  menu.style.left = `${Math.max(8, Math.min(left, innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${bottom + 4}px`;
  menu.style.maxHeight = `${Math.max(160, innerHeight - bottom - 16)}px`;
  menu.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'center' });
  menu.querySelector('[aria-checked="true"], input')?.focus();
}
