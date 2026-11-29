import { inflateSync } from "node:zlib";

/** Unknown PNG layouts fail closed. Only Chromium's 8-bit non-interlaced RGBA is accepted. */
export function isTransparentPng(bytes) {
  try {
    const png = Buffer.from(bytes);
    if (!png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return false;
    let width, height;
    const parts = [];
    for (let at = 8; at + 12 <= png.length;) {
      const size = png.readUInt32BE(at), type = png.toString("ascii", at + 4, at + 8);
      if (at + 12 + size > png.length) return false;
      if (type === "IHDR") {
        width = png.readUInt32BE(at + 8); height = png.readUInt32BE(at + 12);
        if (size !== 13 || png[at + 16] !== 8 || png[at + 17] !== 6 ||
            png[at + 18] || png[at + 19] || png[at + 20]) return false;
      }
      if (type === "IDAT") parts.push(png.subarray(at + 8, at + 8 + size));
      at += size + 12;
    }
    if (!width || !height || width * height > 4096 * 4096) return false;
    const stride = width * 4, expected = (stride + 1) * height;
    const raw = inflateSync(Buffer.concat(parts), { maxOutputLength: expected });
    if (raw.length !== expected) return false;
    // Each PNG filter predicts alpha from earlier alpha bytes only. If every
    // earlier alpha is zero, its prediction is zero too; a nonzero residual is
    // therefore the first visible pixel. RGB does not need to be decoded.
    for (let y = 0; y < height; y++) {
      const offset = y * (stride + 1);
      if (raw[offset] > 4) return false;
      for (let x = 0; x < width; x++) if (raw[offset + 4 + x * 4]) return false;
    }
    return true;
  } catch { return false; }
}

/** Reuse only after a frame from this uninterrupted empty run proved transparent. */
export function createBlankFrameCapture(stats) {
  let blank;
  return async (empty, capture) => {
    if (!empty) blank = undefined;
    if (empty && blank) {
      stats.reused++;
      return blank;
    }
    const png = await capture();
    stats.captured++;
    if (empty && isTransparentPng(png)) blank = png;
    return png;
  };
}
