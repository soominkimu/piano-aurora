import * as esbuild from 'esbuild';
import { cpSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
await esbuild.build({
  entryPoints: ['src/main.tsx'], bundle: true, minify: true, format: 'esm',
  target: 'es2020', jsx: 'automatic', outfile: 'dist/app.js',
  define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'eof',
});
// Give the service worker a new cache name whenever any file changes.
const files = readdirSync('dist').filter((f) => f !== 'sw.js').sort();
const hash = createHash('sha256');
for (const f of files) hash.update(readFileSync(`dist/${f}`));
const sw = readFileSync('dist/sw.js', 'utf8')
  .replace('__VERSION__', hash.digest('hex').slice(0, 10))
  .replace('__FILES__', JSON.stringify(['./', ...files]));
writeFileSync('dist/sw.js', sw);
console.log('Built dist/:', files.join(', '));
