// Takes a picture of part of the page as a PNG file, sharp enough to print.

const SCALE = 3; // Dots for each pixel

let styles = null; // The style sheet with its fonts in it, as a picture cannot load anything

const asData = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.addEventListener('load', () => resolve(reader.result));
  reader.addEventListener('error', () => reject(reader.error));
  reader.readAsDataURL(blob);
});

async function readStyles() {
  const home = new URL('style.css', import.meta.url);
  const sheet = await (await fetch(home)).text();
  const files = [...new Set([...sheet.matchAll(/url\("([^"]+)"\)/g)].map(([, file]) => file))];
  const loaded = await Promise.all(files.map(async (file) => [file, await asData(await (await fetch(new URL(file, home))).blob())]));
  return loaded.reduce((all, [file, data]) => all.replaceAll(`url("${file}")`, `url("${data}")`), sheet);
}

/** Resolves to { image, wide, high }: the bytes of the picture of an element, and its size. holder is what it is in, to look the same. */
export async function takePicture(element, holder, wide) {
  styles ??= await readStyles();
  const high = Math.ceil(element.offsetHeight ?? element.getBoundingClientRect().height);
  const frame = document.createElement('div');
  frame.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  frame.className = 'leaf snapshot';
  frame.style.cssText = `width:${wide}px;height:${high}px;padding:0;font:${getComputedStyle(document.body).font}`;
  const around = holder.cloneNode(false);
  around.style.padding = '0';
  around.append(element.cloneNode(true));
  frame.append(around);
  const look = document.createElement('style');
  look.textContent = styles;
  frame.prepend(look);
  const page = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide * SCALE}" height="${high * SCALE}" viewBox="0 0 ${wide} ${high}"><foreignObject width="${wide}" height="${high}">${new XMLSerializer().serializeToString(frame)}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(page)}`;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: wide * SCALE, height: high * SCALE });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  return { image: new Uint8Array(await blob.arrayBuffer()), wide, high };
}
