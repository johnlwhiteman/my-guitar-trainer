// The two lists that choose the kind that an instrument is, such as Classical, and its strings. Each goes with the other.

import { STRING_KINDS, materialOf } from './instruments.js';

/**
 * Runs the lists with these ids. onChange gets the id of the material chosen. Returns a function that shows
 * one, for an instrument. The first list is hidden, with whatever is around it, if there is only one kind.
 */
export function makeMaterialChoice(typeId, stringsId, onChange) {
  const [types, strings] = [typeId, stringsId].map((id) => document.getElementById(id));
  let instrument;
  types.addEventListener('change', () => onChange(types.value));
  strings.addEventListener('change', () => onChange(instrument.materials.find((one) => one.strings === strings.value).id));
  return (shown, id) => {
    instrument = shown;
    const { materials } = instrument;
    const current = materialOf(instrument, id);
    types.replaceChildren(...materials.map((one) => new Option(one.type, one.id)));
    types.value = current.id;
    types.closest('.field, .choice').hidden = materials.length < 2;
    strings.replaceChildren(...[...new Set(materials.map((one) => one.strings))].map((kind) => new Option(STRING_KINDS[kind], kind)));
    strings.value = current.strings;
  };
}
