'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
/** Unpacks a zip into a folder, and never outside of it. */
function unzip(buf, to, limit = 1.5e9) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("That isn't a zip file");
  let at = buf.readUInt32LE(end + 16), total = 0;
  const root = path.resolve(to), out = [];
  for (let n = buf.readUInt16LE(end + 10); n > 0; n--) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error('The zip file is damaged');
    const how = buf.readUInt16LE(at + 10), packed = buf.readUInt32LE(at + 20), size = buf.readUInt32LE(at + 24), len = buf.readUInt16LE(at + 28), from = buf.readUInt32LE(at + 42);
    const name = buf.toString('utf8', at + 46, at + 46 + len).replace(/\\/g, '/');
    at += 46 + len + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || /[:\0]/.test(name)) { if (file === root) continue; throw new Error('The zip file has a file that belongs elsewhere'); }
    if (name.endsWith('/')) { fs.mkdirSync(file, { recursive: true }); continue; }
    if ((total += size) > limit) throw new Error('The zip file is too large');
    const start = from + 30 + buf.readUInt16LE(from + 26) + buf.readUInt16LE(from + 28), raw = buf.subarray(start, start + packed);
    if (how !== 0 && how !== 8) throw new Error('The zip file is packed in an unknown way');
    const data = how ? zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, size) }) : raw;
    if (data.length !== size) throw new Error('The zip file is damaged');
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data);
    out.push(name);
  }
  return out;
}
module.exports = { unzip };
