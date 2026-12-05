// Copies only the lite single-threaded Stockfish build out of the (very large) npm package
// into public/engine/, so it is served from our own origin. GPL-3.0-or-later.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('stockfish/package.json'));
const outDir = join(root, 'public', 'engine');
const files = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'];

mkdirSync(outDir, { recursive: true });
for (const file of files) {
  const src = join(pkgDir, 'bin', file);
  const dest = join(outDir, file);
  if (!existsSync(src)) throw new Error(`Missing engine file ${src}. Run npm install.`);
  if (existsSync(dest) && statSync(dest).size === statSync(src).size) continue;
  copyFileSync(src, dest);
  console.log(`engine: copied ${file}`);
}
copyFileSync(join(pkgDir, 'Copying.txt'), join(outDir, 'COPYING.txt'));
