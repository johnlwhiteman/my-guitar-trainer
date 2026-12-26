// What the editors have in common at the top: the icons for the book, and the buttons that hide things.

import { svg } from './svg.js';

const $ = (id) => document.getElementById(id);

const ICONS = {
  open: ['Open', 'M3 20V5H9L11 7H19V10M3 20L6 10H22L19 20Z'],
  new: ['New', 'M6 3H14L18 7V21H6ZM14 3V7H18M12 10V18M8 14H16'],
  save: ['Save', 'M4 4H17L20 7V20H4ZM8 4V9H15V4M7 20V13H17V20'],
  edit: ['Edit', 'M4 20L5 15.5L16 4.5L19.5 8L8.5 19L4 20M13.5 7L17 10.5'],
  clear: ['Clear', 'M9.5 20L3.5 14L14 3.5L21 10.5L11.5 20H21M8.5 9L15.5 16'],
  remove: ['Delete', 'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17'],
};

export const picture = (path) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: path }));

/** Buttons side by side, which leave the focus where it is when clicked. */
export function buttonGroup(buttons) {
  const box = Object.assign(document.createElement('div'), { className: 'signs' });
  for (const button of buttons) button.type = 'button';
  box.append(...buttons);
  box.addEventListener('pointerdown', (event) => event.preventDefault());
  return box;
}

/**
 * Puts the icons for the book into id-book: Open, which drops down list, and one for each
 * of todo, { new, save, edit, clear, remove }, to be called when it is clicked. what is what the
 * editor is for, such as Tab. onOpen fills the list just before it is seen.
 */
export function setUpIcons(id, what, { list, onOpen, todo }) {
  $(`${id}-book`).append(buttonGroup(Object.entries(ICONS).filter(([does]) => does === 'open' || todo[does]).map(([does, [verb, path]]) => {
    const button = Object.assign(document.createElement('button'), { id: `${id}-${does}`, title: `${verb} ${what}` });
    button.setAttribute('aria-label', button.title);
    button.append(picture(path));
    if (does === 'open') {
      button.classList.add('drops');
      button.setAttribute('popovertarget', list);
    } else button.addEventListener('click', () => todo[does]());
    return button;
  })));
  $(list).addEventListener('beforetoggle', ({ newState }) => { if (newState === 'open') onOpen(); });
}

/** Fills the list under Open. items are { name, about, disabled, sign, open }: sign is a picture to go after the name, if any. */
export function fillList(list, items) {
  $(list).replaceChildren(...items.map(({ name, about, disabled, sign, open }) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', disabled });
    button.append(
      Object.assign(document.createElement('span'), { textContent: name }),
      Object.assign(document.createElement('small'), { textContent: about }));
    if (sign) button.firstChild.append(sign);
    button.addEventListener('click', () => {
      $(list).hidePopover();
      open();
    });
    return button;
  }));
}

/** Shows a menu, or something else that pops up, at a place on the page, and all of it inside the window. */
export function popUpAt(popover, x, y) {
  Object.assign(popover.style, { inset: 'auto', positionArea: 'none', margin: 0 });
  popover.showPopover();
  popover.style.left = `${Math.max(8, Math.min(x, innerWidth - popover.offsetWidth - 8))}px`;
  popover.style.top = `${Math.max(8, Math.min(y, innerHeight - popover.offsetHeight - 8))}px`;
}

/**
 * Adds what can be shown to a menu, under a title. items are { id, name, on, act }: on() says whether it is shown now, and
 * act() changes that. Returns a function to be called before the menu is seen.
 */
export function fillShowMenu(menu, items, title = 'Show') {
  const buttons = items.map(({ id, name, act }) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', id, textContent: name });
    button.setAttribute('role', 'menuitemcheckbox');
    button.addEventListener('click', () => {
      menu.hidePopover();
      act();
    });
    return button;
  });
  menu.append(Object.assign(document.createElement('h3'), { textContent: title }), ...buttons);
  return () => buttons.forEach((button, i) => button.setAttribute('aria-checked', String(items[i].on())));
}

/** Makes a menu of what can be shown, as for fillShowMenu(), come up when part of the page is clicked with the right button. */
export function setUpMenu(id, area, items) {
  const update = fillShowMenu($(id), items);
  area.addEventListener('contextmenu', (event) => {
    if (event.target.closest('.tab-tools, .drop, .editor-side')) return;
    event.preventDefault();
    update();
    popUpAt($(id), event.clientX, event.clientY);
  });
}

/**
 * Makes a button hide something and show it again. what is its name, shown() says whether it
 * is, and choose(shown) keeps that. apply(shown) does it. Returns a function that shows how it is now.
 */
export function makeFold(id, what, { shown, choose, apply }) {
  const button = $(id);
  const show = () => {
    const on = shown();
    button.querySelector('span').textContent = `${on ? 'Hide' : 'Show'} the ${what}`;
    button.setAttribute('aria-expanded', String(on));
    apply(on);
  };
  button.addEventListener('click', () => {
    choose(!shown());
    show();
  });
  show();
  return show;
}

/**
 * Lets a name be typed over what is edited. take() takes it, and restore() puts back the one there was.
 * enter(), if any, is for the Enter key, before the field is left.
 */
export function setUpName(id, { typed, take, restore, enter }) {
  const field = $(id);
  field.addEventListener('input', typed);
  field.addEventListener('change', take);
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault(); // Or the same press would answer a question that comes of it
    if (event.key === 'Escape') restore();
    else enter?.();
    field.blur();
  });
}
