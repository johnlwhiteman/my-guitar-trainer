/**
 * Runs a number field with a button either side. id names the field; its
 * buttons are id-down and id-up, and its limits are its min and max.
 * onChange gets each new value. Returns a function that shows a value.
 */
export function makeStepper(id, onChange) {
  const field = document.getElementById(id);
  const down = document.getElementById(`${id}-down`);
  const up = document.getElementById(`${id}-up`);
  const step = Number(field.step);
  const limits = () => [Number(field.min), Number(field.max)]; // These may change
  let [current] = limits();

  const change = (value) => {
    const [min, max] = limits();
    if (value !== current && value >= min && value <= max) onChange(value);
  };
  field.addEventListener('input', () => {
    // While a number is being typed, wait until it makes sense
    if (/^-?\d+$/.test(field.value)) change(Number(field.value));
  });
  field.addEventListener('focus', () => field.select());
  field.addEventListener('blur', () => { field.value = current; });
  down.addEventListener('click', () => change(Math.max(limits()[0], current - step)));
  up.addEventListener('click', () => change(Math.min(limits()[1], current + step)));

  return (value) => {
    const [min, max] = limits();
    current = value;
    if (Number(field.value) !== value || field.value === '') field.value = value;
    down.disabled = value === min;
    up.disabled = value === max;
  };
}
