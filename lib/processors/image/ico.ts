/** Builds a .ico file containing PNG-encoded images (supported since Windows Vista and by all browsers). */
export function buildIco(images: { size: number; png: Uint8Array }[]): Blob {
  const n = images.length;
  const header = new DataView(new ArrayBuffer(6 + 16 * n));
  header.setUint16(0, 0, true);
  header.setUint16(2, 1, true);
  header.setUint16(4, n, true);
  let offset = 6 + 16 * n;
  images.forEach((img, i) => {
    const e = 6 + 16 * i;
    header.setUint8(e, img.size >= 256 ? 0 : img.size);
    header.setUint8(e + 1, img.size >= 256 ? 0 : img.size);
    header.setUint8(e + 2, 0);
    header.setUint8(e + 3, 0);
    header.setUint16(e + 4, 1, true);
    header.setUint16(e + 6, 32, true);
    header.setUint32(e + 8, img.png.byteLength, true);
    header.setUint32(e + 12, offset, true);
    offset += img.png.byteLength;
  });
  return new Blob([header.buffer, ...images.map((i) => i.png as BlobPart)], { type: "image/x-icon" });
}
