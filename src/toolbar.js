// What the editors have in common at the top: the icons for the book, and the buttons that hide things.

import { svg } from './svg.js';
import { LABELS } from './tab-picture.js';

const $ = (id) => document.getElementById(id);

export const ICONS = {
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
 * Puts the icons for the book into id-book: Open, which drops down list, if there is one, and one for each
 * of todo, { new, save, edit, clear, remove }, to be called when it is clicked. what is what the
 * editor is for, such as Tab. onOpen fills the list just before it is seen.
 */
export function setUpIcons(id, what, { list = null, onOpen, todo }) {
  $(`${id}-book`).append(buttonGroup(Object.entries(ICONS).filter(([does]) => (does === 'open' && list) || todo[does]).map(([does, [verb, path]]) => {
    const button = Object.assign(document.createElement('button'), { id: `${id}-${does}`, title: `${verb} ${what}` });
    button.setAttribute('aria-label', button.title);
    button.append(picture(path));
    if (does === 'open') {
      button.classList.add('drops');
      button.setAttribute('popovertarget', list);
    } else button.addEventListener('click', () => todo[does]());
    return button;
  })));
  if (list) $(list).addEventListener('beforetoggle', ({ newState }) => { if (newState === 'open') onOpen(); });
}

/** Boxes to tick, for the row of a player. items are as for fillShowMenu(). Returns { elements, show }, show() being for when any has changed. */
export function makeTicks(items) {
  const boxes = items.map(({ id, act }) => {
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', id });
    box.addEventListener('change', act);
    return box;
  });
  const elements = items.map(({ name }, i) => {
    const label = Object.assign(document.createElement('label'), { className: 'tick' });
    label.append(boxes[i], name);
    return label;
  });
  return { elements, show: () => boxes.forEach((box, i) => { box.checked = items[i].on(); }) };
}

/** Fills the list under Open with items, { name, about, disabled, open }. */
export function fillList(list, items) {
  $(list).replaceChildren(...items.map(({ name, about, disabled, open }) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', disabled });
    button.append(
      Object.assign(document.createElement('span'), { textContent: name }),
      Object.assign(document.createElement('small'), { textContent: about }));
    button.addEventListener('click', () => {
      $(list).hidePopover();
      open();
    });
    return button;
  }));
}

const acts = new WeakMap(); // What each button in a list does

/**
 * Fills a list beside an editor with { tag, text, sign, on, act }: headings and buttons, sign being a picture to go after the text, if any, and on whether one is chosen. act(event) is
 * for a click. If the list says the same as before, only what is chosen changes, so that nothing moves under the pointer.
 */
export function fillPicks(list, items) {
  const same = list.children.length === items.length && items.every(({ tag, text }, i) => list.children[i].localName === tag && list.children[i].textContent === text);
  if (!same) {
    list.replaceChildren(...items.map(({ tag, text, sign }) => {
      const element = Object.assign(document.createElement(tag), { textContent: text });
      if (sign) element.append(sign);
      if (tag === 'button') {
        element.type = 'button';
        element.addEventListener('click', (event) => acts.get(element)(event));
      }
      return element;
    }));
  }
  items.forEach(({ tag, on, act }, i) => {
    if (tag !== 'button') return;
    acts.set(list.children[i], act);
    list.children[i].setAttribute('aria-pressed', String(on));
  });
}

/** Shows a menu, or something else that pops up, at a place on the page, and all of it inside the window. */
export function popUpAt(popover, x, y) {
  Object.assign(popover.style, { inset: 'auto', positionArea: 'none', margin: 0 });
  popover.showPopover();
  popover.style.left = `${Math.max(8, Math.min(x, innerWidth - popover.offsetWidth - 8))}px`;
  popover.style.top = `${Math.max(8, Math.min(y, innerHeight - popover.offsetHeight - 8))}px`;
}

/**
 * Adds what can be shown to a menu, under a title, or a line if that is null. items are { id, name, on, act }: on() says whether it is shown now, and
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
  menu.append(title ? Object.assign(document.createElement('h3'), { textContent: title }) : document.createElement('hr'), ...buttons);
  return () => buttons.forEach((button, i) => button.setAttribute('aria-checked', String(items[i].on())));
}

/** The items for what is on the strings, for fillShowMenu(). chosen() is one of LABELS, and choose(labels) takes another. */
export const labelItems = (id, chosen, choose) => Object.entries(LABELS).map(([labels, name]) => ({
  id: `${id}-${labels}`, name, on: () => chosen() === labels, act: () => choose(labels),
}));

/** Makes a menu of what can be shown, as for fillShowMenu(), come up when part of the page is clicked with the right button. more has { title, items } to go after that, title being left out for a line. */
export function setUpMenu(id, area, items, more = []) {
  const updates = [fillShowMenu($(id), items), ...more.map(({ title, items: others }) => fillShowMenu($(id), others, title ?? null))];
  area.addEventListener('contextmenu', (event) => {
    if (event.target.closest('.tab-tools, .drop, .editor-side')) return;
    event.preventDefault();
    for (const update of updates) update();
    popUpAt($(id), event.clientX, event.clientY);
  });
}

/**
 * Makes a button hide something and show it again. what is its name, shown() says whether it
 * is, and choose(shown) keeps that. apply(shown) does it. The button is at the end of row, which is one of the things
 * that it hides, and goes back to where it was in the page while that is hidden. Returns a function that shows how it is now.
 */
export function makeFold(id, what, { row, shown, choose, apply }) {
  const button = $(id);
  const corner = button.parentElement;
  const show = () => {
    const on = shown();
    button.title = `${on ? 'Hide' : 'Show'} the ${what}`;
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-expanded', String(on));
    apply(on);
    (on ? row : corner).append(button);
  };
  button.addEventListener('click', () => {
    choose(!shown());
    show();
    button.focus();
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
