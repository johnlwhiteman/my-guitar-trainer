const box = document.getElementById('notice');
let timer = 0;

/** Shows a message over the page for a while. */
export function say(message) {
  clearTimeout(timer);
  box.textContent = message;
  if (message) timer = setTimeout(() => say(''), Math.max(4000, message.length * 80));
}
