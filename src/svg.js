/** Makes an SVG element. children may be elements or text. */
export function svg(tag, attributes = {}, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** Makes a linear gradient from [offset, colour] stops. direction is 'down' or 'across'. */
export function gradient(id, direction, ...stops) {
  const [x2, y2] = direction === 'down' ? [0, 1] : [1, 0];
  return svg('linearGradient', { id, x1: 0, y1: 0, x2, y2 },
    ...stops.map(([offset, colour]) => svg('stop', { offset, 'stop-color': colour })));
}
