/**
 * Loads the lettering's fonts from fonts/ and registers them, for the brep CLI, the tests and
 * the scripts: importing it is enough. Node only; the viewer fetches the same files instead
 * (web/src/worker.ts).
 */
import { readFile } from 'node:fs/promises';

import { fonts } from './fonts.js';
import { isRegistered, registerFont } from './typeset.js';

for (const info of fonts) {
  if (isRegistered(info.face)) continue;
  const bytes = await readFile(new URL(`../fonts/${info.file}`, import.meta.url));
  await registerFont(info.face, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}
