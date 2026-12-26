// Writes a document for Word (.docx): headings, text and pictures. It is a zip file of a few XML files.

const EMU = 9525; // In a pixel
const text = (string) => new TextEncoder().encode(string);
const escaped = (string) => string.replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]);

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});
function checksum(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = TABLE[(value ^ byte) & 255] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

/** Files, as [name, bytes], in a zip file, as they are. */
function zip(files) {
  const parts = [];
  const index = [];
  let at = 0;
  const numbers = (...list) => { // Each as [value, bytes]
    const bytes = new Uint8Array(list.reduce((sum, [, size]) => sum + size, 0));
    let place = 0;
    for (const [value, size] of list) for (let i = 0; i < size; i++) bytes[place++] = Math.floor(value / 2 ** (8 * i)) & 255;
    return bytes;
  };
  for (const [name, bytes] of files) {
    const called = text(name);
    // Version 2, no flags, not compressed, and the first of January 1980
    const about = [[20, 2], [0, 2], [0, 2], [0, 2], [0x21, 2], [checksum(bytes), 4], [bytes.length, 4], [bytes.length, 4], [called.length, 2], [0, 2]];
    const head = numbers([0x04034b50, 4], ...about);
    parts.push(head, called, bytes);
    index.push(numbers([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), called);
    at += head.length + called.length + bytes.length;
  }
  const size = index.reduce((sum, { length }) => sum + length, 0);
  const all = [...parts, ...index, numbers([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])];
  const whole = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0));
  let place = 0;
  for (const bytes of all) {
    whole.set(bytes, place);
    place += bytes.length;
  }
  return whole;
}

const run = (line, size, bold) => `<w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size * 2}"/></w:rPr><w:t xml:space="preserve">${escaped(line)}</w:t></w:r>`;

function paragraph(part, i) {
  if (part.image) {
    const { wide, high, about = '' } = part;
    const [cx, cy] = [Math.round(wide * EMU), Math.round(high * EMU)];
    return `<w:p><w:pPr><w:spacing w:before="0" w:after="160"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i + 1}" name="Picture ${i + 1}" descr="${escaped(about)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i + 1}" name="Picture ${i + 1}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="image${i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }
  const { lines, heading = false, middle = false } = part;
  const size = heading ? 18 : 11;
  return `<w:p><w:pPr>${heading ? '' : '<w:keepLines/>'}<w:spacing w:before="0" w:after="${heading ? 80 : 200}"/>${middle ? '<w:jc w:val="center"/>' : ''}</w:pPr>${lines.map((line) => run(line, size, heading)).join('<w:r><w:br/></w:r>')}</w:p>`;
}

/**
 * The bytes of a document. parts are { lines, heading, middle } for text, or { image, wide, high, about } for a
 * picture: the bytes of a PNG file, and its size on paper in pixels, 96 to the inch. paper is 'Letter' or 'A4'.
 */
export function wordDocument(parts, paper) {
  const [wide, high] = paper === 'A4' ? [11906, 16838] : [12240, 15840];
  const images = parts.flatMap((part, i) => (part.image ? [[i, part.image]] : []));
  const start = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const relations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const list = 'http://schemas.openxmlformats.org/package/2006/relationships';
  return zip([
    ['[Content_Types].xml', text(`${start}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`)],
    ['_rels/.rels', text(`${start}<Relationships xmlns="${list}"><Relationship Id="document" Type="${relations}/officeDocument" Target="word/document.xml"/></Relationships>`)],
    ['word/_rels/document.xml.rels', text(`${start}<Relationships xmlns="${list}">${images.map(([i]) => `<Relationship Id="image${i}" Type="${relations}/image" Target="media/image${i}.png"/>`).join('')}</Relationships>`)],
    ['word/document.xml', text(`${start}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${relations}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${parts.map(paragraph).join('')}<w:sectPr><w:pgSz w:w="${wide}" w:h="${high}"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`)],
    ...images.map(([i, bytes]) => [`word/media/image${i}.png`, bytes]),
  ]);
}
